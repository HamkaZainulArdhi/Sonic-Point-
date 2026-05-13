## ADDED Requirements

### Requirement: Send SHALL use schema-aware Gemini prompting
The system SHALL generate AI-assisted write requests by prompting Gemini with endpoint and schema context, not with endpoint text alone.

#### Scenario: POST payload generation
- **WHEN** the user executes `sonic-point send --method POST`
- **THEN** the Gemini prompt includes the endpoint path, method, linked schema, required fields, and validation rules before generating a payload

#### Scenario: PUT payload generation
- **WHEN** the user executes `sonic-point send --method PUT`
- **THEN** the Gemini prompt includes the same schema-aware context before generating or revising the payload

### Requirement: Send SHALL display AI reasoning
The system SHALL display the reasoning behind generated payloads and endpoint assumptions.

#### Scenario: Payload reasoning output
- **WHEN** a payload is generated for a write endpoint
- **THEN** the CLI displays an `AI Analysis` section that explains why required fields, enum choices, auth assumptions, or security-sensitive values were chosen

#### Scenario: Endpoint summary output
- **WHEN** the AI context is available for an endpoint
- **THEN** the CLI displays an endpoint summary that includes likely purpose, possible behavior, and expected response characteristics

### Requirement: Send SHALL warn about mutation risk
The system SHALL detect mutation and destructive endpoints before execution and warn the user appropriately.

#### Scenario: Destructive delete warning
- **WHEN** the endpoint method is `DELETE`
- **THEN** the CLI displays a warning that the request may permanently remove data before execution proceeds

#### Scenario: Mutation endpoint highlight
- **WHEN** the endpoint method is `POST`, `PUT`, or `PATCH`
- **THEN** the CLI marks the request as a mutation endpoint before execution

### Requirement: Send SHALL render request and response in DevTool layout
The system SHALL render request and response details in structured CLI sections rather than raw console output.

#### Scenario: Request panel
- **WHEN** a request is about to be sent
- **THEN** the CLI displays a `REQUEST` section containing method, path, selected headers, and request body

#### Scenario: Response panel
- **WHEN** a response is received
- **THEN** the CLI displays a `RESPONSE` section containing status, timing, headers, and response body

### Requirement: Send SHALL retry on validation-guided AI fixups
The system SHALL support a bounded retry flow when a response indicates validation failure that can be corrected.

#### Scenario: Validation error retry
- **WHEN** the response is a validation-style client error and the body contains useful error feedback
- **THEN** the system passes the prior payload and error details back to Gemini to regenerate the payload and retries within the configured retry limit

#### Scenario: Retry exhaustion
- **WHEN** retry attempts reach the configured limit or the error cannot be interpreted safely
- **THEN** the system stops retrying and displays the latest request and response information

### Requirement: Send SHALL preserve auth config reuse
The system SHALL preserve the existing `init`-based auth configuration and token reuse while adding AI DevTool behavior.

#### Scenario: Saved config session
- **WHEN** the user has already initialized CLI auth configuration
- **THEN** the AI-enhanced send flow reuses that configuration and does not prompt for the same login fields again unless recovery is needed
