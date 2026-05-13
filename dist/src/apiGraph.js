import { scanEndpoints } from "./scanner.js";
import { scanSchemas } from "./schemaExtractor.js";
import { linkEndpointToSchema, createEndpointId } from "./resolver/schemaLinker.js";
export async function buildApiGraph(rootDir) {
    const [endpoints, schemaResults] = await Promise.all([
        scanEndpoints(rootDir),
        scanSchemas(rootDir),
    ]);
    const schemas = schemaResults.flatMap((result) => result.schemas);
    const schemaByName = new Map(schemas.map((schema) => [schema.name, schema]));
    const links = endpoints
        .map((endpoint) => linkEndpointToSchema(endpoint, schemas))
        .filter((link) => link !== undefined);
    const linkByEndpointId = new Map(links.map((link) => [link.endpointId, link]));
    const nodes = endpoints.map((endpoint) => {
        const id = createEndpointId(endpoint);
        const link = linkByEndpointId.get(id);
        const schema = link ? schemaByName.get(link.schemaName) : undefined;
        const schemaStatus = schema
            ? "detected"
            : getSchemaStatusForUnlinkedEndpoint(endpoint.method);
        return {
            id,
            endpoint,
            schemaStatus,
            schema,
            requiredFields: schema
                ? schema.properties.filter((property) => property.required)
                : [],
            link,
        };
    });
    return {
        endpoints: nodes,
        schemas,
        links,
    };
}
function getSchemaStatusForUnlinkedEndpoint(method) {
    if (method === "GET" || method === "DELETE") {
        return "none";
    }
    if (method === "POST" || method === "PUT" || method === "PATCH") {
        return "unknown";
    }
    return "none";
}
