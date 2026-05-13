import fs from "node:fs";
import os from "node:os";
import path from "node:path";
export function getProviderHomeDir() {
    const override = process.env.SONIC_POINT_HOME?.trim();
    if (override) {
        return override;
    }
    return path.join(os.homedir(), ".sonic-point");
}
export function getProviderConfigPath() {
    return path.join(getProviderHomeDir(), "providers.json");
}
export function loadProviderConfig() {
    const configPath = getProviderConfigPath();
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
export function saveProviderConfig(config) {
    const configPath = getProviderConfigPath();
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
}
