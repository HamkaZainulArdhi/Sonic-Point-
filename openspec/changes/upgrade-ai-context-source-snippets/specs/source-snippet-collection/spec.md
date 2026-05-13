## ADDED Requirements

### Requirement: Collect snippets from graph evidence
The system SHALL collect source snippets from local files referenced by Backend Knowledge Graph evidence.

#### Scenario: Evidence has source file and line
- **WHEN** graph evidence includes a source file and line number
- **THEN** the system reads the local file and creates a snippet around the referenced line

#### Scenario: Evidence file is missing
- **WHEN** graph evidence references a file that cannot be read
- **THEN** the system records snippet collection failure without failing context generation

### Requirement: Prefer symbol-aware snippets
The system SHALL prefer symbol-aware snippets when evidence includes a source symbol and the file can be parsed.

#### Scenario: Controller symbol is resolved
- **WHEN** evidence references `sensorController.deleteSensor`
- **THEN** the snippet contains the relevant controller function or object method body when it can be statically located

#### Scenario: Symbol cannot be located
- **WHEN** a source symbol cannot be found in the parsed file
- **THEN** the system falls back to line-window snippet extraction

### Requirement: Include snippet metadata
The system SHALL include metadata for every collected snippet.

#### Scenario: Snippet is collected
- **WHEN** a snippet is added to context
- **THEN** it includes id, file, relative file, language, line range, code, extraction method, reason, confidence, and truncation status

### Requirement: Deduplicate snippets
The system SHALL deduplicate equivalent snippets referenced by multiple graph evidence entries.

#### Scenario: Multiple edges reference same controller method
- **WHEN** multiple graph edges reference the same file, symbol, and line range
- **THEN** the context package contains one snippet record and multiple references to that snippet id
