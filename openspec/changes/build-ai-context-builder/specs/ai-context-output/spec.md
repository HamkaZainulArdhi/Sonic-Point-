## ADDED Requirements

### Requirement: Emit endpoint AI context
The system SHALL emit an AI-ready endpoint context object that combines route, schema, controller, service, model, middleware, and auth information.

#### Scenario: Fully resolved endpoint
- **WHEN** `POST /api/lahan` is linked to schema, controller, service, and model nodes
- **THEN** the output includes method, path, schema fields, controller name, service name, model names, middleware names, and auth requirement

#### Scenario: Partially resolved endpoint
- **WHEN** an endpoint has schema and controller context but no model context
- **THEN** the output includes the resolved fields and marks the model field as unresolved or empty without failing

### Requirement: Emit graph-level AI context
The system SHALL emit graph-level context that includes all nodes, edges, unresolved links, and evidence metadata.

#### Scenario: Backend graph requested
- **WHEN** AI context output is requested for a project
- **THEN** the output includes endpoint-centric contexts and the underlying graph structure

### Requirement: Do not call AI providers
The system SHALL NOT call external AI providers while building AI context.

#### Scenario: Context generation runs offline
- **WHEN** AI context output is generated
- **THEN** the system produces deterministic local JSON without requiring an API key or network connection
