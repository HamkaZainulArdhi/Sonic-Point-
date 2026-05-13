import { HTTP_METHODS } from "../constants/scanner.constants.js";
export function parseEndpoints(endpoints, astPath, currentFile) {
    const callee = astPath.node.callee;
    if (callee.type !== "MemberExpression") {
        return;
    }
    if (callee.object.type === "Identifier" &&
        callee.property.type === "Identifier") {
        const objectName = callee.object.name;
        const method = callee.property.name;
        const isRouterObject = objectName === "router" || objectName === "app";
        if (isRouterObject && HTTP_METHODS.includes(method)) {
            const args = astPath.node.arguments;
            const firstArg = args[0];
            if (firstArg && firstArg.type === "StringLiteral") {
                const middlewares = [];
                const validationSchemas = [];
                let controller;
                for (let i = 1; i < args.length; i++) {
                    const arg = args[i];
                    if (arg.type === "Identifier") {
                        if (i === args.length - 1) {
                            controller = arg.name;
                        }
                        else {
                            middlewares.push(arg.name);
                        }
                    }
                    else if (arg.type === "MemberExpression") {
                        const expression = expressionToString(arg);
                        if (i === args.length - 1) {
                            controller = expression || undefined;
                        }
                        else if (expression) {
                            middlewares.push(expression);
                        }
                    }
                    else if (arg.type === "CallExpression") {
                        const middlewareName = getCallName(arg);
                        if (middlewareName) {
                            middlewares.push(middlewareName);
                        }
                        validationSchemas.push(...getSchemaNamesFromCall(arg));
                    }
                }
                endpoints.push({
                    method: method.toUpperCase(),
                    path: firstArg.value,
                    sourceFile: currentFile,
                    middlewares,
                    validationSchemas,
                    controller,
                    sourceLocation: getSourceLocation(currentFile, astPath.node),
                });
            }
        }
    }
}
function expressionToString(node) {
    if (!node) {
        return null;
    }
    if (node.type === "Identifier") {
        return node.name;
    }
    if (node.type === "MemberExpression") {
        const objectName = expressionToString(node.object);
        const propertyName = expressionToString(node.property);
        if (objectName && propertyName) {
            return `${objectName}.${propertyName}`;
        }
    }
    return null;
}
function getSourceLocation(currentFile, node) {
    return {
        file: currentFile,
        line: node.loc?.start?.line,
        column: node.loc?.start?.column,
    };
}
function getCallName(node) {
    const callee = node.callee;
    if (callee.type === "Identifier") {
        return callee.name;
    }
    if (callee.type === "MemberExpression" &&
        callee.property.type === "Identifier") {
        return callee.property.name;
    }
    return null;
}
function getSchemaNamesFromCall(node) {
    const schemaNames = [];
    for (const arg of node.arguments || []) {
        if (arg.type === "Identifier" && isSchemaLikeName(arg.name)) {
            schemaNames.push(arg.name);
        }
        if (arg.type === "ObjectExpression") {
            for (const prop of arg.properties || []) {
                const value = prop.value;
                if (value?.type === "Identifier" && isSchemaLikeName(value.name)) {
                    schemaNames.push(value.name);
                }
            }
        }
    }
    return schemaNames;
}
function isSchemaLikeName(name) {
    return /(schema|validator|validation|dto)$/i.test(name);
}
