import fs from "fs";
import path from "path";

import { findAllCodeFiles } from "./discovery/fileScanner.js";
import { analyzeSourceFile } from "./analysis/sourceAnalyzer.js";
import { scanEndpoints } from "./scanner.js";
import { SnippetRecord } from "./types/backendGraph.types.js";
import { SourceLocation } from "./types/source.types.js";

export async function collectProjectSnippets(rootDir: string): Promise<SnippetRecord[]> {
  const endpoints = await scanEndpoints(rootDir);
  const snippets: SnippetRecord[] = [];
  const seen = new Set<string>();
  const analyses = new Map<string, ReturnType<typeof analyzeSourceFile>>();

  for (const file of findAllCodeFiles(rootDir)) {
    analyses.set(path.resolve(file), analyzeSourceFile(file));
  }

  for (const endpoint of endpoints) {
    if (!endpoint.sourceLocation?.line) {
      continue;
    }

    const filePath = path.resolve(endpoint.sourceFile);
    const source = fs.readFileSync(filePath, "utf-8");
    const lines = source.split(/\r?\n/);
    const [startLine, endLine] = rangeAround(endpoint.sourceLocation.line, lines.length, 4);
    const code = lines.slice(startLine - 1, endLine).join("\n");
    const symbol =
      endpoint.validationSchemas?.[0] ||
      endpoint.middlewares[0] ||
      endpoint.controller ||
      "endpoint";

    pushSnippet(
      snippets,
      seen,
      {
        id: makeId(filePath, symbol, startLine, endLine),
        file: filePath,
        relativeFile: relativePath(rootDir, filePath),
        language: languageFromFile(filePath),
        symbol,
        startLine,
        endLine,
        code,
        reason: endpoint.validationSchemas?.length
          ? "explicit-validation-middleware"
          : "route-handler-reference",
        confidence: endpoint.validationSchemas?.length ? 100 : 75,
        extractionMethod: "line-window",
        truncated: false,
      },
    );
  }

  for (const analysis of analyses.values()) {
    for (const definition of analysis.definitions) {
      if (!definition.sourceLocation?.line) {
        continue;
      }

      const filePath = path.resolve(analysis.file);
      const source = fs.readFileSync(filePath, "utf-8");
      const lines = source.split(/\r?\n/);
      const [startLine, endLine] = rangeAround(definition.sourceLocation.line, lines.length, 3);
      const code = lines.slice(startLine - 1, endLine).join("\n");

      pushSnippet(
        snippets,
        seen,
        {
          id: makeId(filePath, definition.name, startLine, endLine),
          file: filePath,
          relativeFile: relativePath(rootDir, filePath),
          language: languageFromFile(filePath),
          symbol: definition.name,
          startLine,
          endLine,
          code,
          reason: definition.kind === "object-method"
            ? "controller-service-call"
            : "route-handler-reference",
          confidence: 60,
          extractionMethod: "line-window",
          truncated: false,
        },
      );
    }
  }

  return snippets;
}

function pushSnippet(snippets: SnippetRecord[], seen: Set<string>, snippet: SnippetRecord) {
  if (seen.has(snippet.id)) {
    return;
  }

  seen.add(snippet.id);
  snippets.push(snippet);
}

function rangeAround(line: number, total: number, context: number): [number, number] {
  return [Math.max(1, line - context), Math.min(total, line + context)];
}

function makeId(file: string, symbol: string, startLine: number, endLine: number): string {
  return `snippet:${Buffer.from(`${file}:${symbol}:${startLine}:${endLine}`).toString("base64url")}`;
}

function relativePath(rootDir: string, filePath: string): string {
  return path.relative(rootDir, filePath).replace(/\\/g, "/");
}

function languageFromFile(filePath: string): SnippetRecord["language"] {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".ts" || ext === ".tsx") return "typescript";
  if (ext === ".js" || ext === ".jsx") return "javascript";
  if (ext === ".json") return "json";

  return "text";
}
