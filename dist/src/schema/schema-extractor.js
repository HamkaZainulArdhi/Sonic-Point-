/**
 * SCHEMA EXTRACTOR
 * Prioritized extraction engine:
 * 1. Joi/Zod/Yup schemas
 * 2. Controller analysis
 * 3. ORM models
 * 4. Runtime inference
 * 5. AI semantic guessing (last resort)
 */
import { ValidationType, } from "./schema.types.js";
class SchemaExtractor {
    plugins = new Map();
    cache = new Map();
    /**
     * Register extractor plugin
     */
    registerPlugin(plugin) {
        this.plugins.set(plugin.type, plugin);
    }
    /**
     * Extract schema from file content
     * Uses priority order: Joi → Zod → Yup → Controller → ORM
     */
    extract(fileContent, filePath, endpoint) {
        const cacheKey = `${filePath}:${endpoint?.path || ""}`;
        // Check cache
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }
        // Try plugins in order
        const priority = [
            ValidationType.JOI,
            ValidationType.ZOD,
            ValidationType.YUP,
            ValidationType.CONTROLLER,
            ValidationType.ORM,
        ];
        for (const type of priority) {
            const plugin = this.plugins.get(type);
            if (!plugin)
                continue;
            if (plugin.canExtract(fileContent)) {
                const definitions = plugin.extract(fileContent, filePath);
                if (definitions.length > 0) {
                    const result = this.buildExtractionResult(type, definitions, filePath);
                    this.cache.set(cacheKey, result);
                    return result;
                }
            }
        }
        return null;
    }
    /**
     * Build extraction result from validation definitions
     */
    buildExtractionResult(type, definitions, filePath) {
        const allFields = new Map();
        definitions.forEach((def) => {
            def.fields.forEach((field, name) => {
                allFields.set(name, field);
            });
        });
        return {
            validationType: type,
            fields: {
                fields: allFields,
                isArray: false,
            },
            sourceFile: filePath,
            confidence: 95, // High confidence from code extraction
        };
    }
    /**
     * Infer request shape from multiple sources
     * Combines schema extraction + controller analysis
     */
    inferRequestShape(fileContent, filePath, controllerPath) {
        const validationSources = [];
        let confidence = 0;
        let inferenceMethod = ValidationType.INFERRED;
        // Try schema extraction
        const schemaResult = this.extract(fileContent, filePath);
        if (schemaResult) {
            validationSources.push({
                type: schemaResult.validationType,
                schemaName: `${filePath}:${schemaResult.validationType}`,
                sourceFile: filePath,
                lineNumber: 0,
                fields: schemaResult.fields.fields,
            });
            confidence = schemaResult.confidence;
            inferenceMethod = schemaResult.validationType;
        }
        // If no schema found, try controller analysis
        if (validationSources.length === 0 && controllerPath) {
            // This will be implemented in controller analyzer
            confidence = 60; // Lower confidence for inferred patterns
        }
        return {
            body: validationSources.length > 0 ? {
                fields: validationSources[0].fields,
                isArray: false
            } : undefined,
            query: undefined,
            params: undefined,
            headers: undefined,
            validationSources,
            inferenceMethod,
            confidence,
        };
    }
    /**
     * Clear cache
     */
    clearCache() {
        this.cache.clear();
    }
    /**
     * Get cache statistics
     */
    getCacheStats() {
        return {
            size: this.cache.size,
            cacheableExtractions: this.cache.size,
        };
    }
}
/**
 * Singleton instance
 */
let globalExtractor = null;
export function getSchemaExtractor() {
    if (!globalExtractor) {
        globalExtractor = new SchemaExtractor();
    }
    return globalExtractor;
}
export function resetSchemaExtractor() {
    globalExtractor = null;
}
export default SchemaExtractor;
