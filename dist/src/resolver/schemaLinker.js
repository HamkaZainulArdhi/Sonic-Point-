export function linkEndpointToSchema(endpoint, schemas) {
    const endpointId = createEndpointId(endpoint);
    const scored = schemas
        .map((schema) => scoreSchema(endpoint, schema))
        .filter((candidate) => candidate !== null)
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
export function createEndpointId(endpoint) {
    return `${endpoint.method} ${endpoint.path}`;
}
function scoreSchema(endpoint, schema) {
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
function normalizeName(value) {
    return value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
