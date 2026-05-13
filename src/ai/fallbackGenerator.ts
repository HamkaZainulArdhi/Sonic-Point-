import { SchemaDefinition, SchemaProperty } from "../types/schema.types.js";

export function generateFallbackPayload(
  schema: SchemaDefinition,
): Record<string, any> {
  const payload: Record<string, any> = {};

  for (const prop of schema.properties) {
    // Only generate for required fields
    if (!prop.required) {
      continue;
    }

    payload[prop.name] = generateDefaultValue(prop);
  }

  return payload;
}

function generateDefaultValue(prop: SchemaProperty): any {
  // Use enum values
  if (prop.enumValues && prop.enumValues.length > 0) {
    return prop.enumValues[0];
  }

  // Use default if available
  if (prop.default !== undefined) {
    return prop.default;
  }

  // Generate based on type
  switch (prop.type.toLowerCase()) {
    case "string":
      return generateSampleString(prop);
    case "number":
    case "integer":
      return generateSampleNumber(prop);
    case "boolean":
      return true;
    case "array":
      return [];
    case "object":
      return {};
    default:
      return null;
  }
}

function generateSampleString(prop: SchemaProperty): string {
  const name = prop.name.toLowerCase();

  if (name.includes("email")) {
    return "user@example.com";
  }

  if (name.includes("uuid") || name.includes("id")) {
    return "550e8400-e29b-41d4-a716-446655440000";
  }

  if (name.includes("url")) {
    return "https://example.com";
  }

  if (name.includes("date")) {
    return new Date().toISOString();
  }

  if (name.includes("phone")) {
    return "+62812345678";
  }

  // Generic sample
  return `Sample ${prop.name}`;
}

function generateSampleNumber(prop: SchemaProperty): number {
  const constraints = prop.constraints || [];

  // Check for positive constraint
  if (constraints.includes("positive")) {
    return 100;
  }

  // Check for negative constraint
  if (constraints.includes("negative")) {
    return -100;
  }

  return 0;
}
