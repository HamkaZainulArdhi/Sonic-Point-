## ADDED Requirements

### Requirement: Build LLM-ready context package
The system SHALL build an LLM-ready context package that includes endpoint contexts, relevant graph data, semantic evidence, snippets, and unresolved links.

#### Scenario: Context package requested
- **WHEN** LLM context packaging is requested for a project
- **THEN** the package includes graph nodes, graph edges, endpoint contexts, semantic evidence, source snippets, and package metadata

### Requirement: Enforce package size limits
The system SHALL enforce configurable maximum snippet size and maximum total package size.

#### Scenario: Package exceeds total size limit
- **WHEN** collected snippets exceed the configured package limit
- **THEN** the system prioritizes higher-confidence and endpoint-relevant snippets and marks omitted evidence

### Requirement: Support snippet inclusion modes
The system SHALL support output modes for snippet references and inline snippets.

#### Scenario: Inline snippet mode
- **WHEN** inline snippet mode is enabled
- **THEN** semantic evidence includes enough snippet text for direct LLM consumption

#### Scenario: Reference snippet mode
- **WHEN** reference snippet mode is enabled
- **THEN** semantic evidence references snippet ids and snippets are emitted once in a shared snippet list

### Requirement: Avoid AI provider calls
The system SHALL NOT call any AI provider while building the LLM-ready context package.

#### Scenario: Package generated offline
- **WHEN** LLM context packaging runs
- **THEN** the system produces deterministic local output without API keys or network access
