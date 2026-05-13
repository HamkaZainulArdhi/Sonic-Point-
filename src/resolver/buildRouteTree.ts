import { Endpoint, FileAnalysis } from "../types/scanner.types.js";

import { resolveImportPath } from "./resolveImportPath.js";

export function buildRouteTree(
  fileMap: Map<string, FileAnalysis>,

  currentFile: string,

  currentPrefix = "",
): Endpoint[] {
  const analysis = fileMap.get(currentFile);

  if (!analysis) {
    return [];
  }

  const results: Endpoint[] = [];

  for (const endpoint of analysis.endpoints) {
    results.push({
      ...endpoint,

      path: currentPrefix + endpoint.path,
    });
  }

  for (const mount of analysis.mounts) {
    const importPath = analysis.imports[mount.variableName];

    if (!importPath) {
      continue;
    }

    const resolvedFile = resolveImportPath(currentFile, importPath);

    if (!resolvedFile) {
      continue;
    }

    const childEndpoints = buildRouteTree(
      fileMap,

      resolvedFile,

      currentPrefix + mount.prefix,
    );

    results.push(...childEndpoints);
  }

  return results;
}
