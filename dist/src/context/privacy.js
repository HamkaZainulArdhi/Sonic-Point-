import path from "path";
const SECRET_FILE_NAMES = new Set([
    ".env",
    ".env.local",
    ".env.development",
    ".env.production",
]);
export function isInsideRoot(rootDir, filePath) {
    const root = path.resolve(rootDir);
    const file = path.resolve(filePath);
    const relative = path.relative(root, file);
    return Boolean(relative) && !relative.startsWith("..") && !path.isAbsolute(relative);
}
export function isSecretBearingFile(filePath) {
    const baseName = path.basename(filePath).toLowerCase();
    return SECRET_FILE_NAMES.has(baseName) || /secret|credential|private-key/i.test(baseName);
}
export function normalizeContextPath(rootDir, filePath, mode) {
    const absoluteFile = path.resolve(filePath);
    const relativeFile = path.relative(path.resolve(rootDir), absoluteFile).replace(/\\/g, "/");
    if (mode === "absolute") {
        return {
            file: absoluteFile,
            absoluteFile,
            relativeFile,
        };
    }
    return {
        file: relativeFile,
        relativeFile,
    };
}
export function redactSecrets(code) {
    return code
        .replace(/\b(api[_-]?key|secret|token|password|private[_-]?key)\b\s*[:=]\s*(['"`])[^'"`\r\n]+\2/gi, "$1: \"[REDACTED]\"")
        .replace(/\b(process\.env\.[A-Z0-9_]+)\b\s*\|\|\s*(['"`])[^'"`\r\n]+\2/g, "$1 || \"[REDACTED]\"");
}
