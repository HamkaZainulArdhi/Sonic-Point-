import fs from "fs";
import path from "path";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import * as t from "@babel/types";
import { DEFAULT_SNIPPET_OPTIONS, } from "../types/semanticContext.types.js";
import { isInsideRoot, isSecretBearingFile, normalizeContextPath, redactSecrets, } from "./privacy.js";
const traverse = traverseModule.default;
export function buildSemanticEvidencePackage(rootDir, graph, options = {}) {
    const resolvedOptions = {
        ...DEFAULT_SNIPPET_OPTIONS,
        ...options,
    };
    const snippetsByKey = new Map();
    const semanticEvidence = [];
    for (const node of graph.nodes) {
        if (!node.source?.file) {
            continue;
        }
        const evidence = {
            reason: "route-handler-reference",
            source: node.source,
            sourceSymbol: node.label,
            detail: `${node.type} node source`,
        };
        const snippet = collectSnippet(rootDir, { evidence, confidence: 60 }, snippetsByKey, resolvedOptions);
        semanticEvidence.push({
            id: `node:${node.id}`,
            evidence,
            confidence: 60,
            snippetIds: snippet ? [snippet.id] : [],
            snippets: resolvedOptions.snippetMode === "inline" && snippet && !snippet.skipped
                ? [snippet]
                : undefined,
            partial: Boolean(snippet?.truncated ||
                snippet?.extractionMethod === "line-window" ||
                snippet?.skipped),
        });
    }
    for (const edge of graph.edges) {
        const candidate = {
            evidence: edge.evidence,
            confidence: edge.confidence,
        };
        const snippet = collectSnippet(rootDir, candidate, snippetsByKey, resolvedOptions);
        const partial = Boolean(snippet?.truncated || snippet?.extractionMethod === "line-window" || snippet?.skipped);
        semanticEvidence.push({
            id: `edge:${edge.id}`,
            relation: {
                edgeId: edge.id,
                type: edge.type,
                from: edge.from,
                to: edge.to,
            },
            evidence: edge.evidence,
            confidence: edge.confidence,
            snippetIds: snippet ? [snippet.id] : [],
            snippets: resolvedOptions.snippetMode === "inline" && snippet && !snippet.skipped
                ? [snippet]
                : undefined,
            partial,
        });
    }
    for (const [index, unresolved] of graph.unresolved.entries()) {
        const snippet = collectSnippet(rootDir, { evidence: unresolved.evidence, confidence: 40 }, snippetsByKey, resolvedOptions);
        semanticEvidence.push({
            id: `unresolved:${index}:${unresolved.from}:${unresolved.expectedType}`,
            unresolved: {
                from: unresolved.from,
                expectedType: unresolved.expectedType,
                reason: unresolved.reason,
            },
            evidence: unresolved.evidence,
            confidence: 40,
            snippetIds: snippet ? [snippet.id] : [],
            snippets: resolvedOptions.snippetMode === "inline" && snippet && !snippet.skipped
                ? [snippet]
                : undefined,
            partial: true,
        });
    }
    return {
        semanticEvidence,
        snippets: enforceTotalSnippetLimit([...snippetsByKey.values()], semanticEvidence, resolvedOptions.maxTotalChars),
    };
}
function collectSnippet(rootDir, candidate, snippetsByKey, options) {
    const source = candidate.evidence.source;
    if (!source?.file) {
        return undefined;
    }
    const absoluteFile = path.resolve(source.file);
    const skipReason = getSkipReason(rootDir, absoluteFile);
    if (skipReason) {
        return collectSkippedSnippet(rootDir, absoluteFile, candidate, snippetsByKey, options, skipReason);
    }
    let content;
    try {
        content = fs.readFileSync(absoluteFile, "utf-8");
    }
    catch {
        return collectSkippedSnippet(rootDir, absoluteFile, candidate, snippetsByKey, options, "unreadable-file");
    }
    const lines = content.split(/\r?\n/);
    const range = findSymbolRange(content, candidate.evidence.sourceSymbol) ||
        lineWindowRange(lines, source.line, options.contextLines) ||
        fileHeadRange(lines, options.contextLines);
    const snippetKey = [
        absoluteFile,
        candidate.evidence.sourceSymbol || "",
        range.startLine,
        range.endLine,
    ].join(":");
    const existing = snippetsByKey.get(snippetKey);
    if (existing) {
        return existing;
    }
    const sliced = lines.slice(range.startLine - 1, range.endLine).join("\n");
    const limited = limitSnippetCode(sliced, options.maxSnippetChars, options.maxSnippetLines);
    const paths = normalizeContextPath(rootDir, absoluteFile, options.pathMode);
    const snippet = {
        id: createSnippetId(snippetKey),
        ...paths,
        language: languageFromFile(absoluteFile),
        symbol: candidate.evidence.sourceSymbol,
        startLine: range.startLine,
        endLine: Math.min(range.endLine, range.startLine + options.maxSnippetLines - 1),
        code: redactSecrets(limited.code),
        reason: candidate.evidence.reason,
        confidence: candidate.confidence,
        extractionMethod: range.extractionMethod,
        truncated: limited.truncated,
    };
    snippetsByKey.set(snippetKey, snippet);
    return snippet;
}
function findSymbolRange(content, symbol) {
    if (!symbol) {
        return undefined;
    }
    let ast;
    try {
        ast = parse(content, {
            sourceType: "unambiguous",
            plugins: ["typescript", "jsx"],
        });
    }
    catch {
        return undefined;
    }
    const symbolParts = symbol.split(".");
    const objectName = symbolParts.length > 1 ? symbolParts[0] : undefined;
    const memberName = symbolParts[symbolParts.length - 1];
    let found;
    traverse(ast, {
        FunctionDeclaration(path) {
            if (path.node.id?.name === memberName) {
                found = nodeRange(path.node, "symbol");
                path.stop();
            }
        },
        VariableDeclarator(path) {
            if (!t.isIdentifier(path.node.id)) {
                return;
            }
            if (path.node.id.name === symbol && path.node.init) {
                found = nodeRange(path.node, "symbol");
                path.stop();
                return;
            }
            if (objectName &&
                path.node.id.name === objectName &&
                t.isObjectExpression(path.node.init)) {
                const property = findObjectMember(path.node.init, memberName);
                if (property) {
                    found = nodeRange(property, "symbol");
                    path.stop();
                }
            }
        },
        ObjectMethod(path) {
            if (!objectName && getKeyName(path.node.key) === memberName) {
                found = nodeRange(path.node, "symbol");
                path.stop();
            }
        },
        ObjectProperty(path) {
            if (!objectName && getKeyName(path.node.key) === memberName) {
                found = nodeRange(path.node, "symbol");
                path.stop();
            }
        },
    });
    return found;
}
function findObjectMember(objectExpression, memberName) {
    for (const property of objectExpression.properties) {
        if ((t.isObjectProperty(property) || t.isObjectMethod(property)) &&
            getKeyName(property.key) === memberName) {
            return property;
        }
    }
    return undefined;
}
function nodeRange(node, extractionMethod) {
    if (!node.loc) {
        return undefined;
    }
    return {
        startLine: node.loc.start.line,
        endLine: node.loc.end.line,
        extractionMethod,
    };
}
function lineWindowRange(lines, line, contextLines) {
    if (!line) {
        return undefined;
    }
    return {
        startLine: Math.max(1, line - contextLines),
        endLine: Math.min(lines.length, line + contextLines),
        extractionMethod: "line-window",
    };
}
function fileHeadRange(lines, contextLines) {
    return {
        startLine: 1,
        endLine: Math.min(lines.length, contextLines * 2),
        extractionMethod: "file-head",
    };
}
function limitSnippetCode(code, maxChars, maxLines) {
    const byLines = code.split(/\r?\n/);
    const lineLimited = byLines.slice(0, maxLines).join("\n");
    const lineTruncated = byLines.length > maxLines;
    if (lineLimited.length > maxChars) {
        return {
            code: lineLimited.slice(0, maxChars),
            truncated: true,
        };
    }
    return {
        code: lineLimited,
        truncated: lineTruncated,
    };
}
function enforceTotalSnippetLimit(snippets, semanticEvidence, maxTotalChars) {
    const allowed = new Set();
    let total = 0;
    const byPriority = [...snippets].sort((a, b) => b.confidence - a.confidence);
    for (const snippet of byPriority) {
        const nextTotal = total + snippet.code.length;
        if (nextTotal > maxTotalChars) {
            for (const evidence of semanticEvidence) {
                if (evidence.snippetIds.includes(snippet.id)) {
                    evidence.omitted = true;
                    evidence.omitReason = "max-total-chars";
                    evidence.snippetIds = evidence.snippetIds.filter((id) => id !== snippet.id);
                    evidence.snippets = evidence.snippets?.filter((item) => item.id !== snippet.id);
                }
            }
            continue;
        }
        total = nextTotal;
        allowed.add(snippet.id);
    }
    return snippets.filter((snippet) => allowed.has(snippet.id));
}
function createSkippedSnippet(rootDir, absoluteFile, candidate, options, skipReason) {
    return {
        id: createSnippetId(`${absoluteFile}:${candidate.evidence.sourceSymbol || ""}:skipped:${skipReason}`),
        ...normalizeContextPath(rootDir, absoluteFile, options.pathMode),
        language: languageFromFile(absoluteFile),
        symbol: candidate.evidence.sourceSymbol,
        code: "",
        reason: candidate.evidence.reason,
        confidence: candidate.confidence,
        extractionMethod: "skipped",
        truncated: false,
        skipped: true,
        skipReason,
    };
}
function collectSkippedSnippet(rootDir, absoluteFile, candidate, snippetsByKey, options, skipReason) {
    const key = `${absoluteFile}:${candidate.evidence.sourceSymbol || ""}:skipped:${skipReason}`;
    const existing = snippetsByKey.get(key);
    if (existing) {
        return existing;
    }
    const snippet = createSkippedSnippet(rootDir, absoluteFile, candidate, options, skipReason);
    snippetsByKey.set(key, snippet);
    return snippet;
}
function getSkipReason(rootDir, filePath) {
    if (!isInsideRoot(rootDir, filePath)) {
        return "outside-project-root";
    }
    if (isSecretBearingFile(filePath)) {
        return "secret-bearing-file";
    }
    return null;
}
function getKeyName(node) {
    if (t.isIdentifier(node))
        return node.name;
    if (t.isStringLiteral(node))
        return node.value;
    return null;
}
function createSnippetId(value) {
    return `snippet:${Buffer.from(value).toString("base64url")}`;
}
function languageFromFile(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    if (extension === ".ts" || extension === ".tsx")
        return "typescript";
    if (extension === ".js" || extension === ".jsx")
        return "javascript";
    if (extension === ".json")
        return "json";
    return extension.replace(".", "") || "text";
}
