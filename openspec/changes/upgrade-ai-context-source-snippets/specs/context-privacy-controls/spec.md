## ADDED Requirements

### Requirement: Normalize local paths by default
The system SHALL use project-relative paths in external-facing context output by default.

#### Scenario: Absolute Windows path in evidence
- **WHEN** evidence source is `C:\Users\hamka\Downloads\project\src\routes\sensorRoutes.js`
- **THEN** external context output uses a normalized path such as `src/routes/sensorRoutes.js`

### Requirement: Keep absolute paths local-only
The system SHALL expose absolute paths only through an explicit local or debug mode.

#### Scenario: Debug mode disabled
- **WHEN** context is generated for LLM consumption
- **THEN** absolute local file paths are omitted from the LLM-facing payload

### Requirement: Filter unsafe files from snippets
The system SHALL avoid collecting snippets from files that are ignored, generated, secret-bearing, or outside the project root.

#### Scenario: Evidence points outside project root
- **WHEN** evidence references a path outside the scanned project root
- **THEN** snippet collection skips the file and records a privacy skip reason

#### Scenario: Evidence points to environment file
- **WHEN** evidence references `.env` or a known secret-bearing file
- **THEN** snippet collection skips the file and records a privacy skip reason

### Requirement: Redact common secret values
The system SHALL redact common secret-like values from snippets before LLM-facing output.

#### Scenario: Snippet contains API key assignment
- **WHEN** collected code contains a common secret-like assignment
- **THEN** the emitted snippet replaces the sensitive value with a redaction marker
