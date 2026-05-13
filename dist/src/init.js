import fs from "node:fs";
import path from "node:path";
import inquirer from "inquirer";
import chalk from "chalk";
import { loadConfig, saveConfig } from "./config.js";
import { loadProviderConfig, saveProviderConfig, } from "./providers/providerConfig.js";
function getProviderEnvDefaults(rootDir) {
    return {
        geminiApiKey: process.env.SONIC_POINT_GEMINI_API_KEY?.trim() ||
            process.env.GEMINI_API_KEY?.trim() ||
            readEnvFileValue(rootDir, "SONIC_POINT_GEMINI_API_KEY") ||
            readEnvFileValue(rootDir, "GEMINI_API_KEY"),
        supabaseUrl: process.env.SONIC_POINT_SUPABASE_URL?.trim() ||
            process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
            readEnvFileValue(rootDir, "SONIC_POINT_SUPABASE_URL") ||
            readEnvFileValue(rootDir, "NEXT_PUBLIC_SUPABASE_URL"),
        supabaseKey: process.env.SONIC_POINT_SUPABASE_KEY?.trim() ||
            process.env.SUPABASE_ANON_KEY?.trim() ||
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
            readEnvFileValue(rootDir, "SONIC_POINT_SUPABASE_KEY") ||
            readEnvFileValue(rootDir, "SUPABASE_ANON_KEY") ||
            readEnvFileValue(rootDir, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    };
}
function readEnvFileValue(rootDir, key) {
    const envPath = path.join(rootDir, ".env");
    if (!fs.existsSync(envPath)) {
        return undefined;
    }
    try {
        const content = fs.readFileSync(envPath, "utf-8");
        const pattern = new RegExp(`(?:^|\\n)\\s*${escapeRegExp(key)}\\s*=\\s*([^\\n\\r]*)`, "m");
        const match = content.match(pattern);
        if (!match) {
            return undefined;
        }
        return stripEnvValue(match[1]);
    }
    catch {
        return undefined;
    }
}
function stripEnvValue(value) {
    const trimmed = value.trim();
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
        return trimmed.slice(1, -1);
    }
    return trimmed;
}
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
export async function initializeConfig(rootDir) {
    const existing = loadConfig(rootDir);
    const existingProvider = loadProviderConfig();
    const providerEnvDefaults = getProviderEnvDefaults(rootDir);
    const answers = await inquirer.prompt([
        {
            type: "input",
            name: "baseUrl",
            message: "Base URL:",
            default: existing?.baseUrl || "http://localhost:3000",
        },
        {
            type: "input",
            name: "loginEndpoint",
            message: "Login endpoint:",
            default: existing?.loginEndpoint || "/api/auth/login",
        },
        {
            type: "input",
            name: "email",
            message: "Email:",
            default: existing?.email || "admin@agritech.com",
        },
        {
            type: "password",
            name: "password",
            message: "Password:",
            default: existing?.password || "admin123",
        },
        {
            type: "input",
            name: "tokenField",
            message: "Token field path:",
            default: existing?.tokenField || "data.token",
        },
        {
            type: "input",
            name: "token",
            message: "Token (optional, leave blank to login automatically later):",
            default: existing?.token || "",
        },
    ]);
    const config = {
        ...answers,
        token: answers.token?.trim() || undefined,
    };
    saveConfig(rootDir, config);
    const providerConfig = {
        geminiApiKey: providerEnvDefaults.geminiApiKey ||
            existingProvider?.geminiApiKey?.trim() ||
            undefined,
        supabaseUrl: providerEnvDefaults.supabaseUrl ||
            existingProvider?.supabaseUrl?.trim() ||
            undefined,
        supabaseKey: providerEnvDefaults.supabaseKey ||
            existingProvider?.supabaseKey?.trim() ||
            undefined,
    };
    const providerQuestions = [];
    if (!providerConfig.geminiApiKey) {
        providerQuestions.push({
            type: "password",
            name: "geminiApiKey",
            message: "Gemini API key (optional):",
            default: "",
        });
    }
    if (!providerConfig.supabaseUrl) {
        providerQuestions.push({
            type: "input",
            name: "supabaseUrl",
            message: "Supabase URL (optional):",
            default: "",
        });
    }
    if (!providerConfig.supabaseKey) {
        providerQuestions.push({
            type: "password",
            name: "supabaseKey",
            message: "Supabase publishable/anon key (optional):",
            default: "",
        });
    }
    if (providerQuestions.length > 0) {
        const providerAnswers = await inquirer.prompt(providerQuestions);
        providerConfig.geminiApiKey =
            providerConfig.geminiApiKey ||
                providerAnswers.geminiApiKey?.trim() ||
                undefined;
        providerConfig.supabaseUrl =
            providerConfig.supabaseUrl ||
                providerAnswers.supabaseUrl?.trim() ||
                undefined;
        providerConfig.supabaseKey =
            providerConfig.supabaseKey ||
                providerAnswers.supabaseKey?.trim() ||
                undefined;
    }
    const hasProviderConfig = Boolean(providerConfig.geminiApiKey) ||
        Boolean(providerConfig.supabaseUrl) ||
        Boolean(providerConfig.supabaseKey);
    if (hasProviderConfig) {
        saveProviderConfig(providerConfig);
        console.log(chalk.green("✔ Provider config saved to Sonic Point CLI storage\n"));
    }
    else {
        console.log(chalk.yellow("⚠ Provider config skipped because no Gemini or Supabase credentials were provided\n"));
    }
    console.log(chalk.green("\n✔ Backend target config saved"));
}
