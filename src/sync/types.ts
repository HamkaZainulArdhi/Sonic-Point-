export type AuthMode = "bearer" | "none";

export type RuntimeExecutionRecord = {
  method: string;
  path: string;
  resolvedPath: string;
  requestPayload?: Record<string, unknown>;
  responseBody?: unknown;
  responsePreview?: string;
  statusCode: number | "ERROR";
  success: boolean;
  latencyMs: number;
  authUsed: AuthMode;
  aiGenerated: boolean;
  testedAt: string;
  errorMessage?: string;
};

export type RuntimeSkippedRecord = {
  method: string;
  path: string;
  resolvedPath?: string;
  reason: string;
  testedAt: string;
};

export type RuntimeSession = {
  projectId: string;
  projectName: string;
  startedAt: string;
  finishedAt: string;
  maxResponseChars: number;
  maxExamplesPerEndpoint: number;
  results: RuntimeExecutionRecord[];
  skipped: RuntimeSkippedRecord[];
};

export type EndpointUpsertRow = {
  project_id: string;
  method: string;
  path: string;
  resolved_path: string;
  latest_payload: string | null;
  latest_response: string | null;
  latest_status: number | string;
  success: boolean;
  latency: number;
  auth_required: boolean;
  updated_at: string;
};

export type EndpointRow = EndpointUpsertRow & {
  id: string;
  created_at?: string;
};

export type EndpointExampleInsert = {
  endpoint_id: string;
  payload: string | null;
  response: string | null;
  status_code: number | string;
  created_at: string;
};

export type ReportSessionInsert = {
  project_id: string;
  project_name: string;
  started_at: string;
  finished_at: string;
  published_at: string;
  total_tested: number;
  total_success: number;
  total_failed: number;
  total_skipped: number;
};

export type ReportSessionRow = ReportSessionInsert & {
  id: string;
  created_at?: string;
};

export type ReportSessionResultInsert = {
  session_id: string;
  method: string;
  path: string;
  resolved_path: string;
  payload: string | null;
  response_preview: string | null;
  status_code: number | string;
  success: boolean;
  latency: number;
  auth_used: AuthMode;
  ai_generated: boolean;
  tested_at: string;
  error_message: string | null;
};

export type SyncProviderSummary = {
  provider: string;
  syncedEndpoints: number;
  syncedExamples: number;
  dashboardUrl?: string;
  projectRef?: string;
  reportId?: string;
  sessionId?: string;
  reportUrl?: string;
};

export interface SyncProvider {
  readonly name: string;
  upsertEndpoints(rows: EndpointUpsertRow[]): Promise<EndpointRow[]>;
  insertExamples(rows: EndpointExampleInsert[]): Promise<void>;
  createReportSession(row: ReportSessionInsert): Promise<ReportSessionRow>;
  insertReportSessionResults(rows: ReportSessionResultInsert[]): Promise<void>;
  trimExamples(endpointIds: string[], keepLatest: number): Promise<void>;
  getDashboardUrl(projectId: string): string | undefined;
  getReportUrl(sessionId: string): string | undefined;
}

export type SyncExecutionResult =
  | {
      status: "skipped";
      reason: string;
    }
  | {
      status: "success";
      summary: SyncProviderSummary;
    }
  | {
      status: "failed";
      reason: string;
    };
