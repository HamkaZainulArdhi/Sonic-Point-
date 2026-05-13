## ADDED Requirements

### Requirement: Build backend knowledge graph
The system SHALL build a Backend Knowledge Graph that represents backend architecture as typed nodes and typed edges.

#### Scenario: Graph contains endpoint and schema relationship
- **WHEN** an endpoint is linked to a validation schema
- **THEN** the graph contains an `endpoint` node, a `schema` node, and a `validates_with` edge between them

#### Scenario: Graph contains execution path relationships
- **WHEN** an endpoint can be resolved to controller, service, and model code
- **THEN** the graph contains `handled_by`, `calls`, and `uses_model` edges representing the execution path

### Requirement: Preserve partial graph results
The system SHALL return partial graph results when some architecture links cannot be resolved.

#### Scenario: Service cannot be resolved
- **WHEN** an endpoint has a resolved controller but no resolved service call
- **THEN** the graph includes the endpoint and controller relationship and marks the service relationship as unresolved

### Requirement: Record evidence for graph edges
The system SHALL include evidence and confidence metadata for inferred graph edges.

#### Scenario: Link inferred from explicit call expression
- **WHEN** a controller calls a service function directly
- **THEN** the graph edge includes the source file, source symbol, reason, and confidence score
