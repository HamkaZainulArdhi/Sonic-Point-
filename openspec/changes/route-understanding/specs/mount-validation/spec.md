## ADDED Requirements

### Requirement: Detect circular mount dependencies
The scanner SHALL identify cases where routers reference each other in circular patterns (e.g., router A mounts router B, router B mounts router A) and handle them safely without infinite loops.

#### Scenario: Detect simple circular mount
- **WHEN** routing graph analysis detects a cycle (routerA mounts routerB which mounts routerA)
- **THEN** scanner breaks the cycle, marks it in output, and continues without hanging

#### Scenario: Detect deep circular paths
- **WHEN** a cycle involves multiple routers in chain (A→B→C→A)
- **THEN** scanner detects it at any depth level

### Requirement: Report mount configuration issues
The scanner SHALL identify and report routing configuration problems such as unmounted routers, missing imports, or conflicting mounts to help developers debug routing issues.

#### Scenario: Flag unused router files
- **WHEN** a file defines routes but is never imported or mounted by any entry file
- **THEN** scanner reports it as potentially dead code with file location

#### Scenario: Report unresolved imports
- **WHEN** app.use() references a router that cannot be resolved through imports
- **THEN** scanner reports the unresolved reference with details about the failed resolution

#### Scenario: Warn about duplicate mounts
- **WHEN** the same router is mounted at multiple paths
- **THEN** scanner reports the duplicate mount locations

### Requirement: Validation does not block endpoint discovery
The scanner SHALL continue discovering and reporting valid endpoints even when validation issues are detected, treating issues as warnings rather than failures.

#### Scenario: Report issues alongside valid endpoints
- **WHEN** some routing issues are detected
- **THEN** results include all valid endpoints AND a separate validation issue report

#### Scenario: Parse resolvable portions of broken routing
- **WHEN** a single import fails but others succeed
- **THEN** scanner processes the successful imports and reports the failure separately
