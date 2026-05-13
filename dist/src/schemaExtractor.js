import { readFileSync } from "fs";
import { parse } from "@babel/parser";
import { findSchemaFiles } from "./discovery/schemaScanner.js";
import { extractJoiSchemas, extractYupSchemas, extractZodSchemas, } from "./parser/schemaParser.js";
export async function scanSchemas(rootDir) {
    const schemaFiles = findSchemaFiles(rootDir);
    if (schemaFiles.length === 0) {
        return [];
    }
    const results = [];
    for (const filePath of schemaFiles) {
        try {
            const content = readFileSync(filePath, "utf-8");
            const framework = detectFramework(content);
            if (!framework)
                continue;
            let schemas = [];
            const ast = parse(content, {
                sourceType: "unambiguous",
                plugins: ["typescript", "jsx"],
                allowImportExportEverywhere: true,
            });
            if (framework === "joi") {
                schemas = extractJoiSchemas(ast, filePath);
            }
            else if (framework === "zod") {
                schemas = extractZodSchemas(ast, filePath);
            }
            else if (framework === "yup") {
                schemas = extractYupSchemas(ast, filePath);
            }
            if (schemas.length > 0) {
                results.push({
                    framework,
                    schemas,
                    filePath,
                });
            }
        }
        catch (error) {
            if (process.env.SONIC_DEBUG_SCHEMA === "true") {
                const message = error instanceof Error ? error.message : String(error);
                console.warn(`Skipping schema file: ${filePath}`);
                console.warn(`Reason: ${message}`);
            }
            continue;
        }
    }
    return results;
}
function detectFramework(content) {
    if (content.includes("Joi.") || /from\s+['"]joi['"]/.test(content)) {
        return "joi";
    }
    if (content.includes("z.") || /from\s+['"]zod['"]/.test(content)) {
        return "zod";
    }
    if (content.includes("Yup.") || /from\s+['"]yup['"]/.test(content)) {
        return "yup";
    }
    return null;
}
