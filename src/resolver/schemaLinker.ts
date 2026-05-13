import { Endpoint } from "../types/scanner.types.js";
import { SchemaDefinition } from "../types/schema.types.js";
import {
  EndpointSchemaLink,
  EndpointSchemaLinkReason,
} from "../types/apiGraph.types.js";

type ScoredSchema = {
  schema: SchemaDefinition;
  score: number;
  reason: EndpointSchemaLinkReason;
};

export function linkEndpointToSchema(
  endpoint: Endpoint,
  schemas: SchemaDefinition[],
): EndpointSchemaLink | undefined {
  const endpointId = createEndpointId(endpoint);
  const scored = schemas
    .map((schema) => scoreSchema(endpoint, schema))
    .filter((candidate): candidate is ScoredSchema => candidate !== null)
    .sort((a, b) => b.score - a.score);

  const best = scored[0];

  if (!best || best.score < 50) {
    return undefined;
  }

  return {
    endpointId,
    schemaName: best.schema.name,
    confidence: best.score,
    reason: best.reason,
  };
}

export function createEndpointId(endpoint: Endpoint): string {
  return `${endpoint.method} ${endpoint.path}`;
}

function scoreSchema(
  endpoint: Endpoint,
  schema: SchemaDefinition,
): ScoredSchema | null {
  const schemaKey = normalizeName(schema.name);
  const explicitSchemas = endpoint.validationSchemas || [];

  if (explicitSchemas.some((name) => normalizeName(name) === schemaKey)) {
    return {
      schema,
      score: 100,
      reason: "explicit-validation-middleware",
    };
  }

  return null;
}

function normalizeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
