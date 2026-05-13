## ADDED Requirements

### Requirement: Scanner detects unmounted routes
The scanner SHALL identify route definitions that are never mounted to the application routing graph, marking them as potentially dead code or misconfiguration.

#### Scenario: Route defined but never mounted
- **WHEN** a router defines routes but is never imported or mounted by any entry file
- **THEN** scanner marks all endpoints in that router as unmounted with a flag

#### Scenario: Route mounted but import not found
- **WHEN** a file contains app.use() referencing a router that is never successfully imported
- **THEN** scanner marks those endpoints as resolution failed or unmounted

### Requirement: Scanner reports duplicate endpoints
The scanner SHALL detect when the same HTTP method and path are defined in multiple places, indicating potential configuration conflicts or accidental duplicates.

#### Scenario: Same path in different mounted routers
- **WHEN** two different route files both define POST /users with different handlers
- **THEN** scanner reports both endpoints with a duplicate flag

#### Scenario: Exact same file mounted at multiple prefixes
- **WHEN** same router mounted twice with different prefixes
- **THEN** scanner reports the duplicate paths

### Requirement: Validation report includes affected files and line numbers
The scanner SHALL provide sufficient detail for developers to locate and fix validation issues, including source file path and approximate line number where the route is defined.

#### Scenario: Report unmounted route location
- **WHEN** reporting an unmounted route, scanner includes file and line number
- **THEN** developer can immediately navigate to the problematic code

#### Scenario: Report duplicate endpoint locations
- **WHEN** reporting duplicate endpoints, scanner includes all source locations
- **THEN** developer sees all places where the duplicate is defined

### Requirement: Validation issues do not block endpoint discovery
The scanner SHALL report validation issues (dead routes, duplicates) without preventing discovery of valid endpoints. Issues are warnings, not failures.

#### Scenario: Dead route detected but valid endpoints still returned
- **WHEN** scanning detects some unmounted routes
- **THEN** scanner still returns all valid mounted endpoints in results

#### Scenario: Duplicate detected but both reported
- **WHEN** duplicate endpoints are detected
- **THEN** both are included in results with duplicate flag, not excluded
