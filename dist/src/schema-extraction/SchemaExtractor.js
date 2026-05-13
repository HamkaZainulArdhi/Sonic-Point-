import { findAllCodeFiles } from "../discovery/fileScanner.js";
import { JoiParser } from "./JoiParser.js";
import { ZodParser } from "./ZodParser.js";
import { getGlobalLogger } from "../execution/ExecutionLogger.js";
import { readFileSync, writeFileSync, existsSync, statSync } from "fs";
import path from "path";
/**
 * Schema Extractor
 * Discovers and extracts all validation schemas from codebase
 * Supports: Joi, Zod, Yup
 */
export class SchemaExtractor {
    joiParser = new JoiParser();
    zodParser = new ZodParser();
    logger = getGlobalLogger();
    /**
     * Extract all schemas from project
     */
    extractAll(rootDir) {
        const registry = {
            schemas: new Map(),
            endpointSchemas: new Map(),
        };
        // Find all code files
        const allFiles = findAllCodeFiles(rootDir);
        // Build cache key (file path + mtime)
        const fileMetas = allFiles.map((f) => {
            try {
                const s = statSync(f);
                return { f, mtime: s.mtimeMs, size: s.size };
            }
            catch {
                return { f, mtime: 0, size: 0 };
            }
        });
        const cacheKey = JSON.stringify(fileMetas);
        const cachePath = path.join(rootDir, ".sonic-cache.json");
        // Try load cache
        if (existsSync(cachePath)) {
            try {
                const raw = readFileSync(cachePath, "utf-8");
                const parsed = JSON.parse(raw);
                if (parsed && parsed.cacheKey === cacheKey && Array.isArray(parsed.schemas)) {
                    // Cache valid
                    console.log("Using schema cache (.sonic-cache.json)");
                    for (const s of parsed.schemas) {
                        registry.schemas.set(s.variableName, s);
                    }
                    return registry;
                }
            }
            catch {
                // ignore cache errors
            }
        }
        // Extract schemas from each file
        for (const filePath of allFiles) {
            const schemas = this.extractFromFile(filePath);
            for (const schema of schemas) {
                this.logger.schemaExtracted(schema.name, schema.fields.map((f) => f.name), schema.framework);
                registry.schemas.set(schema.variableName, schema);
            }
        }
        // Write cache
        try {
            const toSave = {
                cacheKey,
                schemas: Array.from(registry.schemas.values()),
            };
            writeFileSync(cachePath, JSON.stringify(toSave, null, 2), "utf-8");
        }
        catch (err) {
            // ignore cache write errors
        }
        return registry;
    }
    /**
     * Extract schemas from a single file
     */
    extractFromFile(filePath) {
        const schemas = [];
        const logger = getGlobalLogger();
        try {
            const code = readFileSync(filePath, "utf-8");
            // Detect validation framework used in file
            const frameworks = this.detectFrameworks(code);
            if (frameworks.joi) {
                logger.schemaFileFound(filePath, "joi");
                schemas.push(...this.joiParser.parseFile(filePath));
            }
            if (frameworks.zod) {
                logger.schemaFileFound(filePath, "zod");
                schemas.push(...this.zodParser.parseFile(filePath));
            }
            // TODO: Add Yup parser when ready
        }
        catch (error) {
            logger.schemaParsingFailed(filePath, error.message);
        }
        return schemas;
    }
    /**
     * Detect which validation frameworks are used in a file
     */
    detectFrameworks(code) {
        return {
            joi: /import\s+.*joi|from\s+['"]joi['"]/i.test(code) ||
                /const\s+joi\s*=/i.test(code),
            zod: /import\s+.*from\s+['"]zod['"]/i.test(code) ||
                /import\s+\{.*z\s*\}.*from\s+['"]zod['"]/i.test(code),
            yup: /import\s+.*yup|from\s+['"]yup['"]/i.test(code),
        };
    }
    /**
     * Link schemas to endpoints
     * This requires analyzing route handlers and their validators
     */
    linkSchemasToEndpoints(schemas, endpoints) {
        const linkedSchemas = [];
        // For now, use heuristic linking:
        // - POST /api/lahan likely uses createLahanSchema or lahanSchema
        // - GET endpoints don't have request schemas
        // - PUT /api/lahan/:id likely uses updateLahanSchema
        for (const endpoint of endpoints) {
            // Skip GET, DELETE (usually no request body)
            if (endpoint.method === "GET" || endpoint.method === "DELETE") {
                continue;
            }
            // Extract resource name from endpoint
            const resourceMatch = endpoint.path.match(/\/api\/(\w+)/);
            if (!resourceMatch)
                continue;
            const resourceName = resourceMatch[1];
            // Look for matching schema
            for (const schema of schemas) {
                const schemaNameLower = schema.name.toLowerCase();
                const resourceLower = resourceName.toLowerCase();
                // Match patterns:
                // - createLahanSchema -> POST /api/lahan
                // - lahanSchema -> POST /api/lahan
                // - updateLahanSchema -> PUT /api/lahan/:id
                if (schemaNameLower.includes(resourceLower) ||
                    resourceLower.includes(schemaNameLower)) {
                    linkedSchemas.push({
                        endpoint: endpoint.path,
                        method: endpoint.method,
                        schema,
                        linkedAt: new Date().toISOString(),
                    });
                    this.logger.schemaLinkedToRoute(schema.name, endpoint.path, endpoint.method);
                    break;
                }
            }
        }
        return linkedSchemas;
    }
}
