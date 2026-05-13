import { parse } from "@babel/parser";
import traverse from "@babel/traverse";
import * as t from "@babel/types";
import { readFileSync } from "fs";
/**
 * Zod Parser
 * Extracts schema definitions from Zod validation library
 */
export class ZodParser {
    parseFile(filePath) {
        try {
            const code = readFileSync(filePath, "utf-8");
            return this.parseCode(code, filePath);
        }
        catch (error) {
            console.error(`Failed to parse Zod file ${filePath}:`, error);
            return [];
        }
    }
    parseCode(code, filePath) {
        const schemas = [];
        try {
            const ast = parse(code, {
                sourceType: "module",
                plugins: ["typescript", "jsx"],
            });
            traverse.default(ast, {
                VariableDeclarator: (path) => {
                    const schema = this.extractSchemaFromDeclarator(path.node, filePath);
                    if (schema) {
                        schemas.push(schema);
                    }
                },
                ExportNamedDeclaration: (path) => {
                    if (path.node.declaration && t.isVariableDeclaration(path.node.declaration)) {
                        for (const decl of path.node.declaration.declarations) {
                            if (t.isVariableDeclarator(decl)) {
                                const schema = this.extractSchemaFromDeclarator(decl, filePath);
                                if (schema) {
                                    schemas.push(schema);
                                }
                            }
                        }
                    }
                },
            });
        }
        catch (error) {
            console.error(`AST parse error in ${filePath}:`, error);
        }
        return schemas;
    }
    extractSchemaFromDeclarator(node, filePath) {
        if (!t.isIdentifier(node.id)) {
            return null;
        }
        // Check if this is a Zod schema
        if (!this.isZodSchema(node.init)) {
            return null;
        }
        const schemaName = node.id.name;
        const fields = this.extractZodFields(node.init);
        return {
            name: schemaName,
            framework: "zod",
            fields,
            sourceFile: filePath,
            variableName: schemaName,
        };
    }
    isZodSchema(node) {
        if (!node)
            return false;
        // Check for z.object()
        if (t.isCallExpression(node)) {
            const callee = node.callee;
            if (t.isMemberExpression(callee)) {
                const prop = callee.property;
                if (t.isIdentifier(prop) && prop.name === "object") {
                    return true;
                }
            }
        }
        return false;
    }
    extractZodFields(node) {
        const fields = [];
        if (!t.isCallExpression(node)) {
            return fields;
        }
        const objArg = node.arguments[0];
        if (!t.isObjectExpression(objArg)) {
            return fields;
        }
        for (const property of objArg.properties) {
            if (!t.isObjectProperty(property) && !t.isObjectMethod(property)) {
                continue;
            }
            const keyName = this.getPropertyKey(property);
            if (!keyName)
                continue;
            const value = t.isObjectProperty(property) ? property.value : null;
            if (!value)
                continue;
            const fieldType = this.extractZodFieldType(value);
            const isRequired = this.isZodFieldRequired(value);
            fields.push({
                name: keyName,
                type: fieldType,
                required: isRequired,
            });
        }
        return fields;
    }
    getPropertyKey(property) {
        if (t.isIdentifier(property.key)) {
            return property.key.name;
        }
        if (t.isStringLiteral(property.key)) {
            return property.key.value;
        }
        return null;
    }
    extractZodFieldType(node) {
        if (!t.isCallExpression(node)) {
            return "unknown";
        }
        const callee = node.callee;
        if (t.isMemberExpression(callee)) {
            const prop = callee.property;
            if (t.isIdentifier(prop)) {
                const name = prop.name.toLowerCase();
                switch (name) {
                    case "string":
                        return "string";
                    case "number":
                        return "number";
                    case "boolean":
                        return "boolean";
                    case "array":
                        return "array";
                    case "object":
                        return "object";
                    case "date":
                        return "date";
                    default:
                        return "unknown";
                }
            }
        }
        return "unknown";
    }
    isZodFieldRequired(node) {
        if (!t.isCallExpression(node)) {
            return false;
        }
        let current = node;
        let depth = 0;
        while (t.isCallExpression(current) && depth < 10) {
            const callee = current.callee;
            if (t.isMemberExpression(callee)) {
                const prop = callee.property;
                if (t.isIdentifier(prop)) {
                    const name = prop.name.toLowerCase();
                    // In Zod, fields are required by default unless .optional() is called
                    if (name === "optional") {
                        return false;
                    }
                }
            }
            if (t.isCallExpression(callee)) {
                current = callee;
            }
            else {
                break;
            }
            depth++;
        }
        // Zod fields are required by default
        return true;
    }
}
