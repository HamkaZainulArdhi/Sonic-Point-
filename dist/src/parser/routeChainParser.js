import { HTTP_METHODS } from "../constants/scanner.constants.js";
export function parseRouteChain(endpoints, astPath, currentFile) {
    const callee = astPath.node.callee;
    if (callee.type !== "MemberExpression" ||
        callee.object.type !== "CallExpression") {
        return;
    }
    const innerCall = callee.object;
    if (innerCall.callee.type === "MemberExpression" &&
        innerCall.callee.object.type === "Identifier" &&
        innerCall.callee.object.name === "router" &&
        innerCall.callee.property.type === "Identifier" &&
        innerCall.callee.property.name === "route") {
        const routeArg = innerCall.arguments[0];
        const method = callee.property.type === "Identifier" ? callee.property.name : "";
        if (routeArg &&
            routeArg.type === "StringLiteral" &&
            HTTP_METHODS.includes(method)) {
            const args = astPath.node.arguments || [];
            const handlerArg = args[args.length - 1];
            const handlerExpression = expressionToString(handlerArg);
            const middlewares = [];
            const validationSchemas = [];
            for (let i = 0; i < Math.max(args.length - 1, 0); i++) {
                const arg = args[i];
                if (arg.type === "Identifier") {
                    middlewares.push(arg.name);
                }
                else if (arg.type === "MemberExpression") {
                    const expression = expressionToString(arg);
                    if (expression) {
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
                sourceFile: currentFile,
                path: routeArg.value,
                middlewares,
                validationSchemas,
                controller: handlerExpression || undefined,
                sourceLocation: getSourceLocation(currentFile, astPath.node),
            });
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
