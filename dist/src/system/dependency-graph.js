/**
 * DEPENDENCY GRAPH
 * Tracks relationships: endpoint ↔ validation ↔ controller ↔ model
 * Foundation for semantic extraction and request shape inference
 */
class DependencyGraphBuilder {
    graph = {
        nodes: new Map(),
        edges: [],
    };
    /**
     * Add a node to graph
     */
    addNode(id, type, name, metadata) {
        if (!this.graph.nodes.has(id)) {
            this.graph.nodes.set(id, {
                type,
                id,
                name,
                metadata,
            });
        }
    }
    /**
     * Add relationship between nodes
     * Strength: 0-100, how relevant is this relationship
     */
    addEdge(fromId, toId, type, strength = 100) {
        // Ensure both nodes exist
        if (!this.graph.nodes.has(fromId) || !this.graph.nodes.has(toId)) {
            return;
        }
        // Avoid duplicate edges
        const existingEdge = this.graph.edges.find((edge) => edge.from === fromId && edge.to === toId && edge.type === type);
        if (!existingEdge) {
            this.graph.edges.push({
                from: fromId,
                to: toId,
                type,
                strength,
            });
        }
    }
    /**
     * Get node by ID
     */
    getNode(id) {
        return this.graph.nodes.get(id);
    }
    /**
     * Find all nodes of specific type
     */
    findNodesByType(type) {
        return Array.from(this.graph.nodes.values()).filter((node) => node.type === type);
    }
    /**
     * Trace dependencies for an endpoint
     * Returns: endpoint → validation(s) → controller(s) → model(s)
     */
    traceDependencies(endpointId) {
        const endpoint = this.getNode(endpointId);
        if (!endpoint) {
            return {
                endpoint: undefined,
                validations: [],
                controllers: [],
                models: [],
            };
        }
        const validations = new Set();
        const controllers = new Set();
        const models = new Set();
        // Find direct edges from endpoint
        this.graph.edges
            .filter((edge) => edge.from === endpointId)
            .forEach((edge) => {
            const targetNode = this.getNode(edge.to);
            if (!targetNode)
                return;
            if (targetNode.type === "validation") {
                validations.add(edge.to);
            }
            else if (targetNode.type === "controller") {
                controllers.add(edge.to);
            }
        });
        // Trace through controllers to models
        controllers.forEach((controllerId) => {
            this.graph.edges
                .filter((edge) => edge.from === controllerId)
                .forEach((edge) => {
                const targetNode = this.getNode(edge.to);
                if (targetNode?.type === "model") {
                    models.add(edge.to);
                }
            });
        });
        return {
            endpoint,
            validations: Array.from(validations).map((id) => this.getNode(id)),
            controllers: Array.from(controllers).map((id) => this.getNode(id)),
            models: Array.from(models).map((id) => this.getNode(id)),
        };
    }
    /**
     * Find weakly connected endpoints (orphaned routes)
     */
    findOrphanedEndpoints() {
        const endpoints = this.findNodesByType("endpoint");
        const connectedEndpointIds = new Set();
        // Collect all endpoints that have at least one connection
        this.graph.edges.forEach((edge) => {
            const fromNode = this.getNode(edge.from);
            const toNode = this.getNode(edge.to);
            if (fromNode?.type === "file" && toNode?.type === "endpoint") {
                connectedEndpointIds.add(edge.to);
            }
            else if (fromNode?.type === "endpoint") {
                connectedEndpointIds.add(edge.from);
            }
        });
        return endpoints.filter((ep) => !connectedEndpointIds.has(ep.id));
    }
    /**
     * Get full graph
     */
    getGraph() {
        return this.graph;
    }
    /**
     * Export graph as JSON
     */
    export() {
        return {
            nodes: Array.from(this.graph.nodes.values()),
            edges: this.graph.edges,
        };
    }
    /**
     * Clear graph (for reprocessing)
     */
    clear() {
        this.graph.nodes.clear();
        this.graph.edges = [];
    }
}
export default DependencyGraphBuilder;
