export class BackendKnowledgeGraphBuilder {
    nodes = new Map();
    edges = new Map();
    unresolved = [];
    addNode(type, label, data, source) {
        const id = createNodeId(type, label);
        const existing = this.nodes.get(id);
        if (existing) {
            return existing;
        }
        const node = {
            id,
            type,
            label,
            data,
            source,
        };
        this.nodes.set(id, node);
        return node;
    }
    addEdge(type, from, to, confidence, evidence, order) {
        const id = createEdgeId(type, from, to, order);
        const existing = this.edges.get(id);
        if (existing) {
            return existing;
        }
        const edge = {
            id,
            type,
            from,
            to,
            confidence,
            evidence,
            order,
        };
        this.edges.set(id, edge);
        return edge;
    }
    addUnresolved(link) {
        this.unresolved.push(link);
    }
    build(endpointContexts) {
        return {
            nodes: [...this.nodes.values()],
            edges: [...this.edges.values()],
            unresolved: this.unresolved,
            endpointContexts,
        };
    }
}
export function createNodeId(type, label) {
    return `${type}:${normalizeIdPart(label)}`;
}
export function createEndpointNodeLabel(endpoint) {
    return `${endpoint.method} ${endpoint.path}`;
}
export function createSchemaContext(schema) {
    if (!schema) {
        return undefined;
    }
    const types = {};
    for (const property of schema.properties) {
        types[property.name] = formatSchemaType(property);
    }
    return {
        name: schema.name,
        required: schema.properties
            .filter((property) => property.required)
            .map((property) => property.name),
        types,
    };
}
function createEdgeId(type, from, to, order) {
    return `${type}:${from}->${to}:${order ?? "none"}`;
}
function normalizeIdPart(value) {
    return value.replace(/\s+/g, " ").trim().toLowerCase();
}
function formatSchemaType(property) {
    const details = [
        property.type,
        ...(property.formats || []),
        ...(property.constraints || []),
        property.enumValues ? `enum:${property.enumValues.join("|")}` : undefined,
    ].filter((value) => Boolean(value));
    return details.join(" ");
}
