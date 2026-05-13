import fs from "node:fs";
import path from "node:path";

import { loadProviderConfig } from "./providerConfig.js";

type ResolvedValue = {
  value?: string;
  source: "cli-env" | "cli-config" | "legacy-env" | "missing";
  warnings: string[];
};

type ResolvedSupabaseCredentials = {
  url?: string;
  key?: string;
  source: "cli-env" | "cli-config" | "legacy-env" | "missing";
  warnings: string[];
};

const LEGACY_PROJECT_ENV_KEYS = [
  "GEMINI_API_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
];

const warnedMessages = new Set<string>();

export function resolveGeminiApiKey(rootDir = process.cwd()): ResolvedValue {
  const warnings = collectLegacyProviderWarnings(rootDir);

  const cliEnvValue = process.env.SONIC_POINT_GEMINI_API_KEY?.trim();
  if (cliEnvValue) {
    return {
      value: cliEnvValue,
      source: "cli-env",
      warnings,
    };
  }

  const config = loadProviderConfig();
  if (config?.geminiApiKey?.trim()) {
    return {
      value: config.geminiApiKey.trim(),
      source: "cli-config",
      warnings,
    };
  }

  const legacyEnvValue = process.env.GEMINI_API_KEY?.trim();
  if (legacyEnvValue) {
    warnings.push(
      "Legacy provider environment detected. Move GEMINI_API_KEY into Sonic Point CLI provider config.",
    );
    return {
      value: legacyEnvValue,
      source: "legacy-env",
      warnings,
    };
  }

  return {
    source: "missing",
    warnings,
  };
}

export function resolveSupabaseCredentials(
  rootDir = process.cwd(),
): ResolvedSupabaseCredentials {
  const warnings = collectLegacyProviderWarnings(rootDir);

  const cliEnvUrl = process.env.SONIC_POINT_SUPABASE_URL?.trim();
  const cliEnvKey = process.env.SONIC_POINT_SUPABASE_KEY?.trim();
  if (cliEnvUrl && cliEnvKey) {
    return {
      url: cliEnvUrl,
      key: cliEnvKey,
      source: "cli-env",
      warnings,
    };
  }

  const config = loadProviderConfig();
  if (config?.supabaseUrl?.trim() && config?.supabaseKey?.trim()) {
    return {
      url: config.supabaseUrl.trim(),
      key: config.supabaseKey.trim(),
      source: "cli-config",
      warnings,
    };
  }

  const legacyUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const legacyKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();

  if (legacyUrl && legacyKey) {
    warnings.push(
      "Legacy provider environment detected. Move Supabase credentials into Sonic Point CLI provider config.",
    );
    return {
      url: legacyUrl,
      key: legacyKey,
      source: "legacy-env",
      warnings,
    };
  }

  return {
    source: "missing",
    warnings,
  };
}

export function emitProviderWarnings(warnings: string[]): void {
  for (const warning of warnings) {
    if (!warnedMessages.has(warning)) {
      warnedMessages.add(warning);
      console.warn(`Warning: ${warning}`);
    }
  }
}

export function resetProviderWarningState(): void {
  warnedMessages.clear();
}

function collectLegacyProviderWarnings(rootDir: string): string[] {
  const warnings: string[] = [];
  const envPath = path.join(rootDir, ".env");

  if (!fs.existsSync(envPath)) {
    return warnings;
  }

  try {
    const content = fs.readFileSync(envPath, "utf-8");
    const detected = LEGACY_PROJECT_ENV_KEYS.filter((key) =>
      new RegExp(`(^|\\n)\\s*${escapeRegExp(key)}\\s*=`, "m").test(content),
    );

    if (detected.length > 0) {
      warnings.push(
        `Legacy provider env vars found in downstream project .env: ${detected.join(", ")}. Move them to Sonic Point CLI provider config.`,
      );
    }
  } catch {
    return warnings;
  }

  return warnings;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
