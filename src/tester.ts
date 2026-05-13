import inquirer from "inquirer";
import chalk from "chalk";
import Table from "cli-table3";
import ora from "ora";
import logSymbols from "log-symbols";
import boxen from "boxen";

import { loadConfig, saveConfig, SonicPointConfig } from "./config.js";
import { Endpoint } from "./types/scanner.types.js";
import { SchemaDefinition } from "./types/schema.types.js";
import { buildApiGraph } from "./apiGraph.js";
import { generateFallbackPayload } from "./ai/fallbackGenerator.js";
import { generateRequestBody } from "./ai/generateRequestBody.js";
import { isGeminiAvailable } from "./ai/geminiClient.js";
import { createEndpointId } from "./resolver/schemaLinker.js";
import { RuntimeCollector } from "./runtime/runtimeCollector.js";
import { SessionCache } from "./storage/sessionCache.js";
import { publishRuntimeSession, resolveProjectIdentity } from "./sync/syncEngine.js";
import { RuntimeExecutionRecord, SyncProvider } from "./sync/types.js";

type LoginResponse = Record<string, any>;

type RequestResult = {
  success: boolean;
  status: number | "ERROR";
  responseBody?: unknown;
  errorMessage?: string;
  latencyMs?: number;
};

type SendSession = {
  token: string;
  baseUrl: string;
};

type PreflightResult = {
  ok: boolean;
  reason?: string;
};

type PromptQuestion = {
  type: string;
  name: string;
  message: string;
  default?: string | boolean;
};

type PromptFn = <T extends Record<string, any>>(
  questions: PromptQuestion[],
) => Promise<T>;

type FetchFn = typeof fetch;

export type RunTestsOptions = {
  rootDir: string;
  allEndpoints: Endpoint[];  
  prompt?: PromptFn;
  fetchImpl?: FetchFn;
  sync?: boolean;
  syncProvider?: SyncProvider;
  sessionCache?: SessionCache;
  preferAiPayload?: boolean;
};

export type ReportPublishOptions = {
  rootDir: string;
  syncProvider?: SyncProvider;
  method?: string;
  endpointTarget?: string;
  sessionCache?: SessionCache;
};

type SummaryRow = {
  method: string;
  path: string;
  status: string;
  statusCode: number | string;
};

type PreparedRequest = {
  body?: Record<string, unknown>;
  payloadSource?: string;
};

function getNestedValue(obj: any, path: string) {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
}

function buildUrl(baseUrl: string, routePath: string) {
  return `${baseUrl.replace(/\/$/, "")}${routePath}`;
}

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

function normalizePath(routePath: string) {
  if (routePath === "/") {
    return routePath;
  }

  return routePath.replace(/\/+$/, "") || "/";
}

function getDynamicParams(routePath: string) {
  const matches = routePath.matchAll(/:([A-Za-z0-9_]+)/g);

  return [...matches].map((match) => match[1]);
}

function hasDynamicParams(routePath: string) {
  return getDynamicParams(routePath).length > 0;
}

