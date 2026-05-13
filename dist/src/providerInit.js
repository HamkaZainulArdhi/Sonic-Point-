import inquirer from "inquirer";
import chalk from "chalk";
import { loadProviderConfig, saveProviderConfig, } from "./providers/providerConfig.js";
export async function initializeProviderConfig() {
    const existing = loadProviderConfig();
    const answers = await inquirer.prompt([
        {
            type: "password",
            name: "geminiApiKey",
            message: "Gemini API key (optional):",
            default: existing?.geminiApiKey || "",
        },
        {
            type: "input",
            name: "supabaseUrl",
            message: "Supabase URL (optional):",
            default: existing?.supabaseUrl || "",
        },
        {
            type: "password",
            name: "supabaseKey",
            message: "Supabase publishable/anon key (optional):",
            default: existing?.supabaseKey || "",
        },
    ]);
    const config = {
        geminiApiKey: answers.geminiApiKey?.trim() || undefined,
        supabaseUrl: answers.supabaseUrl?.trim() || undefined,
        supabaseKey: answers.supabaseKey?.trim() || undefined,
    };
    saveProviderConfig(config);
    console.log(chalk.green("\n✔ Provider config saved to Sonic Point CLI storage\n"));
}
