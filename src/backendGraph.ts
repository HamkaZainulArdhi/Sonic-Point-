import path from "path";

import { findAllCodeFiles } from "./discovery/fileScanner.js";
import { scanEndpoints } from "./scanner.js";
import { scanSchemas } from "./schemaExtractor.js";
import {
  analyzeSourceFile,
  SourceDefinition,
  SourceFileAnalysis,
} from "./analysis/sourceAnalyzer.js";
import {
  resolveAnalysisFromImport,
  resolveDefinitionByExpression,
} from "./resolver/resolutionHelpers.js";
import { Endpoint } from "./types/scanner.types.js";
import { SchemaDefinition } from "./types/schema.types.js";
import {
  BackendKnowledgeGraph,
  EndpointContext,
  GraphEdge,
  GraphEvidence,
  GraphNode,
} from "./types/backendGraph.types.js";
import { ImportReference } from "./types/import.types.js";

export async function buildBackendKnowledgeGraph(
  rootDir: string,
): Promise<BackendKnowledgeGraph> {
  const [endpoints, schemaResults] = await Promise.all([
    scanEndpoints(rootDir),
    scanSchemas(rootDir),
  ]);

  const schemas = schemaResults.flatMap((result) => result.schemas);
  const analyses = analyzeProject(rootDir);
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const endpointContexts: EndpointContext[] = [];
  const unresolved = new Set<string>();
  const nodeKeys = new Set<string>();
  const edgeKeys = new Set<string>();

  for (const endpoint of endpoints) {
    const endpointId = addNode(nodes, nodeKeys, "endpoint", `${endpoint.method} ${endpoint.path}`);
    const endpointContext: EndpointContext = {
      endpoint: endpoint.path,
      method: endpoint.method,
      controllerEvidence: [],
      service: [],
      serviceEvidence: [],
      model: [],
      modelEvidence: [],
      middlewares: endpoint.middlewares,
      authRequired: false,
      unresolved: [],
    };

    const schema = linkSchema(endpoint, schemas);
    if (schema) {
      const schemaId = addNode(nodes, nodeKeys, "schema", schema.name);
      addEdge(edges, edgeKeys, endpointId, schemaId, "validates_with", {
        reason: "explicit-validation-middleware",
        sourceLocation: endpoint.sourceLocation,
        sourceSymbol: schema.name,
        confidence: 100,
      });
      endpointContext.schema = schema.name;
    } else if (endpoint.method !== "GET" && endpoint.method !== "DELETE") {
      endpointContext.unresolved.push("schema");
      unresolved.add(`${endpoint.method} ${endpoint.path}:schema`);
    }

    if (isAuthEndpoint(endpoint.middlewares)) {
      const authId = addNode(nodes, nodeKeys, "middleware", "auth");
      addEdge(edges, edgeKeys, endpointId, authId, "requires_auth", {
        reason: "explicit-validation-middleware",
        sourceLocation: endpoint.sourceLocation,
        sourceSymbol: "auth",
        confidence: 80,
      });
      endpointContext.authRequired = true;
    }

    const routeAnalysis = analyses.get(path.resolve(endpoint.sourceFile));
    const controllerResolution = resolveController(endpoint, routeAnalysis, analyses);

    if (controllerResolution.definition && controllerResolution.analysis) {
      const controllerId = addNode(
        nodes,
        nodeKeys,
        "controller",
        controllerResolution.label,
      );

      addEdge(edges, edgeKeys, endpointId, controllerId, "handled_by", controllerResolution.evidence);
      endpointContext.controller = controllerResolution.label;
      endpointContext.controllerEvidence.push(controllerResolution.evidence);

      const visitedServices = new Set<string>();
      const serviceLabels = new Set<string>();
      const modelLabels = new Set<string>();
      const touchedModels = new Set<string>();

      traceServiceFlow({
        analysis: controllerResolution.analysis,
        definition: controllerResolution.definition,
        currentNodeId: controllerId,
        nodes,
        nodeKeys,
        edges,
        edgeKeys,
        analyses,
        rootDir,
        visitedServices,
        serviceLabels,
        modelLabels,
        touchedModels,
        endpointContext,
      });

      endpointContext.service = [...serviceLabels];
      endpointContext.model = [...modelLabels];

      if (endpointContext.service.length === 0) {
        endpointContext.unresolved.push("service");
        unresolved.add(`${endpoint.method} ${endpoint.path}:service`);
      }

      if (endpointContext.model.length === 0) {
        endpointContext.unresolved.push("model");
        unresolved.add(`${endpoint.method} ${endpoint.path}:model`);
      }
    } else {
      endpointContext.unresolved.push("controller");
      unresolved.add(`${endpoint.method} ${endpoint.path}:controller`);

      if (endpoint.method !== "GET" && endpoint.method !== "DELETE") {
        endpointContext.unresolved.push("service", "model");
      }
    }

    endpointContexts.push(endpointContext);
  }

  return {
    endpoints: endpointContexts,
    nodes,
    edges,
    unresolved: unresolved.size,
  };
}

