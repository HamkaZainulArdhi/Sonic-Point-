import { loadCloudConfig } from "./cloudConfig.js";
export function publishRuntimeSessionToCloud(session, client) {
    const resolvedClient = client || createDefaultCloudClient();
    if (!resolvedClient) {
        return Promise.resolve({
            status: "skipped",
            reason: "Sonic Point Cloud authentication is required for managed report publish. Run `sonic-point cloud init` or set SONIC_POINT_CLOUD_API_URL and SONIC_POINT_CLOUD_ACCESS_TOKEN.",
        });
    }
    return resolvedClient
        .publishReport(session)
        .then((response) => ({
        status: "success",
        summary: {
            provider: resolvedClient.name,
            syncedEndpoints: response.syncedEndpoints ?? session.results.length,
            syncedExamples: response.syncedExamples ?? session.results.length,
            dashboardUrl: response.dashboardUrl,
            projectRef: response.projectRef,
            reportId: response.reportId || response.sessionId,
            sessionId: response.sessionId || response.reportId,
            reportUrl: response.reportUrl,
        },
    }))
        .catch((error) => ({
        status: "failed",
        reason: error instanceof Error
            ? error.message
            : "Unknown managed publish failure",
    }));
}
export function createDefaultCloudClient() {
    const config = resolveCloudClientConfig();
    if (!config) {
        return null;
    }
    return new ManagedSonicPointCloudClient(config);
}
export function resolveCloudClientConfig() {
    const envUrl = process.env.SONIC_POINT_CLOUD_API_URL?.trim();
    const envToken = process.env.SONIC_POINT_CLOUD_ACCESS_TOKEN?.trim();
    if (envUrl && envToken) {
        return {
            apiUrl: normalizeApiUrl(envUrl),
            accessToken: envToken,
        };
    }
    const config = loadCloudConfig();
    if (config?.apiUrl?.trim() && config?.accessToken?.trim()) {
        return {
            apiUrl: normalizeApiUrl(config.apiUrl),
            accessToken: config.accessToken.trim(),
        };
    }
    return null;
}
export class ManagedSonicPointCloudClient {
    config;
    fetchImpl;
    name = "sonic-point-cloud";
    constructor(config, fetchImpl = fetch) {
        this.config = config;
        this.fetchImpl = fetchImpl;
    }
    async publishReport(session) {
        const response = await this.fetchImpl(`${this.config.apiUrl}/v1/report-sessions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${this.config.accessToken}`,
            },
            body: JSON.stringify({
                session: buildManagedReportRequest(session),
            }),
        });
        if (!response.ok) {
            throw new Error(await buildCloudError(response));
        }
        const data = (await response.json());
        return data;
    }
}
export function buildManagedReportRequest(session) {
    return {
        projectId: session.projectId,
        projectName: session.projectName,
        startedAt: session.startedAt,
        finishedAt: session.finishedAt,
        maxResponseChars: session.maxResponseChars,
        maxExamplesPerEndpoint: session.maxExamplesPerEndpoint,
        results: session.results,
        skipped: session.skipped,
    };
}
async function buildCloudError(response) {
    const body = await readResponseBody(response);
    if (body && typeof body === "object") {
        const message = String(body.message ||
            body.error ||
            "").trim();
        if (message) {
            return `Sonic Point Cloud publish failed (${response.status}): ${message}`;
        }
    }
    if (typeof body === "string" && body.trim()) {
        return `Sonic Point Cloud publish failed (${response.status}): ${body.trim()}`;
    }
    return `Sonic Point Cloud publish failed with status ${response.status}`;
}
async function readResponseBody(response) {
    const text = await response.text();
    if (!text) {
        return undefined;
    }
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
}
function normalizeApiUrl(value) {
    return value.trim().replace(/\/+$/, "");
}
