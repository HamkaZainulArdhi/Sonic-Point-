/**
 * JOI SCHEMA EXTRACTOR PLUGIN
 * Extracts field metadata from Joi validation schemas
 * Pattern: const schema = Joi.object({ ... })
 */
import { ValidationType, FieldType, } from "../schema.types.js";
class JoiExtractorPlugin {
    type = ValidationType.JOI;
    /**
     * Check if file contains Joi schema definitions
     */
    canExtract(content) {
        return (/import\s+Joi\s+from\s+['"]joi['"]/.test(content) ||
            /const\s+\w+\s*=\s*Joi\.object\(/.test(content) ||
            /require\(['"]joi['"]\)/.test(content));
    }
    /**
     * Extract Joi schemas from content
     * Returns validation definitions with field metadata
     */
    extract(content, filePath) {
        const definitions = [];
        // Pattern: const schemaName = Joi.object({ ... })
        // Need to handle nested braces properly
        const schemaRegex = /const\s+(\w+)\s*=\s*Joi\.object\s*\(\s*(\{[\s\S]*?\})\s*\)/g;
        let match;
        while ((match = schemaRegex.exec(content)) !== null) {
            const schemaName = match[1];
            const schemaBody = match[2];
            const lineNumber = content.substring(0, match.index).split("\n").length;
            const fields = this.parseJoiSchemaBody(schemaBody);
            if (fields.size > 0) {
                definitions.push({
                    type: ValidationType.JOI,
                    schemaName,
                    sourceFile: filePath,
                    lineNumber,
                    fields,
                    rawSource: match[0],
                });
            }
        }
        return definitions;
    }
    /**
     * Parse Joi schema object body
     * Extract field names, types, and constraints
     */
    parseJoiSchemaBody(body) {
        const fields = new Map();
        // Pattern: fieldName: Joi.string().required()...
        const fieldRegex = /(\w+)\s*:\s*Joi\.(\w+)\(\)([^,}]*)/g;
        let match;
        while ((match = fieldRegex.exec(body)) !== null) {
            const fieldName = match[1];
            const joiType = match[2];
            const constraints = match[3] || "";
            const metadata = {
                name: fieldName,
                type: this.mapJoiTypeToFieldType(joiType),
                required: constraints.includes(".required()"),
                description: this.extractDescription(constraints),
                validationType: ValidationType.JOI,
            };
            // Extract additional constraints
            this.parseConstraints(constraints, metadata);
            fields.set(fieldName, metadata);
        }
        return fields;
    }
    /**
     * Map Joi type to FieldType
     */
    mapJoiTypeToFieldType(joiType) {
        const mapping = {
            string: FieldType.STRING,
            number: FieldType.NUMBER,
            boolean: FieldType.BOOLEAN,
            array: FieldType.ARRAY,
            object: FieldType.OBJECT,
            date: FieldType.DATE,
        };
        return mapping[joiType.toLowerCase()] || FieldType.UNKNOWN;
    }
    /**
     * Extract description from Joi description() method
     */
    extractDescription(constraints) {
        const match = /\.description\(['"]([^'"]+)['"]\)/.exec(constraints);
        return match ? match[1] : undefined;
    }
    /**
     * Parse constraint methods: .min(), .max(), .pattern(), etc
     */
    parseConstraints(constraints, metadata) {
        // Min length
        const minMatch = /\.min\((\d+)\)/.exec(constraints);
        if (minMatch) {
            metadata.minLength = parseInt(minMatch[1], 10);
        }
        // Max length
        const maxMatch = /\.max\((\d+)\)/.exec(constraints);
        if (maxMatch) {
            metadata.maxLength = parseInt(maxMatch[1], 10);
        }
        // Pattern/regex
        const patternMatch = /\.pattern\(\/([^/]+)\/\)/.exec(constraints);
        if (patternMatch) {
            metadata.pattern = patternMatch[1];
        }
        // Enum values
        const enumMatch = /\.valid\(([^)]+)\)/.exec(constraints);
        if (enumMatch) {
            metadata.enum = enumMatch[1]
                .split(",")
                .map((v) => v.trim().replace(/['"]/g, ""));
        }
        // Default value
        const defaultMatch = /\.default\(([^)]+)\)/.exec(constraints);
        if (defaultMatch) {
            let value = defaultMatch[1].replace(/['"]/g, "");
            // Handle special values
            if (value === "true")
                metadata.defaultValue = true;
            else if (value === "false")
                metadata.defaultValue = false;
            else if (!isNaN(Number(value)))
                metadata.defaultValue = Number(value);
            else
                metadata.defaultValue = value;
        }
    }
}
export default JoiExtractorPlugin;
