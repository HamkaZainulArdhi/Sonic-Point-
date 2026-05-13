import { parse } from "@babel/parser";
import traverse from "@babel/traverse";
import * as t from "@babel/types";
import { readFileSync } from "fs";
/**
 * Joi Parser
 * Extracts schema definitions from Joi validation libraries
 */
export class JoiParser {
    parseFile(filePath) {
        try {
            const code = readFileSync(filePath, "utf-8");
            return this.parseCode(code, filePath);
        }
        catch (error) {
            console.error(`Failed to parse Joi file ${filePath}:`, error);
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
        // Check if this is a Joi schema
        if (!this.isJoiSchema(node.init)) {
            return null;
        }
        const schemaName = node.id.name;
        const fields = this.extractJoiFields(node.init);
        return {
            name: schemaName,
            framework: "joi",
            fields,
            sourceFile: filePath,
            variableName: schemaName,
        };
    }
    isJoiSchema(node) {
        if (!node)
            return false;
        // Check for Joi.object() or joi.object()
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
    extractJoiFields(node) {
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
            const fieldType = this.extractJoiFieldType(value);
            const isRequired = this.isJoiFieldRequired(value);
            const constraints = this.extractJoiConstraints(value);
            fields.push({
                name: keyName,
                type: fieldType,
                required: isRequired,
                constraints,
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
    extractJoiFieldType(node) {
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
    isJoiFieldRequired(node) {
        if (!t.isCallExpression(node)) {
            return false;
        }
        let current = node;
        let depth = 0;
        while (t.isCallExpression(current) && depth < 10) {
            const callee = current.callee;
            if (t.isMemberExpression(callee)) {
                const prop = callee.property;
                if (t.isIdentifier(prop) && prop.name === "required") {
                    return true;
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
        return false;
    }
    extractJoiConstraints(node) {
        const constraints = {};
        let current = node;
        let depth = 0;
        while (t.isCallExpression(current) && depth < 20) {
            const callee = current.callee;
            if (t.isMemberExpression(callee)) {
                const prop = callee.property;
                if (t.isIdentifier(prop)) {
                    const methodName = prop.name;
                    const arg = current.arguments[0];
                    if (methodName === "min" && t.isNumericLiteral(arg)) {
                        constraints.min = arg.value;
                    }
                    else if (methodName === "max" && t.isNumericLiteral(arg)) {
                        constraints.max = arg.value;
                    }
                    else if (methodName === "default" && t.isStringLiteral(arg)) {
                        constraints.default = arg.value;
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
        return Object.keys(constraints).length > 0 ? constraints : undefined;
    }
}
