import inquirer from "inquirer";
import chalk from "chalk";
import { loadCloudConfig, saveCloudConfig, } from "./cloud/cloudConfig.js";
export async function initializeCloudConfig() {
    const existing = loadCloudConfig();
    const answers = await inquirer.prompt([
        {
            type: "input",
            name: "apiUrl",
            message: "Sonic Point Cloud API URL:",
            default: existing?.apiUrl || "",
        },
        {
            type: "password",
            name: "accessToken",
            message: "Sonic Point access token:",
            default: existing?.accessToken || "",
        },
    ]);
    const config = {
        apiUrl: answers.apiUrl?.trim() || undefined,
        accessToken: answers.accessToken?.trim() || undefined,
    };
    saveCloudConfig(config);
    console.log(chalk.green("\n✔ Sonic Point Cloud config saved to CLI storage\n"));
}