function normalizeParamName(paramName: string) {
  return paramName
    .replace(/[_-]?id$/i, "")
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

function singularize(value: string) {
  const lower = value.toLowerCase();

  if (lower.endsWith("ies")) {
    return lower.slice(0, -3) + "y";
  }

  if (lower.endsWith("ses")) {
    return lower.slice(0, -2);
  }

  if (lower.endsWith("s") && lower.length > 1) {
    return lower.slice(0, -1);
  }

  return lower;
}

function getLastPathSegment(routePath: string) {
  const segments = normalizePath(routePath).split("/").filter(Boolean);

  return segments[segments.length - 1] || "";
}

function getParentCollectionPath(routePath: string, paramName: string) {
  const segments = routePath.split("/").filter(Boolean);
  const paramIndex = segments.findIndex(
    (segment) => segment === `:${paramName}`,
  );

  if (paramIndex <= 0) {
    return null;
  }

  return `/${segments.slice(0, paramIndex).join("/")}`;
}

function isSameAdminScope(sourcePath: string, candidatePath: string) {
  const sourceIsAdmin = normalizePath(sourcePath).startsWith("/api/admin");
  const candidateIsAdmin =
    normalizePath(candidatePath).startsWith("/api/admin");

  return sourceIsAdmin === candidateIsAdmin;
}

function inferCollectionEndpoints(
  endpoint: Endpoint,
  paramName: string,
  endpoints: Endpoint[],
) {
  const scores = new Map<string, number>();
  const parentPath = getParentCollectionPath(endpoint.path, paramName);
  const staticGetEndpoints = endpoints.filter(
    (candidate) =>
      candidate.method === "GET" && !hasDynamicParams(candidate.path),
  );

  function addCandidate(routePath: string | null, score: number) {
    if (!routePath) {
      return;
    }

    const normalized = normalizePath(routePath);
    const currentScore = scores.get(normalized) || 0;

    scores.set(normalized, Math.max(currentScore, score));
  }

  addCandidate(parentPath, 80);

  const resourceName = singularize(normalizeParamName(paramName));

  for (const candidate of staticGetEndpoints) {
    const normalizedCandidate = normalizePath(candidate.path);
    const lastSegment = singularize(getLastPathSegment(candidate.path));

    if (parentPath && normalizedCandidate === normalizePath(parentPath)) {
      addCandidate(candidate.path, 120);
      continue;
    }

    if (lastSegment === resourceName) {
      const scopeBonus = isSameAdminScope(endpoint.path, candidate.path)
        ? 20
        : 0;

      addCandidate(candidate.path, 70 + scopeBonus);
    }
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([routePath]) => routePath);
}

function asObject(value: unknown): Record<string, any> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, any>;
  }

  return null;
}

function getFirstResourceObject(value: unknown): Record<string, any> | null {
  if (Array.isArray(value)) {
    return value.map(getFirstResourceObject).find(Boolean) || null;
  }

  const objectValue = asObject(value);

  if (!objectValue) {
    return null;
  }

  const preferredContainers = [
    "data",
    "items",
    "results",
    "rows",
    "docs",
    "records",
  ];

  for (const key of preferredContainers) {
    if (key in objectValue) {
      const nested = getFirstResourceObject(objectValue[key]);

      if (nested) {
        return nested;
      }
    }
  }

  const likelyIdFields = ["id", "uuid", "_id"];

  if (likelyIdFields.some((field) => field in objectValue)) {
    return objectValue;
  }

  for (const nestedValue of Object.values(objectValue)) {
    const nested = getFirstResourceObject(nestedValue);

    if (nested) {
      return nested;
    }
  }

  return objectValue;
}

function extractIdFromResource(
  resource: Record<string, any>,
  paramName: string,
) {
  const normalizedParam = normalizeParamName(paramName);
  const candidateFields = [
    "id",
    "uuid",
    "_id",
    paramName,
    normalizedParam,
    `${normalizedParam}Id`,
    `${normalizedParam}_id`,
  ];

  for (const field of candidateFields) {
    const value = resource[field];

    if (typeof value === "string" || typeof value === "number") {
      return String(value);
    }
  }

  return null;
}

async function fetchSampleParamValue(
  collectionPath: string,
  paramName: string,
  baseUrl: string,
  token: string,
  fetchImpl: FetchFn,
) {
  try {
    const response = await fetchImpl(buildUrl(baseUrl, collectionPath), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return null;
    }

    const data: unknown = await response.json();
    const resource = getFirstResourceObject(data);

    if (!resource) {
      return null;
    }

    return extractIdFromResource(resource, paramName);
  } catch {
    return null;
  }
}

async function resolveParamValue(
  endpoint: Endpoint,
  paramName: string,
  endpoints: Endpoint[],
  baseUrl: string,
  token: string,
  paramCache: Map<string, string>,
  prompt: PromptFn,
  fetchImpl: FetchFn,
  allowManualPrompt = true,
) {
  if (paramCache.has(paramName)) {
    return paramCache.get(paramName)!;
  }

  const candidates = inferCollectionEndpoints(endpoint, paramName, endpoints);

  for (const collectionPath of candidates) {
    const value = await fetchSampleParamValue(
      collectionPath,
      paramName,
      baseUrl,
      token,
      fetchImpl,
    );

    if (value) {
      paramCache.set(paramName, value);
      return value;
    }
  }

  if (!allowManualPrompt) {
    return null;
  }

  const answer = await prompt<{ value: string }>([
    {
      type: "input",
      name: "value",
      message: `Use ${paramName} ID or enter manually`,
    },
  ]);

  if (!answer.value) {
    return null;
  }

  paramCache.set(paramName, answer.value);
  return answer.value;
}

