## ADDED Requirements

### Requirement: Trace controller calls to services
The system SHALL trace service calls made by resolved controller handlers.

#### Scenario: Controller calls service method
- **WHEN** `lahanController.createLahan` calls `lahanService.create`
- **THEN** the graph links the controller node to the service node with a `calls` edge

### Requirement: Trace nested service calls
The system SHALL trace service-to-service calls when they are statically identifiable from imports and call expressions.

#### Scenario: Service delegates to another service
- **WHEN** `orderService.create` calls `inventoryService.reserve`
- **THEN** the graph includes both service nodes and the call edge between them

### Requirement: Preserve business flow order
The system SHALL preserve the order of resolved calls inside a controller or service flow when source order is available.

#### Scenario: Controller validates ownership then creates entity
- **WHEN** a controller calls `userService.findOwner` before `lahanService.create`
- **THEN** the graph records those calls in source order for the endpoint flow
