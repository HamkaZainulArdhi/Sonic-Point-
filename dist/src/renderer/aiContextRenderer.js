import chalk from "chalk";
export function renderAiContextJson(graph) {
    console.log(JSON.stringify(graph, null, 2));
}
export function renderAiContextSummary(graph) {
    console.log(chalk.green(`\nBackend Knowledge Graph\n`));
    console.log(`Endpoints: ${graph.endpointContexts.length}`);
    console.log(`Nodes:     ${graph.nodes.length}`);
    console.log(`Edges:     ${graph.edges.length}`);
    if (graph.unresolved.length > 0) {
        console.log(chalk.yellow(`Unresolved: ${graph.unresolved.length}`));
    }
    console.log("");
    for (const context of graph.endpointContexts) {
        console.log(chalk.green(`${context.method.padEnd(6)} ${context.endpoint}`));
        console.log(`  Schema:     ${context.schema?.name || "none"}`);
        console.log(`  Controller: ${context.controller || "unresolved"}`);
        console.log(`  Service:    ${context.service.join(", ") || "unresolved"}`);
        console.log(`  Model:      ${context.model.join(", ") || "unresolved"}`);
        console.log(`  Auth:       ${context.authRequired ? "required" : "not detected"}`);
        console.log("");
    }
}
