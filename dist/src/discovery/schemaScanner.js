import { existsSync, readdirSync } from "fs";
import { join } from "path";
const SCHEMA_DIRS = [
    "src/validation",
    "src/validators",
    "src/schemas",
    "src/schema",
    "src/validations",
];
export function findSchemaFiles(rootDir) {
    const schemaFiles = [];
    for (const schemaPath of SCHEMA_DIRS) {
        const fullPath = join(rootDir, schemaPath);
        if (!existsSync(fullPath))
            continue;
        try {
            const files = readdirSync(fullPath, {
                recursive: true,
                encoding: "utf-8",
            });
            for (const file of files) {
                if (typeof file === "string" &&
                    (file.endsWith(".js") || file.endsWith(".ts"))) {
                    schemaFiles.push(join(fullPath, file));
                }
            }
        }
        catch { }
    }
    return schemaFiles;
}
