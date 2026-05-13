import chalk from "chalk";
import { ApiUnderstandingGraph } from "../types/apiGraph.types.js";
import { SchemaProperty } from "../types/schema.types.js";
import { formatSchemaPropertyType } from "./schemaRenderer.js";

export function renderApiGraph(graph: ApiUnderstandingGraph): void {
  const bodyEndpoints = graph.endpoints.filter((node) =>
    ["POST", "PUT", "PATCH"].includes(node.endpoint.method),
  );

  if (bodyEndpoints.length === 0) {
    console.log(chalk.red("\n❌ No endpoints found\n"));
    return;
  }

  console.log(chalk.green(`\n✔ Found ${bodyEndpoints.length} body endpoints\n`));

  for (const node of bodyEndpoints) {
    const title = `${node.endpoint.method.padEnd(6)} ${node.endpoint.path}`;

    console.log(chalk.green(title));
    console.log(chalk.gray("─".repeat(Math.max(title.length, 24))));
    console.log(`Schema: ${formatSchemaValue(node.schemaStatus, node.schema?.name)}`);

    if (node.schema) {
      const allFields = node.schema.properties;
      const requiredFields = allFields.filter((f) => f.required);
      const optionalFields = allFields.filter((f) => !f.required);
      
      const fieldNameWidth = getFieldNameWidth(allFields);

      if (requiredFields.length > 0) {
        console.log("");
        console.log(chalk.yellow("Required:"));

        for (const field of requiredFields) {
          console.log(
            `${chalk.red("✓")} ${field.name.padEnd(fieldNameWidth)} ${formatSchemaPropertyType(field)}`,
          );
        }
      }

      if (optionalFields.length > 0) {
        console.log("");
        console.log(chalk.cyan("Optional:"));

        for (const field of optionalFields) {
          console.log(
            `${chalk.gray("◯")} ${field.name.padEnd(fieldNameWidth)} ${formatSchemaPropertyType(field)}`,
          );
        }
      }
    }

    console.log("");
  }
}

function formatSchemaValue(status: string, schemaName?: string): string {
  if (status === "detected" && schemaName) {
    return schemaName;
  }

  return status;
}

function getFieldNameWidth(fields: SchemaProperty[]): number {
  return fields.reduce(
    (max, field) => Math.max(max, field.name.length),
    0,
  );
}
