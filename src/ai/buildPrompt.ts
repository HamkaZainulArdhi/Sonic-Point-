import { Endpoint } from "../types/scanner.types.js";
import { SchemaDefinition } from "../types/schema.types.js";

export function buildPayloadPrompt(
  endpoint: Endpoint,
  schema: SchemaDefinition,
): string {
  const requiredFields = schema.properties.filter((p) => p.required);
  const optionalFields = schema.properties.filter((p) => !p.required);

  const formatProperty = (prop: any) => {
    let desc = `${prop.name}: ${prop.type}`;

    if (prop.enumValues && prop.enumValues.length > 0) {
      desc += ` (enum: ${prop.enumValues.join(", ")})`;
    }

    if (prop.constraints && prop.constraints.length > 0) {
      desc += ` [${prop.constraints.join(", ")}]`;
    }

    if (prop.formats && prop.formats.length > 0) {
      desc += ` (formats: ${prop.formats.join(", ")})`;
    }

    return desc;
  };

  const lines = [
    "You are generating a realistic API request body.",
    "",
    `Endpoint: ${endpoint.method} ${endpoint.path}`,
    `Schema: ${schema.name}`,
    "",
    "Required fields:",
    ...requiredFields.map((p) => `- ${formatProperty(p)}`),
    "",
  ];

  if (optionalFields.length > 0) {
    lines.push("Optional fields (choose 1-2 if appropriate):");
    lines.push(...optionalFields.map((p) => `- ${formatProperty(p)}`));
    lines.push("");
  }

  lines.push(
    "Generate a realistic, valid JSON object with all required fields.",
    "For optional field, just ensure what the data type and the value that ",
    "For string fields, prefer domain-appropriate sample values.",
    "For request post ensure that the value of related columns is the same, like login and register",
    "For string fields, use realistic values (not placeholders).",
    "For numbers, use realistic positive values.",
    "For dates, use ISO 8601 format.",
    "For UUIDs, generate valid v4 UUIDs.",
    "For emails, generate realistic email address.",
    "For fields that needs real id, please ensure that the id is real",
    "Return ONLY valid JSON object. No markdown. No explanations.",
  );

  return lines.join("\n");
}
