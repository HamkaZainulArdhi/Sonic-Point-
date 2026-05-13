import path from "path";
import { resolveImportPath } from "./resolveImportPath.js";
export function resolveAnalysisFromImport(currentFile, importReference, analyses) {
    if (!importReference) {
        return undefined;
    }
    const resolvedFile = resolveImportPath(currentFile, importReference.source);
    if (!resolvedFile) {
        return undefined;
    }
    return {
        file: path.resolve(resolvedFile),
        analysis: analyses.get(path.resolve(resolvedFile)),
    };
}
export function candidateSymbolNames(expression, importReference) {
    const names = new Set();
    const parts = expression.split(".").filter(Boolean);
    addCandidate(names, expression);
    addCandidate(names, normalizeSymbol(expression));
    if (parts.length > 0) {
        addCandidate(names, parts[parts.length - 1]);
        addCandidate(names, parts[0]);
    }
    if (parts.length > 1) {
        const tail = parts.slice(1).join(".");
        addCandidate(names, tail);
        addCandidate(names, normalizeSymbol(tail));
    }
    if (importReference?.imported) {
        addCandidate(names, importReference.imported);
        addCandidate(names, normalizeSymbol(importReference.imported));
        const importedLeaf = importReference.imported.split(".").pop();
        if (importedLeaf) {
            addCandidate(names, importedLeaf);
        }
    }
    if (importReference?.kind === "default") {
        const leaf = parts[parts.length - 1];
        if (leaf) {
            addCandidate(names, `default.${leaf}`);
            addCandidate(names, leaf);
        }
    }
    return [...names];
}
export function resolveDefinitionByExpression(analysis, expression, importReference) {
    if (!analysis) {
        return undefined;
    }
    const candidates = candidateSymbolNames(expression, importReference);
    const normalizedCandidates = candidates.map((candidate) => normalizeSymbol(candidate));
    return analysis.definitions.find((definition) => normalizedCandidates.includes(normalizeSymbol(definition.name)));
}
export function normalizeSymbol(value) {
    return value
        .trim()
        .replace(/\s+/g, "")
        .replace(/[`"']/g, "")
        .toLowerCase();
}
function addCandidate(candidates, value) {
    if (!value) {
        return;
    }
    const normalized = value.trim();
    if (!normalized) {
        return;
    }
    candidates.add(normalized);
}
