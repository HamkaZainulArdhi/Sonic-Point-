/**
 * JOI SCHEMA EXTRACTOR - AST-BASED (NOT REGEX)
 * Properly traverses Babel AST to extract ALL fields and constraints
 */
import { parse } from "@babel/parser";
import * as t from "@babel/types";
import { ValidationType, FieldType, } from "../schema.types.js";
/**
 * Extract literal values from AST nodes
 */
function extractValue(node) {
    if (t.isStringLiteral(node))
        return node.value;
    if (t.isNumericLiteral(node))
        return node.value;
    if (t.isBooleanLiteral(node))
        return node.value;
    if (t.isNullLiteral(node))
        return null;
    return undefined;
}
/**
 * Traverse a Joi chain from inside-out to collect all method calls
 * Example: Joi.string().email().required()
 * Traverses: string → email → required
 */
function extractJoiChain(node) {
    const chain = [];
    let current = node;
    // Walk up the chain from outer-most call
    while (t.isCallExpression(current)) {
        const callee = current.callee;
        // Get method name from MemberExpression (e.g., .required())
        if (t.isMemberExpression(callee) && t.isIdentifier(callee.property)) {
            chain.push({
                method: callee.property.name,
                args: current.arguments,
            });
            current = callee.object;
        }
        // Or from direct identifier (e.g., Joi.string)
        else if (t.isIdentifier(callee)) {
            chain.push({
                method: callee.name,
                args: current.arguments,
            });
            break;
        }
        else {
            break;
        }
    }
    // Reverse to get correct order: Joi.string() → .email() → .required()
    return chain.reverse();
}
/**
 * Parse a single Joi field value
 * Input: Joi.string().email().required()
 * Output: { type: "string", required: true, format: "email" }
 */
function parseJoiFieldValue(fieldValue) {
    const constraints = {
        type: FieldType.UNKNOWN,
        required: false,
    };
    if (!t.isCallExpression(fieldValue)) {
        return constraints;
    }
    const chain = extractJoiChain(fieldValue);
    if (chain.length === 0)
        return constraints;
    // First call determines type
    const firstCall = chain[0];
    if (firstCall.method === "string")
        constraints.type = FieldType.STRING;
    else if (firstCall.method === "number")
        constraints.type = FieldType.NUMBER;
    else if (firstCall.method === "date")
        constraints.type = FieldType.DATE;
    else if (firstCall.method === "boolean")
        constraints.type = FieldType.BOOLEAN;
    else if (firstCall.method === "array")
        constraints.type = FieldType.ARRAY;
    else if (firstCall.method === "object")
        constraints.type = FieldType.OBJECT;
    // Process subsequent method calls (constraints)
    for (let i = 1; i < chain.length; i++) {
        const { method, args } = chain[i];
        if (method === "required") {
            constraints.required = true;
        }
        else if (method === "optional") {
            constraints.required = false;
        }
        else if (method === "email") {
            constraints.format = "email";
        }
        else if (method === "uri") {
            constraints.format = "uri";
        }
        else if (method === "min" && args[0]) {
            const val = extractValue(args[0]);
            if (typeof val === "number") {
                if (constraints.type === FieldType.STRING) {
                    constraints.minLength = val;
                }
                else {
                    constraints.min = val;
                }
            }
        }
        else if (method === "max" && args[0]) {
            const val = extractValue(args[0]);
            if (typeof val === "number") {
                if (constraints.type === FieldType.STRING) {
                    constraints.maxLength = val;
                }
                else {
                    constraints.max = val;
                }
            }
        }
        else if (method === "length" && args[0]) {
            const val = extractValue(args[0]);
            if (typeof val === "number") {
                constraints.minLength = val;
                constraints.maxLength = val;
            }
        }
        else if (method === "pattern" && args[0]) {
            if (t.isRegExpLiteral(args[0])) {
                constraints.pattern = args[0].pattern;
            }
        }
        else if (method === "valid") {
            // .valid('a', 'b', 'c')
            constraints.enum = args.map(extractValue).filter((v) => v !== undefined);
        }
        else if (method === "default" && args[0]) {
            constraints.default = extractValue(args[0]);
        }
    }
    return constraints;
}
/**
 * Parse Joi schemas from AST
 */
