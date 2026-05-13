## ADDED Requirements

### Requirement: Send SHALL use Gemini as the primary request generator for write methods
The system SHALL use Gemini as the primary generator for `POST`, `PUT`, and `PATCH` request payloads.

#### Scenario: Write request generation
- **WHEN** the user sends a write-method endpoint and Gemini is available
- **THEN** the request payload is generated from Gemini using endpoint, schema, and relevant source snippets

#### Scenario: Fallback path
- **WHEN** Gemini is unavailable or fails to produce a usable payload
- **THEN** the system may use an internal fallback payload strategy without presenting it as AI-generated reasoning

### Requirement: Send SHALL constrain AI payloads with schema context
The system SHALL provide schema structure and validation context to Gemini and keep the generated payload bounded by known schema fields.

#### Scenario: Schema-aware prompt
- **WHEN** the system asks Gemini to generate a request payload
- **THEN** the prompt includes endpoint path, method, required fields, field types, validation constraints, and formats from the linked schema

#### Scenario: Unknown field suppression
- **WHEN** Gemini returns fields outside the linked schema
- **THEN** the system excludes unsupported fields from the final payload before sending the request

### Requirement: Send SHALL include source snippets in AI request planning
The system SHALL provide relevant code snippets to Gemini so request generation can reflect project-specific behavior.

#### Scenario: Snippet-assisted generation
- **WHEN** snippets are available for the endpoint route, schema, controller, or service flow
- **THEN** the system includes the relevant snippets in the Gemini planning context

#### Scenario: Snippets hidden from default CLI output
- **WHEN** request generation uses source snippets internally
- **THEN** the default `send` output does not print raw snippets to the user
