import fs from "fs";
import path from "path";
export function resolveImportPath(currentFile, importPath) {
    const resolvedBase = path.resolve(path.dirname(currentFile), importPath);
    const possiblePaths = [
        resolvedBase,
        resolvedBase + ".js",
        resolvedBase + ".ts",
        path.join(resolvedBase, "index.js"),
        path.join(resolvedBase, "index.ts"),
    ];
    for (const possiblePath of possiblePaths) {
        if (fs.existsSync(possiblePath)) {
            return possiblePath;
        }
    }
    return null;
}
