#!/usr/bin/env node
import { Command } from "commander";
import { scanEndpoints } from "./scanner.js";
import { scanSchemas } from "./schemaExtractor.js";
import { buildApiGraph } from "./apiGraph.js";
import { buildBackendKnowledgeGraph } from "./backendGraph.js";
import { collectProjectSnippets } from "./snippetCollector.js";
import { initializeConfig } from "./init.js";
import { selectSendEndpoints } from "./sendSelection.js";
import { publishStoredReport, runTests } from "./tester.js";
import { renderCLI } from "./renderer/cliRenderer.js";
import { renderApiGraph } from "./renderer/apiGraphRenderer.js";
import { renderBackendGraphSummary } from "./renderer/backendGraphRenderer.js";
import { renderSchemas } from "./renderer/schemaRenderer.js";
const program = new Command();
program
    .name("sonic-point")
    .description("AI Powered API Intelligence CLI")
    .version("1.0.0");
/* =========================================
   SCAN
========================================= */
program
    .command("scan")
    .description("Scan all endpoints")
    .option("--schema", "Connect endpoints with validation schemas")
    .option("--context", "Build backend knowledge graph")
    .option("--snippets", "Output source snippets as JSON")
    .action(async (options) => {
    if (options.context) {
        const graph = await buildBackendKnowledgeGraph(process.cwd());
        renderBackendGraphSummary(graph);
        return;
    }
    if (options.snippets) {
        const snippets = await collectProjectSnippets(process.cwd());
        console.log(JSON.stringify(snippets, null, 2));
        return;
    }
    if (options.schema) {
        const graph = await buildApiGraph(process.cwd());
        renderApiGraph(graph);
        return;
    }
    const endpoints = await scanEndpoints(process.cwd());
    renderCLI(endpoints);
});
/* =========================================
   SCHEMA
========================================= */
program
    .command("schema")
    .description("Extract validation schemas")
    .action(async () => {
    const results = await scanSchemas(process.cwd());
    renderSchemas(results);
});
/* =========================================
   INIT
========================================= */
program
    .command("init")
    .description("Initialize backend target execution and provider configuration")
    .action(async () => {
    await initializeConfig(process.cwd());
});
/* =========================================
   SEND
========================================= */
program
    .command("send")
    .description("Send HTTP requests to endpoints")
    .argument("[endpoint]", "Target endpoint path")
    .option("--all", "Send all endpoints")
    .option("--method <method>", "Send only selected method for one explicit endpoint")
    .option("--sync", "Sync collected results to Supabase after local execution")
    .action(async (endpointTarget, options) => {
    const endpoints = await scanEndpoints(process.cwd());
    const selection = selectSendEndpoints(endpoints, {
        all: options.all,
        method: options.method,
        endpointTarget,
    });
    if (!selection.ok) {
        console.error(selection.error);
        if (selection.example) {
            console.error("Example:");
            console.error(selection.example);
        }
        process.exitCode = 1;
        return;
    }
    await runTests(selection.endpoints, {
        rootDir: process.cwd(),
        allEndpoints: endpoints,
        sync: options.sync,
        preferAiPayload: true,
    });
});
/* =========================================
   REPORT
========================================= */
program
    .command("report")
    .description("Publish cached local test results and print the session report link")
    .argument("[method]", "Optional HTTP method filter, e.g. GET or POST")
    .argument("[endpoint]", "Optional cached endpoint path filter")
    .action(async (method, endpointTarget) => {
    const published = await publishStoredReport({
        rootDir: process.cwd(),
        method,
        endpointTarget,
    });
    if (!published) {
        process.exitCode = 1;
    }
});
program.parse();
