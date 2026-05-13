import { Endpoint } from "./scanner.types.js";
import { SchemaDefinition, SchemaProperty } from "./schema.types.js";

export type EndpointSchemaLinkReason =
  | "explicit-validation-middleware";

export type EndpointSchemaStatus = "detected" | "none" | "unknown";

export interface EndpointSchemaLink {
  endpointId: string;
  schemaName: string;
  confidence: number;
  reason: EndpointSchemaLinkReason;
}

export interface ApiEndpointNode {
  id: string;
  endpoint: Endpoint;
  schemaStatus: EndpointSchemaStatus;
  schema?: SchemaDefinition;
  requiredFields: SchemaProperty[];
  link?: EndpointSchemaLink;
}

export interface ApiUnderstandingGraph {
  endpoints: ApiEndpointNode[];
  schemas: SchemaDefinition[];
  links: EndpointSchemaLink[];
}
