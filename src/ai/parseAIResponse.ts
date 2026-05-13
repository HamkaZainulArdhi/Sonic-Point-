export function parseAIResponse(text: string): Record<string, any> | null {
  try {
    // Remove markdown code blocks if present
    let cleaned = text.trim();

    if (cleaned.startsWith("```")) {
      cleaned = cleaned
        .replace(/^```(?:json)?\n?/i, "")
        .replace(/\n?```$/i, "")
        .trim();
    }

    // Parse JSON
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("Failed to parse AI response:", error);
    return null;
  }
}

export function validatePayloadAgainstSchema(
  payload: Record<string, any>,
  schemaProperties: any[],
): boolean {
  // Check that all required fields are present
  for (const prop of schemaProperties) {
    if (prop.required && !(prop.name in payload)) {
      return false;
    }
  }

  return true;
}

export function coercePayloadToSchema(
  payload: Record<string, any>,
  schemaProperties: any[],
): Record<string, any> {
  const coerced: Record<string, any> = {};

  // Only include fields that exist in schema
  for (const prop of schemaProperties) {
    if (prop.name in payload) {
      coerced[prop.name] = payload[prop.name];
    }
  }

  return coerced;
}
