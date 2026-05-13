import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  emitProviderWarnings,
  resetProviderWarningState,
  resolveGeminiApiKey,
  resolveSupabaseCredentials,
} from "../src/providers/providerGateway.js";
import { saveProviderConfig } from "../src/providers/providerConfig.js";
import { isGeminiAvailable } from "../src/ai/geminiClient.js";
import { resolveSupabaseConfig } from "../src/sync/supabaseProvider.js";

async function main() {
  await runCliConfigResolvesWithoutProjectEnvTest();
  await runCliConfigPreferredOverLegacyEnvTest();
  await runLegacyWarningDetectionTest();
}

async function runCliConfigResolvesWithoutProjectEnvTest() {
  const homeDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-home-"));
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-project-"));

  withEnv(
    {
      SONIC_POINT_HOME: homeDir,
      SONIC_POINT_GEMINI_API_KEY: undefined,
      SONIC_POINT_SUPABASE_URL: undefined,
      SONIC_POINT_SUPABASE_KEY: undefined,
      GEMINI_API_KEY: undefined,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
      SUPABASE_ANON_KEY: undefined,
    },
    () => {
      saveProviderConfig({
        geminiApiKey: "cli-gemini-key",
        supabaseUrl: "https://project.supabase.co",
        supabaseKey: "cli-supabase-key",
      });

      const gemini = resolveGeminiApiKey(projectDir);
      const supabase = resolveSupabaseCredentials(projectDir);

      assert.equal(gemini.value, "cli-gemini-key");
      assert.equal(gemini.source, "cli-config");
      assert.equal(isGeminiAvailable(), true);
      assert.equal(supabase.url, "https://project.supabase.co");
      assert.equal(supabase.key, "cli-supabase-key");
      assert.equal(supabase.source, "cli-config");
      assert.deepEqual(resolveSupabaseConfig(), {
        url: "https://project.supabase.co",
        key: "cli-supabase-key",
      });
    },
  );
}

async function runCliConfigPreferredOverLegacyEnvTest() {
  const homeDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-home-"));
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-project-"));

  withEnv(
    {
      SONIC_POINT_HOME: homeDir,
      GEMINI_API_KEY: "legacy-gemini-key",
      NEXT_PUBLIC_SUPABASE_URL: "https://legacy.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "legacy-supabase-key",
      SUPABASE_ANON_KEY: undefined,
    },
    () => {
      saveProviderConfig({
        geminiApiKey: "cli-gemini-key",
        supabaseUrl: "https://cli.supabase.co",
        supabaseKey: "cli-supabase-key",
      });

      const gemini = resolveGeminiApiKey(projectDir);
      const supabase = resolveSupabaseCredentials(projectDir);

      assert.equal(gemini.value, "cli-gemini-key");
      assert.equal(gemini.source, "cli-config");
      assert.equal(supabase.url, "https://cli.supabase.co");
      assert.equal(supabase.key, "cli-supabase-key");
      assert.equal(supabase.source, "cli-config");
    },
  );
}

async function runLegacyWarningDetectionTest() {
  const homeDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-home-"));
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-project-"));
  fs.writeFileSync(
    path.join(projectDir, ".env"),
    [
      "GEMINI_API_KEY=legacy-key",
      "NEXT_PUBLIC_SUPABASE_URL=https://legacy.supabase.co",
      "SUPABASE_ANON_KEY=legacy-supabase-key",
    ].join("\n"),
    "utf-8",
  );

  withEnv(
    {
      SONIC_POINT_HOME: homeDir,
      GEMINI_API_KEY: undefined,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
      SUPABASE_ANON_KEY: undefined,
    },
    () => {
      saveProviderConfig({
        geminiApiKey: "cli-gemini-key",
      });

      const gemini = resolveGeminiApiKey(projectDir);
      assert.match(gemini.warnings.join("\n"), /Legacy provider env vars found/);

      resetProviderWarningState();
      const warnings: string[] = [];
      const originalWarn = console.warn;
      console.warn = (...args: unknown[]) => {
        warnings.push(args.map((value) => String(value)).join(" "));
      };

      try {
        emitProviderWarnings(gemini.warnings);
      } finally {
        console.warn = originalWarn;
        resetProviderWarningState();
      }

      assert.match(warnings.join("\n"), /Legacy provider env vars found/);
    },
  );
}

function withEnv(
  values: Record<string, string | undefined>,
  callback: () => void,
): void {
  const previous = new Map<string, string | undefined>();

  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  try {
    callback();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