async function resolveDynamicPath(
  endpoint: Endpoint,
  endpoints: Endpoint[],
  baseUrl: string,
  token: string,
  paramCache: Map<string, string>,
  prompt: PromptFn,
  fetchImpl: FetchFn,
  allowManualPrompt = true,
) {
  let resolvedPath = endpoint.path;

  for (const paramName of getDynamicParams(endpoint.path)) {
    const value = await resolveParamValue(
      endpoint,
      paramName,
      endpoints,
      baseUrl,
      token,
      paramCache,
      prompt,
      fetchImpl,
      allowManualPrompt,
    );

    if (!value) {
      return {
        resolvedPath: null,
        unresolvedParam: paramName,
      };
    }

    resolvedPath = resolvedPath.replace(
      `:${paramName}`,
      encodeURIComponent(value),
    );
  }

  return {
    resolvedPath,
    unresolvedParam: null,
  };
}

async function loginAndGetToken(
  rootDir: string,
  prompt: PromptFn,
  fetchImpl: FetchFn,
): Promise<SendSession> {
  const existingConfig = loadConfig(rootDir);

  if (existingConfig?.token && existingConfig.baseUrl) {
    return {
      token: existingConfig.token,
      baseUrl: normalizeBaseUrl(existingConfig.baseUrl),
    };
  }

  const answers = existingConfig || (await promptForConfig(prompt));

  const response = await fetchImpl(answers.baseUrl + answers.loginEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: answers.email,
      password: answers.password,
    }),
  });

  if (!response.ok) {
    throw new Error("Login failed");
  }

  const data: LoginResponse = await response.json();
  const token = getNestedValue(data, answers.tokenField);

  if (!token) {
    throw new Error("Token not found");
  }

  const nextConfig: SonicPointConfig = {
    ...answers,
    token,
  };

  saveConfig(rootDir, nextConfig);

  return {
    token,
    baseUrl: normalizeBaseUrl(answers.baseUrl),
  };
}

async function testEndpoint(
  method: string,
  resolvedPath: string,
  baseUrl: string,
  token: string,
  fetchImpl: FetchFn,
  body?: Record<string, unknown>,
): Promise<RequestResult> {
  const startedAt = Date.now();

  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };

    if (body) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetchImpl(buildUrl(baseUrl, resolvedPath), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const responseBody = await readResponseBody(response);

    return {
      success: response.ok,
      status: response.status,
      responseBody,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    const message = formatFetchError(error, buildUrl(baseUrl, resolvedPath));

    return {
      success: false,
      status: "ERROR",
      errorMessage: message,
      latencyMs: Date.now() - startedAt,
    };
  }
}

function formatFetchError(error: unknown, targetUrl: string) {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause;

    if (cause && typeof cause === "object") {
      const code = String((cause as { code?: unknown }).code || "").trim();
      const causeMessage = String(
        (cause as { message?: unknown }).message || "",
      ).trim();

      if (code || causeMessage) {
        return `fetch failed for ${targetUrl} (${[code, causeMessage].filter(Boolean).join(": ")})`;
      }
    }

    return `fetch failed for ${targetUrl} (${error.message})`;
  }

  return `fetch failed for ${targetUrl}`;
}

