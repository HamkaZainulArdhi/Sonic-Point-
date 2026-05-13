import fs from "node:fs";
import path from "node:path";
import { getProviderHomeDir } from "../providers/providerConfig.js";
export function getCloudConfigPath() {
    return path.join(getProviderHomeDir(), "cloud.json");
}
export function loadCloudConfig() {
    const configPath = getCloudConfigPath();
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
export function saveCloudConfig(config) {
    const configPath = getCloudConfigPath();
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
}