function analyzeProject(rootDir: string) {
  const analyses = new Map<string, ReturnType<typeof analyzeSourceFile>>();

  for (const file of findAllCodeFiles(rootDir)) {
    analyses.set(path.resolve(file), analyzeSourceFile(file));
  }

  return analyses;
}

function resolveController(
  endpoint: Endpoint,
  routeAnalysis: ReturnType<typeof analyzeSourceFile> | undefined,
  analyses: Map<string, ReturnType<typeof analyzeSourceFile>>,
): {
  label: string;
  analysis?: SourceFileAnalysis;
  definition?: SourceDefinition;
  evidence: GraphEvidence;
} {
  const controller = endpoint.controller || "unresolved";
  const routeEvidence: GraphEvidence = {
    reason: "route-handler-reference",
    sourceLocation: endpoint.sourceLocation,
    sourceSymbol: controller,
    confidence: endpoint.controller ? 92 : 10,
  };

  if (!endpoint.controller) {
    return { label: controller, evidence: routeEvidence };
  }

  const routeImportRef = routeAnalysis?.importRefs[controller.split(".")[0]];
  const directResolution = resolveFromCurrentScope(
    endpoint.sourceFile,
    routeAnalysis,
    endpoint.controller,
    routeImportRef,
    analyses,
  );

  if (directResolution?.definition && directResolution.analysis) {
    return {
      label: endpoint.controller,
      analysis: directResolution.analysis,
      definition: directResolution.definition,
      evidence: routeEvidence,
    };
  }

  const importedBase = routeImportRef?.imported ?? controller;
  if (importedBase !== controller) {
    const importedResolution = resolveBySearch(
      importedBase,
      analyses,
      routeImportRef,
    );

    if (importedResolution?.definition && importedResolution.analysis) {
      return {
        label: importedBase,
        analysis: importedResolution.analysis,
        definition: importedResolution.definition,
        evidence: routeEvidence,
      };
    }
  }

  const searchResolution = resolveBySearch(endpoint.controller, analyses, routeImportRef);
  if (searchResolution?.definition && searchResolution.analysis) {
    return {
      label: searchResolution.definition.name,
      analysis: searchResolution.analysis,
      definition: searchResolution.definition,
      evidence: routeEvidence,
    };
  }

  return {
    label: endpoint.controller,
    evidence: {
      ...routeEvidence,
      confidence: 40,
    },
  };
}

