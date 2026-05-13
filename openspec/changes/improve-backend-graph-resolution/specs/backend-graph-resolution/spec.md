## ADDED Requirements

### Requirement: Resolve controller handlers from route declarations
The system SHALL resolve controller handlers from route declarations when the handler can be statically identified from the route source.

#### Scenario: Imported controller method
- **WHEN** a route uses `sensorController.deleteSensor`
- **THEN** the graph records the controller handler as `sensorController.deleteSensor` and preserves the source location of the route declaration

#### Scenario: Imported controller function
- **WHEN** a route uses an imported handler such as `createLahan`
- **THEN** the graph records the imported function as the controller handler and links it to its source module when available

### Requirement: Trace service calls from resolved controller modules
The system SHALL trace service calls from the resolved controller source module rather than from the route file alone.

#### Scenario: Controller calls service method
- **WHEN** a resolved controller method calls `lahanService.create`
- **THEN** the graph creates a controller-to-service `calls` edge and records the call as part of the endpoint flow

#### Scenario: Nested service call
- **WHEN** a service method calls another service method
- **THEN** the graph records the service-to-service relationship when both sides can be resolved statically

### Requirement: Detect model and entity usage from service code
The system SHALL detect model or entity usage from service and controller code when common data-access patterns are present.

#### Scenario: Direct model call
- **WHEN** a service calls `Lahan.create` or `UserModel.findOne`
- **THEN** the graph records a model or entity node and links it to the service

#### Scenario: Prisma entity access
- **WHEN** a service calls `prisma.lahan.create`
- **THEN** the graph records `Lahan` as the entity and marks the access as write-oriented when applicable

### Requirement: Preserve partial graph results
The system SHALL preserve resolved graph segments even when later layers cannot be resolved.

#### Scenario: Controller resolved but service missing
- **WHEN** a controller is resolved but no statically identifiable service call is found
- **THEN** the graph keeps the controller relationship and marks `service` as unresolved for that endpoint

#### Scenario: Service resolved but model missing
- **WHEN** a service is resolved but no model or entity access can be identified
- **THEN** the graph keeps the service relationship and marks `model` as unresolved for that endpoint

### Requirement: Record evidence and confidence for inferred links
The system SHALL attach evidence and confidence metadata to inferred graph links.

#### Scenario: Explicit call expression
- **WHEN** a controller-to-service link is inferred from a direct call expression
- **THEN** the graph records source location, inference reason, and confidence for that link

#### Scenario: Heuristic model detection
- **WHEN** a model/entity link is inferred from a naming or ORM convention
- **THEN** the graph marks the evidence as heuristic and assigns a lower confidence than an explicit call expression
