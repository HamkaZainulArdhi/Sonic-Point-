import fs from "node:fs";
import path from "node:path";

import { RuntimeSession } from "./types.js";
import {
  buildEndpointExampleInsert,
  buildEndpointUpsertRow,
  buildReportSessionInsert,
  buildReportSessionResultInserts,
  resolveSupabaseConfig,
  SupabaseSyncProvider,
} from "./supabaseProvider.js";
import {
  EndpointRow,
  SyncExecutionResult,
  SyncProvider,
  SyncProviderSummary,
} from "./types.js";

export type SyncEngineOptions = {
  provider?: SyncProvider;
  rootDir?: string;
};

export async function publishRuntimeSession(
  session: RuntimeSession,
  options: SyncEngineOptions = {},
): Promise<SyncExecutionResult> {
  return syncRuntimeSession(session, options);
}

export async function syncRuntimeSession(
  session: RuntimeSession,
  options: SyncEngineOptions = {},
): Promise<SyncExecutionResult> {
  const provider =
    options.provider || createDefaultSyncProvider(options.rootDir);

  if (!provider) {
    return {
      status: "skipped",
      reason:
        "Supabase sync skipped because Sonic Point CLI provider config does not contain Supabase credentials.",
    };
  }

  try {
    const endpointRows = session.results.map((record) =>
      buildEndpointUpsertRow(session.projectId, record),
    );
    const upsertedRows = await provider.upsertEndpoints(endpointRows);
    const rowByKey = new Map<string, EndpointRow>(
      upsertedRows.map((row) => [createEndpointKey(row.method, row.path), row]),
    );

    const examples = session.results.flatMap((record) => {
      const endpointRow = rowByKey.get(createEndpointKey(record.method, record.path));

      if (!endpointRow) {
        return [];
      }

      return [buildEndpointExampleInsert(endpointRow.id, record)];
    });

    await provider.insertExamples(examples);
    await provider.trimExamples(
      upsertedRows.map((row) => row.id),
      session.maxExamplesPerEndpoint,
    );
    const reportSession = await provider.createReportSession(
      buildReportSessionInsert(session),
    );
    const sessionResultRows = buildReportSessionResultInserts(
      reportSession.id,
      session,
    );
    await provider.insertReportSessionResults(sessionResultRows);

    const summary: SyncProviderSummary = {
      provider: provider.name,
      syncedEndpoints: upsertedRows.length,
      syncedExamples: examples.length,
      dashboardUrl: provider.getDashboardUrl(session.projectId),
      sessionId: reportSession.id,
      reportId: reportSession.id,
      reportUrl: provider.getReportUrl(reportSession.id),
    };

    return {
      status: "success",
      summary,
    };
  } catch (error) {
    return {
      status: "failed",
      reason: error instanceof Error ? error.message : "Unknown sync failure",
    };
  }
}

export async function syncResultsToSupabase(
  session: RuntimeSession,
  options: SyncEngineOptions = {},
): Promise<SyncExecutionResult> {
  return syncRuntimeSession(session, options);
}

export function createDefaultSyncProvider(_: string = process.cwd()): SyncProvider | null {
  const config = resolveSupabaseConfig();

  if (!config) {
    return null;
  }

  return new SupabaseSyncProvider(config);
}

export function resolveProjectIdentity(rootDir: string): {
  projectId: string;
  projectName: string;
} {
  const override = process.env.SONIC_POINT_PROJECT_ID?.trim();

  if (override) {
    return {
      projectId: normalizeProjectId(override),
      projectName: override,
    };
  }

  const packageJsonPath = path.join(rootDir, "package.json");

  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageJson = JSON.parse(
        fs.readFileSync(packageJsonPath, "utf-8"),
      ) as { name?: string };

      if (packageJson.name) {
        return {
          projectId: normalizeProjectId(packageJson.name),
          projectName: packageJson.name,
        };
      }
    } catch {
      // Ignore invalid package.json and fall through to folder name.
    }
  }

  const folderName = path.basename(rootDir);

  return {
    projectId: normalizeProjectId(folderName),
    projectName: folderName,
  };
}

export function normalizeProjectId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "project";
}

function createEndpointKey(method: string, routePath: string): string {
  return `${method.toUpperCase()} ${routePath}`;
}
