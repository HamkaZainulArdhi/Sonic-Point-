import path from "path";

import { SourceDefinition, SourceFileAnalysis } from "../analysis/sourceAnalyzer.js";
import { ImportReference } from "../types/import.types.js";

import { resolveImportPath } from "./resolveImportPath.js";

export function resolveAnalysisFromImport(
  currentFile: string,
  importReference: ImportReference | undefined,
  analyses: Map<string, SourceFileAnalysis>,
): { file: string; analysis?: SourceFileAnalysis } | undefined {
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

export function candidateSymbolNames(
  expression: string,
  importReference?: ImportReference,
): string[] {
  const names = new Set<string>();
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

export function resolveDefinitionByExpression(
  analysis: SourceFileAnalysis | undefined,
  expression: string,
  importReference?: ImportReference,
): SourceDefinition | undefined {
  if (!analysis) {
    return undefined;
  }

  const candidates = candidateSymbolNames(expression, importReference);
  const normalizedCandidates = candidates.map((candidate) =>
    normalizeSymbol(candidate),
  );

  return analysis.definitions.find((definition) =>
    normalizedCandidates.includes(normalizeSymbol(definition.name)),
  );
}

export function normalizeSymbol(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, "")
    .replace(/[`"']/g, "")
    .toLowerCase();
}

function addCandidate(candidates: Set<string>, value: string | undefined): void {
  if (!value) {
    return;
  }

  const normalized = value.trim();
  if (!normalized) {
    return;
  }

  candidates.add(normalized);
}
