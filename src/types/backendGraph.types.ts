import { SourceLocation } from "./source.types.js";

export interface GraphEvidence {
  reason:
    | "route-handler-reference"
    | "explicit-validation-middleware"
    | "controller-service-call"
    | "service-service-call"
    | "model-method-call"
    | "entity-access";
  sourceLocation?: SourceLocation;
  sourceSymbol: string;
  confidence: number;
}

export interface GraphNode {
  id: string;
  type: "endpoint" | "schema" | "controller" | "service" | "model" | "middleware";
  label: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  type:
    | "validates_with"
    | "handled_by"
    | "calls"
    | "uses_model"
    | "requires_auth"
    | "related_to";
  evidence?: GraphEvidence;
}

export interface EndpointContext {
  endpoint: string;
  method: string;
  schema?: string;
  controller?: string;
  controllerEvidence: GraphEvidence[];
  service: string[];
  serviceEvidence: GraphEvidence[];
  model: string[];
  modelEvidence: GraphEvidence[];
  middlewares: string[];
  authRequired: boolean;
  unresolved: string[];
}

export interface BackendKnowledgeGraph {
  endpoints: EndpointContext[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  unresolved: number;
}

export interface SnippetRecord {
  id: string;
  file: string;
  relativeFile: string;
  language: "javascript" | "typescript" | "json" | "text";
  symbol: string;
  startLine: number;
  endLine: number;
  code: string;
  reason:
    | "route-handler-reference"
    | "explicit-validation-middleware"
    | "controller-service-call"
    | "service-service-call"
    | "model-method-call";
  confidence: number;
  extractionMethod: "line-window" | "symbol";
  truncated: boolean;
}
