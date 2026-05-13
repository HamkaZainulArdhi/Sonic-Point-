## ADDED Requirements

### Requirement: Resolve route handlers to controllers
The system SHALL resolve route handler references from endpoint declarations to controller symbols when the handler can be statically identified.

#### Scenario: Controller method reference
- **WHEN** a route uses `lahanController.createLahan`
- **THEN** the endpoint context identifies `lahanController.createLahan` as the controller handler

#### Scenario: Imported controller function
- **WHEN** a route uses an imported handler function such as `createLahan`
- **THEN** the endpoint context identifies the imported function and its source module as the controller handler

### Requirement: Keep unresolved handlers explicit
The system SHALL represent unresolved route handlers explicitly instead of dropping them.

#### Scenario: Inline anonymous handler
- **WHEN** a route uses an inline anonymous function that cannot be named
- **THEN** the endpoint context marks the controller as unresolved and preserves the route source location

### Requirement: Preserve middleware separate from controller
The system SHALL distinguish middleware functions from the final controller handler.

#### Scenario: Route has validation and auth middleware
- **WHEN** a route includes middleware before the final handler
- **THEN** middleware entries are listed separately from the controller handler