function traceServiceFlow(params: {
  analysis: SourceFileAnalysis;
  definition: SourceDefinition;
  currentNodeId: string;
  nodes: GraphNode[];
  nodeKeys: Set<string>;
  edges: GraphEdge[];
  edgeKeys: Set<string>;
  analyses: Map<string, ReturnType<typeof analyzeSourceFile>>;
  rootDir: string;
  visitedServices: Set<string>;
  serviceLabels: Set<string>;
  modelLabels: Set<string>;
  touchedModels: Set<string>;
  endpointContext: EndpointContext;
}): void {
  const serviceKey = `${params.analysis.file}:${params.definition.name}`;
  if (params.visitedServices.has(serviceKey)) {
    return;
  }

  params.visitedServices.add(serviceKey);

  for (const call of params.definition.calls) {
    const callRoot = call.expression.split(".")[0];
    const importRef = params.analysis.importRefs[callRoot];
    const modelResolution = resolveModelAccess(call.expression, importRef);

    if (modelResolution) {
      const modelId = addNode(params.nodes, params.nodeKeys, "model", modelResolution.label);

      for (const existingModel of params.touchedModels) {
        if (existingModel === modelResolution.label) {
          continue;
        }

        const existingModelId = addNode(
          params.nodes,
          params.nodeKeys,
          "model",
          existingModel,
        );

        addEdge(
          params.edges,
          params.edgeKeys,
          existingModelId,
          modelId,
          "related_to",
          {
            reason: "entity-access",
            sourceLocation: call.sourceLocation,
            sourceSymbol: call.expression,
            confidence: 55,
          },
        );
      }

      addEdge(params.edges, params.edgeKeys, params.currentNodeId, modelId, "uses_model", {
        reason: "model-method-call",
        sourceLocation: call.sourceLocation,
        sourceSymbol: call.expression,
        confidence: modelResolution.confidence,
      });

      params.modelLabels.add(modelResolution.label);
      params.touchedModels.add(modelResolution.label);
      params.endpointContext.modelEvidence.push({
        reason: "model-method-call",
        sourceLocation: call.sourceLocation,
        sourceSymbol: call.expression,
        confidence: modelResolution.confidence,
      });
      continue;
    }

    const serviceResolution = resolveFromCurrentScope(
      params.analysis.file,
      params.analysis,
      call.expression,
      importRef,
      params.analyses,
    );

    if (serviceResolution?.definition && serviceResolution.analysis) {
      const serviceId = addNode(
        params.nodes,
        params.nodeKeys,
        "service",
        serviceResolution.label,
      );

      addEdge(
        params.edges,
        params.edgeKeys,
        params.currentNodeId,
        serviceId,
        "calls",
        {
          reason: params.currentNodeId.startsWith("controller:")
            ? "controller-service-call"
            : "service-service-call",
          sourceLocation: call.sourceLocation,
          sourceSymbol: call.expression,
          confidence: 88,
        },
      );

      params.serviceLabels.add(serviceResolution.label);
      params.endpointContext.serviceEvidence.push({
        reason: params.currentNodeId.startsWith("controller:")
          ? "controller-service-call"
          : "service-service-call",
        sourceLocation: call.sourceLocation,
        sourceSymbol: call.expression,
        confidence: 88,
      });

      traceServiceFlow({
        analysis: serviceResolution.analysis,
        definition: serviceResolution.definition,
        currentNodeId: serviceId,
        nodes: params.nodes,
        nodeKeys: params.nodeKeys,
        edges: params.edges,
        edgeKeys: params.edgeKeys,
        analyses: params.analyses,
        rootDir: params.rootDir,
        visitedServices: params.visitedServices,
        serviceLabels: params.serviceLabels,
        modelLabels: params.modelLabels,
        touchedModels: params.touchedModels,
        endpointContext: params.endpointContext,
      });

      continue;
    }
  }
}

function resolveFromCurrentScope(
  currentFile: string,
  currentAnalysis: ReturnType<typeof analyzeSourceFile> | undefined,
  expression: string,
  importRef: ImportReference | undefined,
  analyses: Map<string, ReturnType<typeof analyzeSourceFile>>,
): { analysis: SourceFileAnalysis; definition: SourceDefinition; label: string } | undefined {
  if (currentAnalysis) {
    const localDefinition = resolveDefinitionByExpression(
      currentAnalysis,
      expression,
      importRef,
    );

    if (localDefinition) {
      return {
        analysis: currentAnalysis,
        definition: localDefinition,
        label: localDefinition.name,
      };
    }
  }

  if (!importRef) {
    const searchResolution = resolveBySearch(expression, analyses);
    if (searchResolution) {
      return {
        analysis: searchResolution.analysis,
        definition: searchResolution.definition,
        label: searchResolution.definition.name,
      };
    }

    return undefined;
  }

  const importedResolution = resolveAnalysisFromImport(currentFile, importRef, analyses);
  if (!importedResolution?.analysis) {
    return undefined;
  }

  const importedDefinition = resolveDefinitionByExpression(
    importedResolution.analysis,
    expression,
    importRef,
  );

  if (!importedDefinition) {
    const searchResolution = resolveBySearch(expression, analyses, importRef);
    if (searchResolution) {
      return {
        analysis: searchResolution.analysis,
        definition: searchResolution.definition,
        label: searchResolution.definition.name,
      };
    }

    return undefined;
  }

  return {
    analysis: importedResolution.analysis,
    definition: importedDefinition,
    label: importedDefinition.name,
  };
}

