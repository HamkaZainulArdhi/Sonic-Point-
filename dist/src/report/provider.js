import { createClient } from "@supabase/supabase-js";
import { emitProviderWarnings, resolveSupabaseCredentials, } from "../providers/providerGateway.js";
export class SupabaseReportProvider {
    name = "supabase";
    client;
    url;
    constructor(config) {
        this.url = config.url;
        this.client = createClient(config.url, config.key, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
            },
        });
    }
    async upsertEndpoints(rows) {
        if (rows.length === 0) {
            return [];
        }
        const { data, error } = await this.client
            .from("endpoints")
            .upsert(rows, {
            onConflict: "project_id,method,path",
        })
            .select("id, project_id, method, path, resolved_path, latest_payload, latest_response, latest_status, success, latency, auth_required, updated_at, created_at");
        if (error) {
            throw new Error(`Supabase endpoint upsert failed: ${error.message}`);
        }
        return (data || []);
    }
    async insertExamples(rows) {
        if (rows.length === 0) {
            return;
        }
        const { error } = await this.client.from("endpoint_examples").insert(rows);
        if (error) {
            throw new Error(`Supabase example insert failed: ${error.message}`);
        }
    }
    async createReportSession(row) {
        const { data, error } = await this.client
            .from("report_sessions")
            .insert(row)
            .select("id, project_id, project_name, started_at, finished_at, published_at, total_tested, total_success, total_failed, total_skipped, created_at")
            .single();
        if (error) {
            throw new Error(`Supabase report session insert failed: ${error.message}`);
        }
        return data;
    }
    async insertReportSessionResults(rows) {
        if (rows.length === 0) {
            return;
        }
        const { error } = await this.client
            .from("report_session_results")
            .insert(rows);
        if (error) {
            throw new Error(`Supabase report session result insert failed: ${error.message}`);
        }
    }
    async trimExamples(endpointIds, keepLatest) {
        for (const endpointId of endpointIds) {
            const { data, error } = await this.client
                .from("endpoint_examples")
                .select("id")
                .eq("endpoint_id", endpointId)
                .order("created_at", { ascending: false });
            if (error) {
                throw new Error(`Supabase example lookup failed: ${error.message}`);
            }
            const extraIds = (data || [])
                .slice(keepLatest)
                .map((row) => String(row.id));
            if (extraIds.length === 0) {
                continue;
            }
            const { error: deleteError } = await this.client
                .from("endpoint_examples")
                .delete()
                .in("id", extraIds);
            if (deleteError) {
                throw new Error(`Supabase example prune failed: ${deleteError.message}`);
            }
        }
    }
    getDashboardUrl(_) {
        return createSupabaseDashboardUrl(this.url);
    }
    getReportUrl(sessionId) {
        return createSessionReportUrl(sessionId);
    }
}
export function resolveSupabaseConfig() {
    const resolved = resolveSupabaseCredentials(process.cwd());
    emitProviderWarnings(resolved.warnings);
    const url = resolved.url;
    const key = resolved.key;
    if (!url || !key) {
        return null;
    }
    return {
        url,
        key,
    };
}
export function createSupabaseDashboardUrl(url) {
    try {
        const parsed = new URL(url);
        const [projectRef] = parsed.hostname.split(".");
        if (!projectRef) {
            return undefined;
        }
        return `https://supabase.com/dashboard/project/${projectRef}/editor`;
    }
    catch {
        return undefined;
    }
}
export function buildEndpointUpsertRow(projectId, record) {
    return {
        project_id: projectId,
        method: record.method,
        path: record.path,
        resolved_path: record.resolvedPath,
        latest_payload: serializePayload(record.requestPayload),
        latest_response: record.responsePreview || null,
        latest_status: record.statusCode,
        success: record.success,
        latency: record.latencyMs,
        auth_required: record.authUsed !== "none",
        updated_at: record.testedAt,
    };
}
export function buildEndpointExampleInsert(endpointId, record) {
    return {
        endpoint_id: endpointId,
        payload: serializePayload(record.requestPayload),
        response: record.responsePreview || null,
        status_code: record.statusCode,
        created_at: record.testedAt,
    };
}
export function buildReportSessionInsert(session) {
    const totalSuccess = session.results.filter((record) => record.success).length;
    const totalFailed = session.results.length - totalSuccess;
    const totalSkipped = session.skipped.length;
    return {
        project_id: session.projectId,
        project_name: session.projectName,
        started_at: session.startedAt,
        finished_at: session.finishedAt,
        published_at: session.finishedAt,
        total_tested: session.results.length + totalSkipped,
        total_success: totalSuccess,
        total_failed: totalFailed,
        total_skipped: totalSkipped,
    };
}
export function buildReportSessionResultInserts(sessionId, session) {
    const executedRows = session.results.map((record) => ({
        session_id: sessionId,
        method: record.method,
        path: record.path,
        resolved_path: record.resolvedPath,
        payload: serializePayload(record.requestPayload),
        response_preview: record.responsePreview || null,
        status_code: record.statusCode,
        success: record.success,
        latency: record.latencyMs,
        auth_used: record.authUsed,
        ai_generated: record.aiGenerated,
        tested_at: record.testedAt,
        error_message: record.errorMessage || null,
    }));
    const skippedRows = session.skipped.map((record) => ({
        session_id: sessionId,
        method: record.method,
        path: record.path,
        resolved_path: record.resolvedPath || record.path,
        payload: null,
        response_preview: null,
        status_code: "SKIPPED",
        success: false,
        latency: 0,
        auth_used: "none",
        ai_generated: false,
        tested_at: record.testedAt,
        error_message: record.reason,
    }));
    return [...executedRows, ...skippedRows];
}
export function createSessionReportUrl(sessionId) {
    const baseUrl = process.env.SONIC_POINT_REPORT_BASE_URL?.trim() || "https://sider.hackathon.sev-2.com";
    return `${baseUrl.replace(/\/+$/, "")}/report/session/${sessionId}`;
}
function serializePayload(payload) {
    if (!payload) {
        return null;
    }
    return JSON.stringify(payload);
}
