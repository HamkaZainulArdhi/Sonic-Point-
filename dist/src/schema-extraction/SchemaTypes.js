// Type guard functions
export function isSchemaFieldMetadata(obj) {
    return (obj &&
        typeof obj === "object" &&
        typeof obj.name === "string" &&
        typeof obj.type === "string" &&
        typeof obj.required === "boolean");
}
export function isSchemaDefinition(obj) {
    return (obj &&
        typeof obj === "object" &&
        typeof obj.name === "string" &&
        Array.isArray(obj.fields));
}
