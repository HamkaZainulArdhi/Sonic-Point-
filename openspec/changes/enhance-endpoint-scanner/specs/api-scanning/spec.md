## MODIFIED Requirements

### Requirement: API scanning pipeline processes all code files and builds routing graph
The scanner SHALL process all project code files, parse their AST for route definitions and imports, and build a complete routing graph by resolving mount relationships. It SHALL return a deduplicated list of all active endpoints reachable from entry files.

**Updated Behavior**: The scanning pipeline now includes enhanced metadata extraction (middleware chains, validation schemas, controllers) and routing graph intelligence (full path resolution, mount tracking). Validation checks are applied to identify unmounted routes and duplicates without blocking endpoint discovery.

#### Scenario: Complete scan with metadata and validation
- **WHEN** scanEndpoints() is called on a project directory
- **THEN** it returns endpoints with method, path, middlewares, controller, sourceFile, and validation metadata; includes separate list of unmounted routes

#### Scenario: Handle import resolution failures gracefully
- **WHEN** a mount references a file that cannot be resolved
- **THEN** scanner records the unresolved mount but continues scanning; marks affected endpoints as unresolved

#### Scenario: Deduplicate but preserve source locations
- **WHEN** duplicate endpoints are detected across different mounted files
- **THEN** scanner reports single deduplicated endpoint with list of all source locations

#### Scenario: Return both valid and validation issue reports
- **WHEN** scanning completes
- **THEN** results include: active endpoints array, unmounted routes array, duplicates array, resolution errors array

### Requirement: Backward compatibility maintained for existing consumers
The original Endpoint type interface SHALL remain stable with optional new fields, allowing existing code to continue reading method, path, sourceFile, middlewares without changes.

#### Scenario: Existing code reads core endpoint properties
- **WHEN** existing code accesses endpoint.method, endpoint.path, endpoint.sourceFile
- **THEN** properties are populated as before; code works without modification

#### Scenario: New optional properties available for opt-in usage
- **WHEN** new code accesses endpoint.validationSchemas or endpoint.isUnmounted
- **THEN** properties are available for consumers that want advanced information
