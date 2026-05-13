## ADDED Requirements

### Requirement: Send command SHALL execute non-GET methods
The system SHALL execute `POST`, `PUT`, and `DELETE` requests when the user runs `send --method <METHOD>` or `send --all`.

#### Scenario: Explicit POST request
- **WHEN** the user runs `sonic-point send --method POST`
- **THEN** the runner sends POST requests for scanned POST endpoints instead of filtering them back to GET only

#### Scenario: Mixed request execution
- **WHEN** the user runs `sonic-point send --all`
- **THEN** the runner executes all supported endpoint methods using the method-specific request planner

### Requirement: Login configuration SHALL be reused
The system SHALL keep using the existing login configuration flow before executing endpoint requests.

#### Scenario: Multi-method authenticated session
- **WHEN** the runner starts a send session
- **THEN** it reuses the configured `baseUrl`, `loginEndpoint`, credentials, and `tokenField` from initialized CLI config and reuses the resulting token across the session

#### Scenario: Initialized CLI config
- **WHEN** the user runs `sonic-point init`
- **THEN** the CLI stores reusable auth configuration so later `send` commands do not need to prompt for the same login fields again

#### Scenario: Saved token reuse
- **WHEN** the initialized CLI config already contains a token
- **THEN** the send runner uses that token directly before falling back to login

### Requirement: Schema SHALL define payload structure
The system SHALL use the endpoint-to-schema bridge as the source of truth for request payload structure on methods that require a body.

#### Scenario: POST payload from linked schema
- **WHEN** a POST endpoint is linked to a validation schema
- **THEN** the runner builds the payload field structure from that schema's required fields, types, formats, and constraints

#### Scenario: PUT payload from linked schema
- **WHEN** a PUT endpoint is linked to a validation schema
- **THEN** the runner builds the payload field structure from that schema rather than inferring the structure from endpoint naming alone

### Requirement: LLM SHALL only assist with sample values
The system SHALL treat LLM integration as an optional value-generation layer and not as the source of truth for payload structure.

#### Scenario: Gemini-assisted payload values
- **WHEN** Gemini integration is available for a POST or PUT request
- **THEN** the runner may use it to suggest example field values after the payload structure has already been derived from the linked schema

#### Scenario: No LLM available
- **WHEN** no LLM integration is available
- **THEN** the runner still builds the payload shape from the linked schema and falls back to deterministic or manual sample values

### Requirement: Unresolved request inputs SHALL be handled explicitly
The system SHALL not silently invent unresolved path parameters or payload fields.

#### Scenario: Missing schema for write endpoint
- **WHEN** a POST or PUT endpoint has no linked schema
- **THEN** the runner either prompts for manual payload input or skips the endpoint with a clear reason

#### Scenario: Unresolved path parameter
- **WHEN** a PUT or DELETE endpoint requires a path parameter that cannot be resolved automatically
- **THEN** the runner either prompts for manual input or skips the endpoint with a clear reason

### Requirement: Destructive methods SHALL use a safety gate
The system SHALL apply an explicit safety policy before executing destructive requests.

#### Scenario: DELETE during send all
- **WHEN** the user runs `sonic-point send --all`
- **THEN** DELETE requests are only executed after the runner applies the configured destructive-request safety gate
