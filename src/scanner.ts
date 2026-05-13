import chalk from "chalk";

import { findAllCodeFiles } from "./discovery/fileScanner.js";

import { analyzeFile } from "./parser/analyzeFile.js";

import { buildRouteTree } from "./resolver/buildRouteTree.js";

import { Endpoint, FileAnalysis } from "./types/scanner.types.js";

export async function scanEndpoints(rootDir: string): Promise<Endpoint[]> {
  const allFiles = findAllCodeFiles(rootDir);

  const fileMap = new Map<string, FileAnalysis>();

  for (const file of allFiles) {
    const analysis = analyzeFile(file);

    fileMap.set(file, analysis);
  }

  /**
   * ENTRY FILE DETECTION
   */

  const entryFiles = allFiles.filter((file) => {
    const analysis = fileMap.get(file);

    if (!analysis) {
      return false;
    }

    return analysis.mounts.length > 0;
  });

  if (entryFiles.length === 0) {
    console.log(chalk.red("❌ Entry file not found"));

    return [];
  }

  let allEndpoints: Endpoint[] = [];

  /**
   * BUILD ROUTE TREE
   */

  for (const entryFile of entryFiles) {
    const endpoints = buildRouteTree(fileMap, entryFile);

    allEndpoints.push(...endpoints);
  }

  /**
   * REMOVE DUPLICATES
   */

  const uniqueEndpoints = allEndpoints.filter(
    (endpoint, index, self) =>
      index ===
      self.findIndex(
        (e) => e.method === endpoint.method && e.path === endpoint.path,
      ),
  );

  if (uniqueEndpoints.length === 0) {
    console.log(chalk.red("❌ No endpoints found"));

    return [];
  }

  return uniqueEndpoints;
}