async function parseJoiSchemasFromAST(content) {
    try {
        const traverse = (await import("@babel/traverse")).default;
        const ast = parse(content, {
            sourceType: "module",
            plugins: ["typescript", "jsx"],
        });
        const schemas = [];
        traverse(ast, {
            VariableDeclarator(path) {
                // Pattern: const schemaName = Joi.object({ ... })
                if (!t.isIdentifier(path.node.id))
                    return;
                const schemaName = path.node.id.name;
                const init = path.node.init;
                // Check if RHS is a CallExpression (function call)
                if (!t.isCallExpression(init))
                    return;
                // Check if it's calling Joi.object()
                const callee = init.callee;
                if (!t.isMemberExpression(callee))
                    return;
                if (!t.isIdentifier(callee.property, { name: "object" }))
                    return;
                if (!t.isIdentifier(callee.object, { name: "Joi" }))
                    return;
                // Get the object literal passed to Joi.object({...})
                const objectArg = init.arguments[0];
                if (!t.isObjectExpression(objectArg))
                    return;
                const fields = [];
                // ITERATE ALL PROPERTIES IN THE OBJECT
                for (const prop of objectArg.properties) {
                    // Skip spread properties, only process regular properties
                    if (!t.isObjectProperty(prop) && !t.isObjectMethod(prop))
                        continue;
                    // Get field name
                    let fieldName = "";
                    if (t.isIdentifier(prop.key)) {
                        fieldName = prop.key.name;
                    }
                    else if (t.isStringLiteral(prop.key)) {
                        fieldName = prop.key.value;
                    }
                    else {
                        continue; // Skip computed properties for now
                    }
                    // Parse the value (Joi chain)
                    if (t.isObjectProperty(prop)) {
                        const constraints = parseJoiFieldValue(prop.value);
                        fields.push({
                            name: fieldName,
                            constraints,
                        });
                    }
                }
                // Only add schema if it has fields
                if (fields.length > 0) {
                    schemas.push({
                        name: schemaName,
                        fields,
                    });
                }
            },
        });
        return schemas;
    }
    catch (err) {
        return [];
    }
}
/**
 * Joi AST Extractor Plugin
 */
class JoiAstExtractorPlugin {
    type = ValidationType.JOI;
    canExtract(content) {
        return (/import\s+[\w\s*,{}]*Joi[\w\s*,{}]*\s+from\s+['"]joi['"]/.test(content) ||
            /Joi\.object\s*\(/.test(content) ||
            /require\(['"]joi['"]\)/.test(content));
    }
    extract(content, filePath) {
        return [];
    }
    async extractAsync(content, filePath) {
        const schemas = await parseJoiSchemasFromAST(content);
        const definitions = [];
        for (const schema of schemas) {
            const fields = new Map();
            for (const field of schema.fields) {
                const metadata = {
                    name: field.name,
                    type: field.constraints.type,
                    required: field.constraints.required,
                    validationType: ValidationType.JOI,
                    sourceFile: filePath,
                };
                if (field.constraints.format)
                    metadata.description = `format: ${field.constraints.format}`;
                if (field.constraints.minLength)
                    metadata.minLength = field.constraints.minLength;
                if (field.constraints.maxLength)
                    metadata.maxLength = field.constraints.maxLength;
                if (field.constraints.pattern)
                    metadata.pattern = field.constraints.pattern;
                if (field.constraints.enum) {
                    metadata.enum = field.constraints.enum;
                }
                if (field.constraints.default !== undefined)
                    metadata.defaultValue = field.constraints.default;
                fields.set(field.name, metadata);
            }
            definitions.push({
                type: ValidationType.JOI,
                schemaName: schema.name,
                sourceFile: filePath,
                lineNumber: 0,
                fields,
            });
        }
        return definitions;
    }
}
export default JoiAstExtractorPlugin;
