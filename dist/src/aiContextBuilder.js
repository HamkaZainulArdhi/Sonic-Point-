import path from "path";
import { buildLlmContextPackage } from "./context/llmContextPackage.js";
import { findAllCodeFiles } from "./discovery/fileScanner.js";
import { scanEndpoints } from "./scanner.js";
import { scanSchemas } from "./schemaExtractor.js";
import { BackendKnowledgeGraphBuilder, createEndpointNodeLabel, createSchemaContext, } from "./graph/backendKnowledgeGraph.js";
import { analyzeSourceFile, } from "./parser/sourceAnalyzer.js";
import { linkEndpointToSchema } from "./resolver/schemaLinker.js";
import { resolveImportPath } from "./resolver/resolveImportPath.js";
export async function buildAiContext(rootDir, options = {}) {
    const [endpoints, schemaResults] = await Promise.all([
        scanEndpoints(rootDir),
        scanSchemas(rootDir),
    ]);
    const schemas = schemaResults.flatMap((result) => result.schemas);
    const sourceByFile = analyzeProjectSources(rootDir);
    const definitionByKey = indexDefinitions(sourceByFile);
    const schemasByName = new Map(schemas.map((schema) => [schema.name, schema]));
    const graph = new BackendKnowledgeGraphBuilder();
    const context = {
        rootDir,
        sourceByFile,
        definitionByKey,
        schemasByName,
        graph,
    };
    const endpointContexts = endpoints.map((endpoint) => buildEndpointContext(endpoint, schemas, context));
    addEntityRelations(context);
    const builtGraph = graph.build(endpointContexts);
    if (!options.includeSnippets) {
        return builtGraph;
    }
    const llmContextPackage = buildLlmContextPackage(rootDir, builtGraph, options);
    const snippetIdsBySourceSymbol = new Map();
    for (const evidence of llmContextPackage.semanticEvidence) {
        const symbol = evidence.evidence.sourceSymbol;
        if (!symbol || evidence.snippetIds.length === 0) {
            continue;
        }
        snippetIdsBySourceSymbol.set(symbol, [
            ...(snippetIdsBySourceSymbol.get(symbol) || []),
            ...evidence.snippetIds,
        ]);
    }
    return {
        ...llmContextPackage.graph,
        endpointContexts: llmContextPackage.graph.endpointContexts.map((context) => ({
            ...context,
            snippetIds: collectEndpointSnippetIds(context, snippetIdsBySourceSymbol),
        })),
        semanticEvidence: llmContextPackage.semanticEvidence,
        snippets: llmContextPackage.snippets,
        llmContextPackage,
    };
}
function collectEndpointSnippetIds(context, snippetIdsBySourceSymbol) {
    const ids = new Set();
    const symbols = [
        context.controller,
        ...context.service,
        ...context.model,
        ...context.middlewares,
        context.schema?.name,
    ].filter((value) => Boolean(value));
    for (const symbol of symbols) {
        for (const id of snippetIdsBySourceSymbol.get(symbol) || []) {
            ids.add(id);
        }
    }
    for (const evidence of context.evidence) {
        if (!evidence.sourceSymbol) {
            continue;
        }
        for (const id of snippetIdsBySourceSymbol.get(evidence.sourceSymbol) || []) {
            ids.add(id);
        }
    }
    return [...ids];
}
function buildEndpointContext(endpoint, schemas, context) {
    const endpointLabel = createEndpointNodeLabel(endpoint);
    const endpointNode = context.graph.addNode("endpoint", endpointLabel, { endpoint }, endpoint.sourceLocation);
    const evidence = [];
    const unresolved = [];
    const services = [];
    const models = new Set();
    const schemaLink = linkEndpointToSchema(endpoint, schemas);
    const schema = schemaLink
        ? context.schemasByName.get(schemaLink.schemaName)
        : undefined;
    for (const middleware of endpoint.middlewares) {
        const middlewareNode = context.graph.addNode("middleware", middleware);
        context.graph.addEdge("calls", endpointNode.id, middlewareNode.id, 75, {
            reason: "route-handler-reference",
            source: endpoint.sourceLocation,
            sourceSymbol: middleware,
        });
    }
    if (schemaLink && schema) {
        const schemaNode = context.graph.addNode("schema", schema.name, { schema }, {
            file: schema.filePath,
        });
        const linkEvidence = {
            reason: schemaLink.reason,
            source: endpoint.sourceLocation,
            sourceSymbol: schema.name,
        };
        evidence.push(linkEvidence);
        context.graph.addEdge("validates_with", endpointNode.id, schemaNode.id, schemaLink.confidence, linkEvidence);
    }
    const controller = resolveController(endpoint, context);
    if (controller) {
        const controllerNode = context.graph.addNode("controller", controller.label, undefined, controller.definition?.source || endpoint.handler?.sourceLocation);
        evidence.push(controller.evidence);
        context.graph.addEdge("handled_by", endpointNode.id, controllerNode.id, controller.definition ? 95 : 65, controller.evidence);
        if (controller.definition) {
            traceDefinitionFlow(controller.definition, controllerNode.id, context, services, models, new Set([`${controller.definition.file}:${controller.definition.name}`]));
        }
        else {
            addUnresolved(context, endpointNode.id, "service", "controller body not resolved", controller.evidence);
            unresolved.push("service");
        }
    }
    else {
        const unresolvedEvidence = {
            reason: "unresolved-static-analysis",
            source: endpoint.handler?.sourceLocation || endpoint.sourceLocation,
            sourceSymbol: endpoint.handler?.expression,
            detail: "No statically named route handler was found.",
        };
        addUnresolved(context, endpointNode.id, "controller", "route handler not resolved", unresolvedEvidence);
        evidence.push(unresolvedEvidence);
        unresolved.push("controller");
    }
    const authRequired = inferAuthRequired(endpoint);
    if (authRequired) {
        const authNode = context.graph.addNode("middleware", "auth");
        context.graph.addEdge("requires_auth", endpointNode.id, authNode.id, 70, {
            reason: "auth-middleware-name",
            source: endpoint.sourceLocation,
            sourceSymbol: endpoint.middlewares.find(isAuthMiddleware),
        });
    }
    if (services.length === 0) {
        unresolved.push("service");
    }
    if (models.size === 0) {
        unresolved.push("model");
    }
    return {
        endpoint: endpoint.path,
        method: endpoint.method,
        schema: createSchemaContext(schema),
        controller: controller?.label,
        service: [...new Set(services)],
        model: [...models],
        middlewares: endpoint.middlewares,
        authRequired,
        unresolved: [...new Set(unresolved)],
        evidence,
    };
}
function traceDefinitionFlow(definition, fromNodeId, context, services, models, visited) {
    for (const call of definition.calls) {
        if (call.kind === "service") {
            const serviceLabel = call.expression;
            const serviceDefinition = resolveDefinitionForCall(definition.file, call, context);
            const serviceNode = context.graph.addNode("service", serviceLabel, undefined, serviceDefinition?.source || call.source);
            services.push(serviceLabel);
            context.graph.addEdge("calls", fromNodeId, serviceNode.id, serviceDefinition ? 90 : 65, {
                reason: fromNodeId.startsWith("controller:")
                    ? "controller-service-call"
                    : "service-service-call",
                source: call.source,
                sourceSymbol: call.expression,
            }, call.order);
            if (serviceDefinition) {
                const visitKey = `${serviceDefinition.file}:${serviceDefinition.name}`;
                if (!visited.has(visitKey)) {
                    visited.add(visitKey);
                    traceDefinitionFlow(serviceDefinition, serviceNode.id, context, services, models, visited);
                }
            }
            else {
                addUnresolved(context, serviceNode.id, "service", "service implementation not resolved", {
                    reason: "unresolved-static-analysis",
                    source: call.source,
                    sourceSymbol: call.expression,
                });
            }
            continue;
        }
        if (call.kind === "model" || call.kind === "prisma") {
            addModelAccess(call, fromNodeId, context, models);
        }
    }
}
function addModelAccess(call, fromNodeId, context, models) {
    const modelName = call.kind === "prisma"
        ? normalizePrismaEntity(call.calleeObject)
        : call.calleeObject;
    if (!modelName) {
        return;
    }
    const modelNode = context.graph.addNode("model", modelName, undefined, call.source);
    const edgeType = modelIntentToEdgeType(call.intent);
    const evidence = {
        reason: call.kind === "prisma" ? "prisma-model-call" : "model-method-call",
        source: call.source,
        sourceSymbol: call.expression,
    };
    models.add(modelName);
    context.graph.addEdge("uses_model", fromNodeId, modelNode.id, 85, evidence, call.order);
    if (edgeType) {
        context.graph.addEdge(edgeType, fromNodeId, modelNode.id, 85, evidence, call.order);
    }
}
function resolveController(endpoint, context) {
    const expression = endpoint.handler?.expression || endpoint.controller;
    if (!expression) {
        return null;
    }
    const routeFile = endpoint.sourceFile;
    const definition = resolveDefinitionByExpression(routeFile, expression, context);
    return {
        label: expression,
        definition,
        evidence: {
            reason: definition ? "route-handler-reference" : "unresolved-static-analysis",
            source: endpoint.handler?.sourceLocation || endpoint.sourceLocation,
            sourceSymbol: expression,
        },
    };
}
function resolveDefinitionForCall(currentFile, call, context) {
    return resolveDefinitionByExpression(currentFile, call.expression, context);
}
function resolveDefinitionByExpression(currentFile, expression, context) {
    const directKey = definitionKey(currentFile, expression);
    const direct = context.definitionByKey.get(directKey);
    if (direct) {
        return direct;
    }
    const [localName, memberName] = splitExpression(expression);
    const sourceAnalysis = context.sourceByFile.get(currentFile);
    const importPath = sourceAnalysis?.imports[localName];
    if (!importPath) {
        return undefined;
    }
    const resolvedFile = resolveImportPath(currentFile, importPath);
    if (!resolvedFile) {
        return undefined;
    }
    return (context.definitionByKey.get(definitionKey(resolvedFile, expression)) ||
        context.definitionByKey.get(definitionKey(resolvedFile, memberName || localName)));
}
function analyzeProjectSources(rootDir) {
    const sourceByFile = new Map();
    for (const file of findAllCodeFiles(rootDir)) {
        sourceByFile.set(file, analyzeSourceFile(file));
    }
    return sourceByFile;
}
function indexDefinitions(sourceByFile) {
    const definitions = new Map();
    for (const [file, analysis] of sourceByFile) {
        for (const definition of analysis.definitions) {
            definitions.set(definitionKey(file, definition.name), definition);
        }
    }
    return definitions;
}
function addEntityRelations(context) {
    for (const analysis of context.sourceByFile.values()) {
        for (const relation of analysis.relations) {
            const fromNode = context.graph.addNode("entity", relation.from, undefined, relation.source);
            const toNode = context.graph.addNode("entity", relation.to, undefined, relation.source);
            context.graph.addEdge("relates_to", fromNode.id, toNode.id, 70, {
                reason: "model-relation-field",
                source: relation.source,
                sourceSymbol: `${relation.from}->${relation.to}`,
            });
        }
    }
}
function addUnresolved(context, from, expectedType, reason, evidence) {
    context.graph.addUnresolved({
        from,
        expectedType,
        reason,
        evidence,
    });
}
function inferAuthRequired(endpoint) {
    return endpoint.middlewares.some(isAuthMiddleware);
}
function isAuthMiddleware(name) {
    return /(auth|jwt|passport|isAuthenticated|requireUser|requireLogin|verifyToken)/i.test(name);
}
function normalizePrismaEntity(calleeObject) {
    const parts = calleeObject?.split(".");
    const entity = parts?.[1];
    if (!entity) {
        return undefined;
    }
    return entity.charAt(0).toUpperCase() + entity.slice(1);
}
function modelIntentToEdgeType(intent) {
    if (intent === "read") {
        return "reads_entity";
    }
    if (intent === "write") {
        return "writes_entity";
    }
    return undefined;
}
function definitionKey(file, name) {
    return `${path.resolve(file)}:${name}`;
}
function splitExpression(expression) {
    const parts = expression.split(".");
    return [parts[0], parts.length > 1 ? parts.slice(1).join(".") : undefined];
}
