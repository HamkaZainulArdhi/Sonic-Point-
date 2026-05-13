## ADDED Requirements

### Requirement: Attach snippets to semantic evidence
The system SHALL represent graph evidence as semantic evidence that can include source snippet references.

#### Scenario: Endpoint handled by controller
- **WHEN** an endpoint is linked to a controller handler
- **THEN** semantic evidence includes the graph relationship, source symbol, confidence, and snippet reference for the route/controller code

### Requirement: Preserve unresolved evidence with snippets
The system SHALL include semantic evidence for unresolved graph links when source context is available.

#### Scenario: Service unresolved from controller
- **WHEN** a controller is resolved but no service call is detected
- **THEN** semantic evidence includes the controller snippet so an LLM can inspect why service resolution may be missing

### Requirement: Keep metadata and source text separate
The system SHALL keep structured relationship metadata separate from snippet source text while allowing snippet references.

#### Scenario: LLM context is generated
- **WHEN** semantic evidence is emitted
- **THEN** each evidence item references snippet ids instead of duplicating the same code repeatedly

### Requirement: Mark partial or truncated evidence
The system SHALL mark semantic evidence as partial when the underlying snippet is truncated or fallback-based.

#### Scenario: Snippet exceeds configured limit
- **WHEN** snippet code is truncated due to size limits
- **THEN** semantic evidence indicates that the supporting source is partial
