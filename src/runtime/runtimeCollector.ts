import {
  AuthMode,
  RuntimeExecutionRecord,
  RuntimeSession,
  RuntimeSkippedRecord,
} from "../report/types.js";

export type RuntimeCollectorOptions = {
  projectId: string;
  projectName: string;
  maxResponseChars: number;
  maxExamplesPerEndpoint: number;
  startedAt?: string;
};

export type CollectExecutionInput = {
  method: string;
  path: string;
  resolvedPath: string;
  requestPayload?: Record<string, unknown>;
  responseBody?: unknown;
  statusCode: number | "ERROR";
  success: boolean;
  latencyMs: number;
  authUsed: AuthMode;
  aiGenerated: boolean;
  testedAt?: string;
  errorMessage?: string;
};

export type CollectSkippedInput = {
  method: string;
  path: string;
  resolvedPath?: string;
  reason: string;
  testedAt?: string;
};

export class RuntimeCollector {
  private readonly options: RuntimeCollectorOptions;

  private readonly results: RuntimeExecutionRecord[] = [];

  private readonly skipped: RuntimeSkippedRecord[] = [];

  constructor(options: RuntimeCollectorOptions) {
    this.options = options;
  }

  collectExecution(input: CollectExecutionInput): RuntimeExecutionRecord {
    const record: RuntimeExecutionRecord = {
      method: input.method,
      path: input.path,
      resolvedPath: input.resolvedPath,
      requestPayload: input.requestPayload,
      responseBody: input.responseBody,
      responsePreview: createResponsePreview(
        input.responseBody,
        this.options.maxResponseChars,
      ),
      statusCode: input.statusCode,
      success: input.success,
      latencyMs: input.latencyMs,
      authUsed: input.authUsed,
      aiGenerated: input.aiGenerated,
      testedAt: input.testedAt || new Date().toISOString(),
      errorMessage: input.errorMessage,
    };

    this.results.push(record);
    return record;
  }

  collectSkipped(input: CollectSkippedInput): RuntimeSkippedRecord {
    const record: RuntimeSkippedRecord = {
      method: input.method,
      path: input.path,
      resolvedPath: input.resolvedPath,
      reason: input.reason,
      testedAt: input.testedAt || new Date().toISOString(),
    };

    this.skipped.push(record);
    return record;
  }

  finalize(): RuntimeSession {
    return {
      projectId: this.options.projectId,
      projectName: this.options.projectName,
      startedAt: this.options.startedAt || new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      maxResponseChars: this.options.maxResponseChars,
      maxExamplesPerEndpoint: this.options.maxExamplesPerEndpoint,
      results: [...this.results],
      skipped: [...this.skipped],
    };
  }
}

export function createResponsePreview(
  value: unknown,
  maxChars: number,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  const serialized =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);

  if (!serialized) {
    return undefined;
  }

  if (serialized.length <= maxChars) {
    return serialized;
  }

  return `${serialized.slice(0, maxChars)}...`;
}
