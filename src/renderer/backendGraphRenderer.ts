import chalk from "chalk";

import { BackendKnowledgeGraph } from "../types/backendGraph.types.js";

export function renderBackendGraphSummary(graph: BackendKnowledgeGraph): void {
  console.log(chalk.green("\nBackend Knowledge Graph\n"));
  console.log(`Endpoints: ${graph.endpoints.length}`);
  console.log(`Nodes:     ${graph.nodes.length}`);
  console.log(`Edges:     ${graph.edges.length}`);
  console.log(`Unresolved: ${graph.unresolved}\n`);

  for (const endpoint of graph.endpoints) {
    const title = `${endpoint.method.padEnd(6)} ${endpoint.endpoint}`;
    console.log(chalk.green(title));
    console.log(`  Schema:     ${endpoint.schema || "none"}`);
    console.log(`  Controller: ${endpoint.controller || "unresolved"}`);
    console.log(`  Service:    ${endpoint.service.length > 0 ? endpoint.service.join(", ") : "unresolved"}`);
    console.log(`  Model:      ${endpoint.model.length > 0 ? endpoint.model.join(", ") : "unresolved"}`);
    console.log(`  Auth:       ${endpoint.authRequired ? "required" : "not detected"}`);
    if (endpoint.unresolved.length > 0) {
      console.log(`  Unresolved: ${endpoint.unresolved.join(", ")}`);
    }
    console.log("");
  }
}
