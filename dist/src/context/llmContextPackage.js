import { DEFAULT_SNIPPET_OPTIONS, } from "../types/semanticContext.types.js";
import { normalizeContextPath } from "./privacy.js";
import { buildSemanticEvidencePackage } from "./sourceSnippetCollector.js";
export function buildLlmContextPackage(rootDir, graph, options = {}) {
    const resolvedOptions = {
        ...DEFAULT_SNIPPET_OPTIONS,
        ...options,
    };
    const { semanticEvidence, snippets } = buildSemanticEvidencePackage(rootDir, graph, resolvedOptions);
    const snippetIds = new Set(snippets.map((snippet) => snippet.id));
    const omittedSemanticEvidence = semanticEvidence.filter((evidence) => evidence.omitted || evidence.snippetIds.some((id) => !snippetIds.has(id))).length;
    const totalSnippetChars = snippets.reduce((total, snippet) => total + snippet.code.length, 0);
    const sanitizedGraph = sanitizeGraphPaths(rootDir, graph, resolvedOptions.pathMode);
    return {
        metadata: {
            generatedBy: "sonic-point",
            packageType: "backend-semantic-context",
            snippetMode: resolvedOptions.snippetMode,
            pathMode: resolvedOptions.pathMode,
            maxSnippetChars: resolvedOptions.maxSnippetChars,
            maxTotalChars: resolvedOptions.maxTotalChars,
            totalSnippetChars,
            omittedSemanticEvidence,
        },
        graph: sanitizedGraph,
        semanticEvidence,
        snippets,
    };
}
function sanitizeGraphPaths(rootDir, graph, pathMode) {
    return sanitizeValue(rootDir, graph, pathMode);
}
function sanitizeValue(rootDir, value, pathMode, key) {
    if (Array.isArray(value)) {
        return value.map((item) => sanitizeValue(rootDir, item, pathMode));
    }
    if (value && typeof value === "object") {
        const output = {};
        for (const [childKey, childValue] of Object.entries(value)) {
            output[childKey] = sanitizeValue(rootDir, childValue, pathMode, childKey);
        }
        return output;
    }
    if (typeof value === "string" &&
        key &&
        ["file", "sourceFile", "filePath"].includes(key)) {
        return normalizeContextPath(rootDir, value, pathMode).file;
    }
    return value;
}