function resolveBySearch(
  expression: string,
  analyses: Map<string, ReturnType<typeof analyzeSourceFile>>,
  importRef?: ImportReference,
): { analysis: SourceFileAnalysis; definition: SourceDefinition } | undefined {
  for (const analysis of analyses.values()) {
    const definition = resolveDefinitionByExpression(analysis, expression, importRef);
    if (definition) {
      return { analysis, definition };
    }
  }

  return undefined;
}

function resolveModelAccess(
  expression: string,
  importRef?: ImportReference,
): { label: string; confidence: number } | undefined {
  const parts = expression.split(".").filter(Boolean);
  if (parts.length === 0) {
    return undefined;
  }

  const root = parts[0];
  const tail = parts[parts.length - 1];
  const access = inferAccessType(tail);

  if (root === "prisma" || root === "db") {
    const entity = parts[1];
    if (!entity) {
      return undefined;
    }

    return {
      label: capitalize(entity.replace(/Model$/i, "")),
      confidence: 86,
    };
  }

  if (/(service|controller|repository|repo|usecase|handler)$/i.test(root)) {
    return undefined;
  }

  if (/Model$/.test(root)) {
    return {
      label: root.replace(/Model$/, ""),
      confidence: 90,
    };
  }

  if (/^[A-Z]/.test(root)) {
    return {
      label: root,
      confidence: 82,
    };
  }

  if (importRef?.imported && /^[A-Z]/.test(importRef.imported)) {
    return {
      label: importRef.imported,
      confidence: 76,
    };
  }

  if (parts.length > 1 && /^[a-z]/.test(parts[1])) {
    return {
      label: capitalize(parts[1].replace(/Model$/i, "")),
      confidence: access === "write" ? 72 : 70,
    };
  }

  return undefined;
}

function inferAccessType(methodName: string): "read" | "write" | "unknown" {
  if (/^(create|insert|update|delete|remove|save|upsert|set|patch)/i.test(methodName)) {
    return "write";
  }

  if (/^(find|get|list|query|fetch|read|count|search)/i.test(methodName)) {
    return "read";
  }

  return "unknown";
}

function linkSchema(
  endpoint: Endpoint,
  schemas: SchemaDefinition[],
): SchemaDefinition | undefined {
  const matches = endpoint.validationSchemas || [];

  for (const name of matches) {
    const schema = schemas.find((item) => item.name === name);
    if (schema) {
      return schema;
    }
  }

  return undefined;
}

function isAuthEndpoint(middlewares: string[]): boolean {
  return middlewares.some((name) => /(auth|jwt|passport|token|login)/i.test(name));
}

function addNode(
  nodes: GraphNode[],
  nodeKeys: Set<string>,
  type: GraphNode["type"],
  label: string,
): string {
  const id = `${type}:${label.toLowerCase()}`;
  const key = `${type}:${label}`;

  if (!nodeKeys.has(key)) {
    nodeKeys.add(key);
    nodes.push({ id, type, label });
  }

  return id;
}

function addEdge(
  edges: GraphEdge[],
  edgeKeys: Set<string>,
  from: string,
  to: string,
  type: GraphEdge["type"],
  evidence?: GraphEvidence,
): void {
  const key = `${type}:${from}->${to}`;

  if (edgeKeys.has(key)) {
    return;
  }

  edgeKeys.add(key);
  edges.push({ from, to, type, evidence });
}

function capitalize(value: string): string {
  if (!value) {
    return value;
  }

  return value.charAt(0).toUpperCase() + value.slice(1);
}
