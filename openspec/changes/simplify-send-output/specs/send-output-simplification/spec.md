## ADDED Requirements

### Requirement: Send SHALL render concise default output
The system SHALL render `send` output in a concise default format that focuses on the request, response, status, and real AI reasoning.

#### Scenario: Default send output
- **WHEN** the user executes `sonic-point send`
- **THEN** the CLI displays only `AI Analysis`, `Request`, `Response`, and `Status` sections in the default output

#### Scenario: Verbose transport details omitted
- **WHEN** the default output is rendered
- **THEN** the CLI does not display request headers, response headers, timing blocks, or box-style panel chrome

### Requirement: Send SHALL not mislabel fallback reasoning as AI analysis
The system SHALL only label output as AI analysis when the reasoning content actually came from Gemini.

#### Scenario: Gemini reasoning available
- **WHEN** Gemini returns request reasoning and endpoint interpretation
- **THEN** the CLI displays that content under `AI Analysis`

#### Scenario: Gemini reasoning unavailable
- **WHEN** Gemini is unavailable or does not return reasoning
- **THEN** the CLI does not display hardcoded fallback text as `AI Analysis`
