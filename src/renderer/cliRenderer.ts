import chalk from "chalk";
import path from "path";

import { Endpoint } from "../types/scanner.types.js";

export function renderCLI(endpoints: Endpoint[]) {
  const grouped = new Map<string, Endpoint[]>();

  /**
   * GROUP BY FILE
   */

  for (const endpoint of endpoints) {
    const existing = grouped.get(endpoint.sourceFile) || [];

    existing.push(endpoint);

    grouped.set(endpoint.sourceFile, existing);
  }

  console.log(chalk.green(`\n✔ Found ${grouped.size} route files\n`));

  /**
   * RENDER
   */

  for (const [file, fileEndpoints] of grouped.entries()) {
    const relativePath = path.relative(process.cwd(), file);

    console.log(chalk.cyan(`📂 ${relativePath}`));

    for (const endpoint of fileEndpoints) {
      console.log(`${chalk.green(endpoint.method.padEnd(8))} ${endpoint.path}`);
    }

    console.log("");
  }
}
