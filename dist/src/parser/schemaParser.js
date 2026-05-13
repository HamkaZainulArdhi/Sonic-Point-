import traverse from "@babel/traverse";
import * as t from "@babel/types";
export function extractJoiSchemas(ast, filePath) {
    return extractSchemas(ast, filePath, "joi");
}
export function extractZodSchemas(ast, filePath) {
    return extractSchemas(ast, filePath, "zod");
}
export function extractYupSchemas(ast, filePath) {
    return extractSchemas(ast, filePath, "yup");
}
function extractSchemas(ast, filePath, framework) {
    const schemas = [];
    traverse.default(ast, {
        VariableDeclarator(path) {
            const { id, init } = path.node;
            const objectArg = getSchemaObjectExpression(init, framework);
            if (!t.isIdentifier(id) || !objectArg) {
                return;
            }
            const schemaName = id.name;
            const properties = extractProperties(objectArg, framework);
            schemas.push({
                name: schemaName,
                framework,
                properties,
                filePath,
            });
        },
    });
    return schemas;
}
function getSchemaObjectExpression(node, framework) {
    let current = node;
    while (t.isCallExpression(current)) {
        const objectArg = getObjectArgFromSchemaCall(current, framework);
        if (objectArg) {
            return objectArg;
        }
        if (!t.isMemberExpression(current.callee)) {
            return null;
        }
        current = current.callee.object;
    }
    return null;
}
function getObjectArgFromSchemaCall(callExpr, framework) {
    const { callee } = callExpr;
    if (!t.isMemberExpression(callee) || !t.isIdentifier(callee.property)) {
        return null;
    }
    if (callee.property.name === "shape" &&
        framework === "yup" &&
        isSchemaObjectChain(callee.object, framework) &&
        t.isObjectExpression(callExpr.arguments[0])) {
        return callExpr.arguments[0];
    }
    if (callee.property.name !== "object") {
        return null;
    }
    if (!isFrameworkRoot(callee.object, framework)) {
        return null;
    }
    const firstArg = callExpr.arguments[0];
    return t.isObjectExpression(firstArg) ? firstArg : null;
}
function isFrameworkRoot(node, framework) {
    if (!t.isIdentifier(node)) {
        return false;
    }
    if (framework === "joi") {
        return node.name === "Joi" || node.name === "joi";
    }
    if (framework === "zod") {
        return node.name === "z" || node.name === "zod";
    }
    return node.name === "Yup" || node.name === "yup";
}
function isSchemaObjectChain(node, framework) {
    let current = node;
    while (t.isCallExpression(current)) {
        const { callee } = current;
        if (t.isMemberExpression(callee) &&
            t.isIdentifier(callee.property, { name: "object" }) &&
            isFrameworkRoot(callee.object, framework)) {
            return true;
        }
        if (!t.isMemberExpression(callee)) {
            return false;
        }
        current = callee.object;
    }
    return false;
}
function extractProperties(objExpr, framework) {
    const properties = [];
    for (const prop of objExpr.properties) {
        if (!t.isObjectProperty(prop))
            continue;
        const keyName = getKeyName(prop.key);
        if (!keyName)
            continue;
        const fieldDef = extractFieldDefinition(prop.value, framework);
        properties.push({
            name: keyName,
            ...fieldDef,
        });
    }
    return properties;
}
function getKeyName(key) {
    if (t.isIdentifier(key))
        return key.name;
    if (t.isStringLiteral(key))
        return key.value;
    return null;
}
function extractFieldDefinition(value, framework) {
    const fieldInfo = {
        type: "any",
        required: framework === "zod",
        default: undefined,
        enumValues: undefined,
        constraints: undefined,
        formats: undefined,
    };
    if (!t.isCallExpression(value)) {
        return fieldInfo;
    }
    const chainInfo = extractChainInfo(value, framework);
    fieldInfo.type = chainInfo.type;
    fieldInfo.required = chainInfo.required;
    fieldInfo.default = chainInfo.defaultValue;
    fieldInfo.enumValues = chainInfo.enumValues;
    fieldInfo.constraints = chainInfo.constraints;
    fieldInfo.formats = chainInfo.formats;
    return fieldInfo;
}
function extractChainInfo(callExpr, framework) {
    const methods = [];
    let baseType = "any";
    // Traverse from outer to inner: Joi.string().required() → start from .required()
    let current = callExpr;
    while (t.isCallExpression(current)) {
        const { callee, arguments: args } = current;
        if (t.isMemberExpression(callee)) {
            const methodName = t.isIdentifier(callee.property)
                ? callee.property.name
                : null;
            if (methodName) {
                methods.unshift({ name: methodName, args });
            }
            // Move deeper: callee.object is the next call in chain
            current = callee.object;
        }
        else {
            break;
        }
    }
    // First method in methods array is base type
    if (methods.length > 0 && isBaseTypeMethod(methods[0].name)) {
        baseType = methods[0].name;
    }
    let required = framework === "zod";
    let defaultValue;
    const enumValues = [];
    const constraints = [];
    const formats = [];
    // Process methods to extract required/default/validation metadata
    for (const method of methods) {
        if (method.name === "required") {
            required = true;
        }
        else if (method.name === "optional") {
            required = false;
        }
        else if (method.name === "default") {
            defaultValue = parseLiteralArg(method.args[0]);
            required = false;
        }
        else if (method.name === "valid" || method.name === "oneOf") {
            enumValues.push(...extractEnumValues(method.args));
        }
        else if (isFormatMethod(method.name)) {
            formats.push(normalizeFormatName(method.name));
        }
        else {
            const constraint = extractConstraint(method.name, method.args);
            if (constraint) {
                constraints.push(constraint);
            }
        }
    }
    return {
        type: baseType,
        required,
        defaultValue,
        enumValues: enumValues.length > 0 ? enumValues : undefined,
        constraints: constraints.length > 0 ? constraints : undefined,
        formats: formats.length > 0 ? [...new Set(formats)] : undefined,
    };
}
function isBaseTypeMethod(name) {
    return [
        "string",
        "number",
        "boolean",
        "date",
        "array",
        "object",
        "email",
        "any",
    ].includes(name);
}
function serializeArg(arg) {
    if (t.isStringLiteral(arg))
        return `"${arg.value}"`;
    if (t.isNumericLiteral(arg))
        return String(arg.value);
    if (t.isBooleanLiteral(arg))
        return String(arg.value);
    if (t.isNullLiteral(arg))
        return "null";
    if (isJoiRefCall(arg) || isYupRefCall(arg)) {
        const firstArg = arg.arguments[0];
        if (t.isStringLiteral(firstArg)) {
            return firstArg.value;
        }
    }
    return "...";
}
function parseLiteralArg(arg) {
    if (!arg) {
        return undefined;
    }
    if (t.isStringLiteral(arg))
        return arg.value;
    if (t.isNumericLiteral(arg))
        return arg.value;
    if (t.isBooleanLiteral(arg))
        return arg.value;
    if (t.isNullLiteral(arg))
        return null;
    return serializeArg(arg);
}
function extractEnumValues(args) {
    const values = [];
    for (const arg of args) {
        if (t.isArrayExpression(arg)) {
            for (const element of arg.elements) {
                if (!element)
                    continue;
                const value = parseLiteralArg(element);
                if (value !== undefined && value !== "...") {
                    values.push(value);
                }
            }
            continue;
        }
        const value = parseLiteralArg(arg);
        if (value !== undefined && value !== "...") {
            values.push(value);
        }
    }
    return values;
}
function isFormatMethod(name) {
    return [
        "email",
        "uuid",
        "guid",
        "uri",
        "url",
        "iso",
        "isoDate",
        "alphanum",
        "integer",
        "positive",
        "negative",
    ].includes(name);
}
function normalizeFormatName(name) {
    if (name === "guid") {
        return "uuid";
    }
    if (name === "uri") {
        return "url";
    }
    return name;
}
function extractConstraint(name, args) {
    const firstArg = args[0];
    const firstValue = firstArg ? serializeArg(firstArg) : null;
    if (!firstArg || !firstValue || firstValue === "...") {
        return null;
    }
    if (name === "min")
        return `min: ${firstValue}`;
    if (name === "max")
        return `max: ${firstValue}`;
    if (name === "length")
        return `length: ${firstValue}`;
    if (name === "greater")
        return `> ${firstValue}`;
    if (name === "less")
        return `< ${firstValue}`;
    if (name === "pattern" || name === "regex")
        return `pattern: ${firstValue}`;
    return null;
}
function isJoiRefCall(node) {
    if (!t.isCallExpression(node) || !t.isMemberExpression(node.callee)) {
        return false;
    }
    const { object, property } = node.callee;
    return ((t.isIdentifier(object, { name: "Joi" }) ||
        t.isIdentifier(object, { name: "joi" })) &&
        t.isIdentifier(property, { name: "ref" }));
}
function isYupRefCall(node) {
    if (!t.isCallExpression(node) || !t.isMemberExpression(node.callee)) {
        return false;
    }
    const { object, property } = node.callee;
    return ((t.isIdentifier(object, { name: "Yup" }) ||
        t.isIdentifier(object, { name: "yup" })) &&
        t.isIdentifier(property, { name: "ref" }));
}