async function runPreflight(
  baseUrl: string,
  fetchImpl: FetchFn,
): Promise<PreflightResult> {
  let parsed: URL;

  try {
    parsed = new URL(baseUrl);
  } catch {
    return {
      ok: false,
      reason: `Invalid base URL: ${baseUrl}`,
    };
  }

  try {
    const healthCheckUrl = `${parsed.origin}/`;
    await fetchImpl(healthCheckUrl, {
      method: "GET",
    });

    return {
      ok: true,
    };
  } catch (error) {
    return {
      ok: false,
      reason: formatFetchError(error, `${parsed.origin}/`),
    };
  }
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function renderResult(
  result: RuntimeExecutionRecord,
) {
  const labelColor = chalk.whiteBright.bold;

  console.log();

  if (result.requestPayload) {
    const prettyBody =
      typeof result.requestPayload === "object"
        ? JSON.stringify(result.requestPayload, null, 2)
        : String(result.requestPayload);
    const bodyLines = prettyBody.split("\n");
    console.log(labelColor("Request:"));
    for (const line of bodyLines) {
      console.log(chalk.yellow(line));
    }
  }

  if (result.responseBody !== undefined) {
    const prettyResponse =
      typeof result.responseBody === "object"
        ? JSON.stringify(result.responseBody, null, 2)
        : String(result.responseBody);
    const truncated =
      prettyResponse.length > 1000
        ? prettyResponse.substring(0, 1000) + "..."
        : prettyResponse;
    const responseLines = truncated.split("\n");
    console.log(labelColor("Response:"));
    for (const line of responseLines) {
      console.log(chalk.greenBright(line));
    }
  }

  if (result.errorMessage) {
    console.log(labelColor("Error:"));
    console.log(chalk.redBright(result.errorMessage));
  }

  console.log();
}

function renderSummaryTable(results: Array<{ method: string; path: string; status: string; statusCode: number | string }>) {
  const table = new Table({
    head: [
      chalk.white.bold("METHOD"),
      chalk.white.bold("ENDPOINT"),
      chalk.white.bold("STATUS"),
    ],
    colWidths: [10, 50, 15],
    wordWrap: true,
    style: {
      head: [],
      border: ["cyan"],
    },
  });

  for (const result of results) {
    const statusColor = String(result.statusCode).startsWith("2")
      ? chalk.green
      : String(result.statusCode).startsWith("4") ||
          String(result.statusCode).startsWith("5")
        ? chalk.red
        : chalk.yellow;

    table.push([
      chalk.cyan(result.method),
      chalk.white(result.path),
      statusColor(`${result.status} (${result.statusCode})`),
    ]);
  }

  console.log();
  console.log(table.toString());
}

export async function runTests(
  endpoints: Endpoint[],
  options: RunTestsOptions,
) {
  const prompt = options.prompt || (inquirer.prompt as PromptFn);
  const fetchImpl = options.fetchImpl || fetch;

  if (endpoints.length === 0) {
    console.log(chalk.red("No endpoints selected"));
    return;
  }

  const hasWriteEndpoints = endpoints.some((endpoint) =>
    ["POST", "PUT", "PATCH"].includes(endpoint.method),
  );
  const preferAiPayload = options.preferAiPayload !== false;

  if (hasWriteEndpoints) {
    if (preferAiPayload && !isGeminiAvailable()) {
      const warningBox = boxen(
        `${logSymbols.warning} Gemini provider credential not configured\nAI payload generation disabled\n\nRun \`sonic-point init\` to enable AI-powered payload generation`,
        {
          padding: 1,
          margin: 1,
          borderStyle: "round",
          borderColor: "yellow",
        },
      );
      console.log(warningBox);
    } else {
      // Gemini is available
    }
  }

  const { token, baseUrl } = await loginAndGetToken(
    options.rootDir,
    prompt,
    fetchImpl,
  );
  const preflight = await runPreflight(baseUrl, fetchImpl);

  if (!preflight.ok) {
    console.log(chalk.red(`Base URL: ${baseUrl}`));
    console.log(chalk.red(`Connection error: ${preflight.reason}`));
    console.log(
      chalk.yellow(
        "Run `sonic-point init` and point Base URL to a running backend server.",
      ),
    );
    return;
  }

  const schemaByEndpointId = new Map<string, SchemaDefinition>();

  if (hasWriteEndpoints) {
    const apiGraph = await buildApiGraph(options.rootDir);

    for (const node of apiGraph.endpoints) {
      if (node.schema) {
        schemaByEndpointId.set(node.id, node.schema);
      }
    }
  }

  const { projectId, projectName } = resolveProjectIdentity(options.rootDir);
  const collector = new RuntimeCollector({
    projectId,
    projectName,
    maxResponseChars: getSyncMaxResponseChars(),
    maxExamplesPerEndpoint: getSyncMaxExamplesPerEndpoint(),
    startedAt: new Date().toISOString(),
  });
  const paramCache = new Map<string, string>();
  const testResults: SummaryRow[] = [];

  for (const endpoint of endpoints) {
    const allowManualPrompt = endpoint.method !== "GET";
    const { resolvedPath } = await resolveDynamicPath(
      endpoint,
      options.allEndpoints,
      baseUrl,
      token,
      paramCache,
      prompt,
      fetchImpl,
      allowManualPrompt,
    );

    if (!resolvedPath) {
      collector.collectSkipped({
        method: endpoint.method,
        path: endpoint.path,
        reason: "Dynamic parameter could not be resolved",
      });
      testResults.push({
        method: endpoint.method,
        path: endpoint.path,
        status: logSymbols.warning,
        statusCode: "SKIPPED",
      });
      continue;
    }

    const preparedRequest = await prepareRequestPayload(
      endpoint,
      schemaByEndpointId,
      preferAiPayload,
    );

    if (["POST", "PUT", "PATCH"].includes(endpoint.method) && !preparedRequest.body) {
      collector.collectSkipped({
        method: endpoint.method,
        path: endpoint.path,
        resolvedPath,
        reason: "No request payload could be generated",
      });
      testResults.push({
        method: endpoint.method,
        path: resolvedPath,
        status: logSymbols.warning,
        statusCode: "SKIPPED",
      });
      continue;
    }

    const result = await testEndpoint(
      endpoint.method,
      resolvedPath,
      baseUrl,
      token,
      fetchImpl,
      preparedRequest.body,
    );

    const statusLabel = result.success ? logSymbols.success : logSymbols.error;
    const executionRecord = collector.collectExecution({
      method: endpoint.method,
      path: endpoint.path,
      resolvedPath,
      requestPayload: preparedRequest.body,
      responseBody: result.responseBody,
      statusCode: result.status,
      success: result.success,
      latencyMs: result.latencyMs || 0,
      authUsed: token ? "bearer" : "none",
      aiGenerated: Boolean(preparedRequest.payloadSource),
      errorMessage: result.errorMessage,
    });

    testResults.push({
      method: executionRecord.method,
      path: executionRecord.resolvedPath,
      status: statusLabel,
      statusCode: executionRecord.statusCode,
    });
  }

  if (testResults.length > 0) {
    renderSummaryTable(testResults);
  }

  const session = collector.finalize();
  const sessionCache = options.sessionCache || new SessionCache(options.rootDir);
  sessionCache.setSession(session);

  for (const record of session.results) {
    renderResult(record);
  }

  if (options.sync) {
    const syncResult = await publishRuntimeSession(
      session,
      {
        provider: options.syncProvider,
      rootDir: options.rootDir,
      },
    );
    sessionCache.setSyncResult(syncResult);
    renderSyncResult(syncResult);
  }
}

export async function publishStoredReport(
  options: ReportPublishOptions,
): Promise<boolean> {
  const sessionCache = options.sessionCache || new SessionCache(options.rootDir);
  const session = sessionCache.getSession();

  if (!session) {
    console.log(
      chalk.yellow(
        "No cached report session found. Run `sonic-point send` first to generate local test results.",
      ),
    );
    return false;
  }

  const filteredSession = filterSession(session, options.method, options.endpointTarget);

  if (filteredSession.results.length === 0) {
    console.log(chalk.yellow("No cached report entries matched the requested filter."));
    return false;
  }

  const syncResult = await publishRuntimeSession(
    filteredSession,
    {
      provider: options.syncProvider,
      rootDir: options.rootDir,
    },
  );

  sessionCache.setSyncResult(syncResult);
  renderSyncResult(syncResult);
  return true;
}

async function prepareRequestPayload(
  endpoint: Endpoint,
  schemaByEndpointId: Map<string, SchemaDefinition>,
  preferAiPayload: boolean,
): Promise<PreparedRequest> {
  if (!["POST", "PUT", "PATCH"].includes(endpoint.method)) {
    return {};
  }

  const endpointId = createEndpointId(endpoint);
  const schema = schemaByEndpointId.get(endpointId);

  if (!schema) {
    return {};
  }

  if (!preferAiPayload) {
    return {
      body: generateFallbackPayload(schema) as Record<string, unknown>,
      payloadSource: "fallback",
    };
  }

  const spinner = ora(
    `Generating AI payload for ${endpoint.method} ${endpoint.path}`,
  ).start();
  const result = await generateRequestBody({
    endpoint,
    schema,
  });

  if (result) {
    spinner.succeed(`AI payload generated from ${result.source}`);
    return {
      body: result.payload as Record<string, unknown>,
      payloadSource: result.source,
    };
  }

  spinner.warn("AI generation failed or not available");
  return {};
}

function renderSyncResult(
  result: Awaited<ReturnType<typeof publishRuntimeSession>>,
) {
  if (result.status === "success") {
    console.log();
    console.log(
      chalk.green(
        `Sync completed via ${result.summary.provider}: ${result.summary.syncedEndpoints} endpoints, ${result.summary.syncedExamples} examples.`,
      ),
    );

    if (result.summary.reportUrl) {
      console.log(chalk.cyan(`Session Report: ${result.summary.reportUrl}`));
    }

    if (result.summary.projectRef) {
      console.log(chalk.cyan(`Project: ${result.summary.projectRef}`));
    }

    if (result.summary.sessionId) {
      console.log(chalk.cyan(`Session ID: ${result.summary.sessionId}`));
    }

    return;
  }

  if (result.status === "skipped") {
    console.log();
    console.log(chalk.yellow(`Sync skipped: ${result.reason}`));
    return;
  }

  console.log();
  console.log(chalk.yellow(`Sync failed: ${result.reason}`));
}

function filterSession(
  session: import("./sync/types.js").RuntimeSession,
  method?: string,
  endpointTarget?: string,
): import("./sync/types.js").RuntimeSession {
  const normalizedMethod = method?.trim().toUpperCase();
  const normalizedTarget = endpointTarget
    ? normalizePath(endpointTarget)
    : undefined;

  const matchesResult = (record: { method: string; path: string; resolvedPath: string }) => {
    if (normalizedMethod && record.method !== normalizedMethod) {
      return false;
    }

    if (!normalizedTarget) {
      return true;
    }

    return (
      normalizePath(record.path) === normalizedTarget ||
      normalizePath(record.resolvedPath) === normalizedTarget
    );
  };

  return {
    ...session,
    results: session.results.filter(matchesResult),
    skipped: session.skipped.filter((record) => {
      if (normalizedMethod && record.method !== normalizedMethod) {
        return false;
      }

      if (!normalizedTarget) {
        return true;
      }

      return (
        normalizePath(record.path) === normalizedTarget ||
        normalizePath(record.resolvedPath || record.path) === normalizedTarget
      );
    }),
  };
}

function getSyncMaxResponseChars(): number {
  const value = Number(process.env.SYNC_MAX_RESPONSE_CHARS);

  if (Number.isFinite(value) && value > 0) {
    return value;
  }

  return 1000;
}

function getSyncMaxExamplesPerEndpoint(): number {
  const value = Number(process.env.SYNC_MAX_EXAMPLES_PER_ENDPOINT);

  if (Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }

  return 5;
}

async function promptForConfig(prompt: PromptFn): Promise<SonicPointConfig> {
  return prompt<SonicPointConfig>([
    {
      type: "input",
      name: "baseUrl",
      message: "Base URL:",
      default: "http://localhost:3000",
    },
    {
      type: "input",
      name: "loginEndpoint",
      message: "Login endpoint:",
      default: "/api/auth/login",
    },
    {
      type: "input",
      name: "email",
      message: "Email:",
      default: "admin@agritech.com",
    },
    {
      type: "password",
      name: "password",
      message: "Password:",
      default: "admin123",
    },
    {
      type: "input",
      name: "tokenField",
      message: "Token field path:",
      default: "data.token",
    },
    {
      type: "input",
      name: "token",
      message: "Token (optional, leave blank to login automatically later):",
      default: "",
    },
  ]);
}
