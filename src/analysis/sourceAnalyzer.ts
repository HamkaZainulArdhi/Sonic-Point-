import fs from "fs";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import * as t from "@babel/types";

import { SourceLocation } from "../types/source.types.js";
import { ImportReference } from "../types/import.types.js";

const traverse = traverseModule.default;

export interface SourceCall {
  expression: string;
  sourceLocation?: SourceLocation;
}

export interface SourceDefinition {
  name: string;
  kind: "function" | "object-method" | "variable";
  sourceLocation?: SourceLocation;
  calls: SourceCall[];
}

export interface SourceFileAnalysis {
  file: string;
  imports: Record<string, string>;
  importRefs: Record<string, ImportReference>;
  definitions: SourceDefinition[];
}

export function analyzeSourceFile(file: string): SourceFileAnalysis {
  const content = fs.readFileSync(file, "utf-8");
  const analysis: SourceFileAnalysis = {
    file,
    imports: {},
    importRefs: {},
    definitions: [],
  };

  let ast: t.File;

  try {
    ast = parse(content, {
      sourceType: "unambiguous",
      plugins: ["typescript", "jsx"],
    });
  } catch {
    return analysis;
  }

  traverse(ast, {
    ImportDeclaration(path) {
      const source = path.node.source.value;

      for (const specifier of path.node.specifiers) {
        if (
          specifier.type === "ImportDefaultSpecifier" ||
          specifier.type === "ImportSpecifier" ||
          specifier.type === "ImportNamespaceSpecifier"
        ) {
          analysis.imports[specifier.local.name] = source;
          analysis.importRefs[specifier.local.name] = {
            source,
            imported:
              specifier.type === "ImportSpecifier"
                ? specifier.imported.type === "Identifier"
                  ? specifier.imported.name
                  : specifier.imported.value
                : null,
            kind:
              specifier.type === "ImportDefaultSpecifier"
                ? "default"
                : specifier.type === "ImportNamespaceSpecifier"
                  ? "namespace"
                  : "named",
          };
        }
      }
    },
    FunctionDeclaration(path) {
      if (!path.node.id) {
        return;
      }

      analysis.definitions.push({
        name: path.node.id.name,
        kind: "function",
        sourceLocation: toLocation(file, path.node),
        calls: collectCalls(path.node.body, file),
      });
    },
    VariableDeclarator(path) {
      if (!t.isIdentifier(path.node.id) || !path.node.init) {
        return;
      }

      collectVariableDefinitions(path.node.id.name, path.node.init, file, analysis);
    },
    ExportDefaultDeclaration(path) {
      const declaration = path.node.declaration;

      if (t.isObjectExpression(declaration)) {
        collectObjectDefinitions("default", declaration, file, analysis);
      }
    },
  });

  return analysis;
}

function collectCalls(node: t.Node, file: string): SourceCall[] {
  const calls: SourceCall[] = [];

  walkNode(node, (child) => {
    if (!t.isCallExpression(child)) {
      return;
    }

    const expression = expressionToString(child.callee);

    if (!expression) {
      return;
    }

    calls.push({
      expression,
      sourceLocation: toLocation(file, child),
    });
  });

  return calls.sort((left, right) => {
    const leftLine = left.sourceLocation?.line ?? 0;
    const rightLine = right.sourceLocation?.line ?? 0;
    if (leftLine !== rightLine) {
      return leftLine - rightLine;
    }

    const leftColumn = left.sourceLocation?.column ?? 0;
    const rightColumn = right.sourceLocation?.column ?? 0;
    return leftColumn - rightColumn;
  });
}

function walkNode(node: t.Node, visit: (node: t.Node) => void): void {
  visit(node);

  for (const key of Object.keys(node) as Array<keyof typeof node>) {
    if (
      key === "loc" ||
      key === "start" ||
      key === "end" ||
      key === "leadingComments" ||
      key === "innerComments" ||
      key === "trailingComments"
    ) {
      continue;
    }

    const value = node[key];

    if (Array.isArray(value)) {
      for (const child of value) {
        if (isAstNode(child)) {
          walkNode(child, visit);
        }
      }
      continue;
    }

    if (isAstNode(value)) {
      walkNode(value, visit);
    }
  }
}

function isAstNode(value: unknown): value is t.Node {
  return Boolean(
    value &&
      typeof value === "object" &&
      "type" in value &&
      typeof (value as { type?: unknown }).type === "string",
  );
}

function expressionToString(node: t.Node): string | null {
  if (t.isIdentifier(node)) {
    return node.name;
  }

  if (t.isMemberExpression(node)) {
    const objectName = expressionToString(node.object);
    const propertyName = expressionToString(node.property);

    if (objectName && propertyName) {
      return `${objectName}.${propertyName}`;
    }
  }

  return null;
}

function toLocation(file: string, node: t.Node): SourceLocation | undefined {
  if (!node.loc) {
    return undefined;
  }

  return {
    file,
    line: node.loc.start.line,
    column: node.loc.start.column,
  };
}

function getPropertyName(node: t.Node): string | null {
  if (t.isIdentifier(node)) {
    return node.name;
  }

  if (t.isStringLiteral(node)) {
    return node.value;
  }

  return null;
}

function collectVariableDefinitions(
  baseName: string,
  init: t.Node,
  file: string,
  analysis: SourceFileAnalysis,
): void {
  if (t.isObjectExpression(init)) {
    collectObjectDefinitions(baseName, init, file, analysis);
    return;
  }

  if (t.isFunctionExpression(init) || t.isArrowFunctionExpression(init)) {
    analysis.definitions.push({
      name: baseName,
      kind: "function",
      sourceLocation: toLocation(file, init),
      calls: collectCalls(init.body, file),
    });
  }
}

function collectObjectDefinitions(
  baseName: string,
  objectExpression: t.ObjectExpression,
  file: string,
  analysis: SourceFileAnalysis,
): void {
  for (const property of objectExpression.properties) {
    if (
      t.isObjectMethod(property) ||
      (t.isObjectProperty(property) &&
        (t.isFunctionExpression(property.value) ||
          t.isArrowFunctionExpression(property.value)))
    ) {
      const methodName = getPropertyName(property.key);
      if (!methodName) {
        continue;
      }

      if (t.isObjectMethod(property)) {
        analysis.definitions.push({
          name: `${baseName}.${methodName}`,
          kind: "object-method",
          sourceLocation: toLocation(file, property),
          calls: collectCalls(property.body, file),
        });
        continue;
      }

      const value = property.value as
        | t.FunctionExpression
        | t.ArrowFunctionExpression;

      analysis.definitions.push({
        name: `${baseName}.${methodName}`,
        kind: "object-method",
        sourceLocation: toLocation(file, value),
        calls: collectCalls(value.body, file),
      });
    }
  }
}
