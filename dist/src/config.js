import fs from "fs";
import path from "path";
export function getConfigPath(rootDir) {
    return path.join(rootDir, ".sonic-point.json");
}
export function loadConfig(rootDir) {
    const configPath = getConfigPath(rootDir);
    if (!fs.existsSync(configPath)) {
        return null;
    }
    try {
        const raw = fs.readFileSync(configPath, "utf-8");
        return JSON.parse(raw);
    }
    catch {
        return null;
    }
}
export function saveConfig(rootDir, config) {
    const configPath = getConfigPath(rootDir);
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
}
