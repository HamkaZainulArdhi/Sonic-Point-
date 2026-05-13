export class RuntimeCollector {
    options;
    results = [];
    skipped = [];
    constructor(options) {
        this.options = options;
    }
    collectExecution(input) {
        const record = {
            method: input.method,
            path: input.path,
            resolvedPath: input.resolvedPath,
            requestPayload: input.requestPayload,
            responseBody: input.responseBody,
            responsePreview: createResponsePreview(input.responseBody, this.options.maxResponseChars),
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
    collectSkipped(input) {
        const record = {
            method: input.method,
            path: input.path,
            resolvedPath: input.resolvedPath,
            reason: input.reason,
            testedAt: input.testedAt || new Date().toISOString(),
        };
        this.skipped.push(record);
        return record;
    }
    finalize() {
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
export function createResponsePreview(value, maxChars) {
    if (value === undefined) {
        return undefined;
    }
    const serialized = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    if (!serialized) {
        return undefined;
    }
    if (serialized.length <= maxChars) {
        return serialized;
    }
    return `${serialized.slice(0, maxChars)}...`;
}
