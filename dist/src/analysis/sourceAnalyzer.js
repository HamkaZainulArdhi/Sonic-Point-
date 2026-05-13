import fs from "fs";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import * as t from "@babel/types";
const traverse = traverseModule.default;
export function analyzeSourceFile(file) {
    const content = fs.readFileSync(file, "utf-8");
    const analysis = {
        file,
        imports: {},
        importRefs: {},
        definitions: [],
    };
    let ast;
    try {
        ast = parse(content, {
            sourceType: "unambiguous",
            plugins: ["typescript", "jsx"],
        });
    }
    catch {
        return analysis;
    }
    traverse(ast, {
        ImportDeclaration(path) {
            const source = path.node.source.value;
            for (const specifier of path.node.specifiers) {
                if (specifier.type === "ImportDefaultSpecifier" ||
                    specifier.type === "ImportSpecifier" ||
                    specifier.type === "ImportNamespaceSpecifier") {
                    analysis.imports[specifier.local.name] = source;
                    analysis.importRefs[specifier.local.name] = {
                        source,
                        imported: specifier.type === "ImportSpecifier"
                            ? specifier.imported.type === "Identifier"
                                ? specifier.imported.name
                                : specifier.imported.value
                            : null,
                        kind: specifier.type === "ImportDefaultSpecifier"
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
function collectCalls(node, file) {
    const calls = [];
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
function walkNode(node, visit) {
    visit(node);
    for (const key of Object.keys(node)) {
        if (key === "loc" ||
            key === "start" ||
            key === "end" ||
            key === "leadingComments" ||
            key === "innerComments" ||
            key === "trailingComments") {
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
function isAstNode(value) {
    return Boolean(value &&
        typeof value === "object" &&
        "type" in value &&
        typeof value.type === "string");
}
function expressionToString(node) {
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
function toLocation(file, node) {
    if (!node.loc) {
        return undefined;
    }
    return {
        file,
        line: node.loc.start.line,
        column: node.loc.start.column,
    };
}
function getPropertyName(node) {
    if (t.isIdentifier(node)) {
        return node.name;
    }
    if (t.isStringLiteral(node)) {
        return node.value;
    }
    return null;
}
function collectVariableDefinitions(baseName, init, file, analysis) {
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
function collectObjectDefinitions(baseName, objectExpression, file, analysis) {
    for (const property of objectExpression.properties) {
        if (t.isObjectMethod(property) ||
            (t.isObjectProperty(property) &&
                (t.isFunctionExpression(property.value) ||
                    t.isArrowFunctionExpression(property.value)))) {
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
            const value = property.value;
            analysis.definitions.push({
                name: `${baseName}.${methodName}`,
                kind: "object-method",
                sourceLocation: toLocation(file, value),
                calls: collectCalls(value.body, file),
            });
        }
    }
}
