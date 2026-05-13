import fs from "fs";
import path from "path";

export interface SonicPointConfig {
  baseUrl: string;
  loginEndpoint: string;
  email: string;
  password: string;
  tokenField: string;
  token?: string;
}

export function getConfigPath(rootDir: string): string {
  return path.join(rootDir, ".sonic-point.json");
}

export function loadConfig(rootDir: string): SonicPointConfig | null {
  const configPath = getConfigPath(rootDir);
  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(configPath, "utf-8");
    return JSON.parse(raw) as SonicPointConfig;
  } catch {
    return null;
  }
}

export function saveConfig(rootDir: string, config: SonicPointConfig): void {
  const configPath = getConfigPath(rootDir);
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
}
