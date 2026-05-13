import fs from "fs";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import * as t from "@babel/types";
const traverse = traverseModule.default;
export function analyzeSourceFile(file) {
    const code = fs.readFileSync(file, "utf-8");
    const analysis = {
        file,
        definitions: [],
        imports: {},
        relations: [],
    };
    let ast;
    try {
        ast = parse(code, {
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
                if (t.isImportDefaultSpecifier(specifier) ||
                    t.isImportNamespaceSpecifier(specifier) ||
                    t.isImportSpecifier(specifier)) {
                    analysis.imports[specifier.local.name] = source;
                }
            }
        },
        VariableDeclarator(path) {
            const { id, init } = path.node;
            if (!t.isIdentifier(id) || !init) {
                return;
            }
            if (t.isObjectExpression(init)) {
                collectObjectDefinitions(analysis, id.name, init, file);
                collectObjectRelations(analysis, id.name, init, file);
                return;
            }
            if (t.isFunctionExpression(init) || t.isArrowFunctionExpression(init)) {
                analysis.definitions.push(createDefinition(id.name, init, file));
            }
        },
        FunctionDeclaration(path) {
            if (!path.node.id) {
                return;
            }
            analysis.definitions.push(createDefinition(path.node.id.name, path.node, file));
        },
        ObjectExpression(path) {
            const parent = path.parent;
            if (t.isVariableDeclarator(parent) &&
                t.isIdentifier(parent.id)) {
                return;
            }
            collectAnonymousRelations(analysis, path.node, file);
        },
    });
    return analysis;
}
function collectObjectDefinitions(analysis, objectName, objectExpression, file) {
    for (const property of objectExpression.properties) {
        if (t.isObjectMethod(property)) {
            const propertyName = getPropertyName(property.key);
            if (propertyName) {
                analysis.definitions.push(createDefinition(`${objectName}.${propertyName}`, property, file));
            }
            continue;
        }
        if (!t.isObjectProperty(property)) {
            continue;
        }
        const propertyName = getPropertyName(property.key);
        if (propertyName &&
            (t.isFunctionExpression(property.value) ||
                t.isArrowFunctionExpression(property.value))) {
            analysis.definitions.push(createDefinition(`${objectName}.${propertyName}`, property.value, file));
        }
    }
}
function createDefinition(name, node, file) {
    return {
        name,
        file,
        source: getSourceLocation(file, node),
        calls: collectCalls(node, file),
    };
}
function collectCalls(node, file) {
    const calls = [];
    let order = 0;
    walkNode(node, (child) => {
        if (!t.isCallExpression(child)) {
            return;
        }
        const expression = expressionToString(child.callee);
        if (!expression) {
            return;
        }
        const [calleeObject, calleeProperty] = splitCalleeExpression(expression);
        calls.push({
            expression,
            calleeObject,
            calleeProperty,
            kind: classifyCall(calleeObject, calleeProperty),
            intent: classifyIntent(calleeProperty),
            order: order++,
            source: getSourceLocation(file, child),
        });
    });
    return calls;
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
function classifyCall(calleeObject, calleeProperty) {
    if (!calleeObject || !calleeProperty) {
        return "unknown";
    }
    if (calleeObject === "prisma" || calleeObject.startsWith("prisma.")) {
        return "prisma";
    }
    if (/service$/i.test(calleeObject)) {
        return "service";
    }
    if (/(model|entity)$/i.test(calleeObject) || /^[A-Z]/.test(calleeObject)) {
        return "model";
    }
    return "unknown";
}
function classifyIntent(method) {
    if (!method) {
        return "unknown";
    }
    if (/^(create|insert|save|update|upsert|delete|destroy|remove)$/i.test(method)) {
        return "write";
    }
    if (/^(find|findOne|findById|findMany|findUnique|count|aggregate|get|list)$/i.test(method)) {
        return "read";
    }
    return "unknown";
}
function collectObjectRelations(analysis, objectName, objectExpression, file) {
    collectRelationsFromObject(analysis, objectName, objectExpression, file);
}
function collectAnonymousRelations(_analysis, objectExpression, file) {
    void objectExpression;
    void file;
}
function collectRelationsFromObject(analysis, from, objectExpression, file) {
    for (const property of objectExpression.properties) {
        if (!t.isObjectProperty(property)) {
            continue;
        }
        const directRelation = relationFromProperty(from, property, file);
        if (directRelation) {
            analysis.relations.push(directRelation);
        }
        if (t.isObjectExpression(property.value)) {
            collectRelationsFromObject(analysis, from, property.value, file);
        }
    }
}
function relationFromProperty(from, property, file) {
    const keyName = getPropertyName(property.key);
    if (!keyName || !/(ref|references|belongsTo|hasMany|hasOne|relation|model)$/i.test(keyName)) {
        return null;
    }
    const target = getRelationTargetName(property.value);
    if (target) {
        return {
            from,
            to: target,
            source: getSourceLocation(file, property),
        };
    }
    return null;
}
function getRelationTargetName(node) {
    if (t.isStringLiteral(node)) {
        return node.value;
    }
    if (t.isIdentifier(node)) {
        return node.name;
    }
    if (t.isObjectExpression(node)) {
        for (const property of node.properties) {
            if (!t.isObjectProperty(property)) {
                continue;
            }
            const key = getPropertyName(property.key);
            if (key && /^(ref|model|references)$/i.test(key)) {
                return getRelationTargetName(property.value);
            }
        }
    }
    return null;
}
function expressionToString(node) {
    if (t.isIdentifier(node)) {
        return node.name;
    }
    if (t.isThisExpression(node)) {
        return "this";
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
function splitCalleeExpression(expression) {
    const parts = expression.split(".");
    if (parts.length < 2) {
        return [undefined, undefined];
    }
    return [parts.slice(0, -1).join("."), parts[parts.length - 1]];
}
function getPropertyName(node) {
    if (t.isIdentifier(node))
        return node.name;
    if (t.isStringLiteral(node))
        return node.value;
    return null;
}
function getSourceLocation(file, node) {
    return {
        file,
        line: node.loc?.start.line,
        column: node.loc?.start.column,
    };
}
