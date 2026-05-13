## MODIFIED Requirements

### Requirement: Send command SHALL execute non-GET methods
The system SHALL execute `POST`, `PUT`, and `DELETE` requests when the user runs `send --method <METHOD> <ENDPOINT>` or `send --all`.

#### Scenario: Explicit POST request
- **WHEN** the user runs `sonic-point send --method POST /api/lahan`
- **THEN** the runner sends a request only for the `POST /api/lahan` endpoint

#### Scenario: Explicit GET request
- **WHEN** the user runs `sonic-point send --method GET /api/users`
- **THEN** the runner sends a request only for the `GET /api/users` endpoint

#### Scenario: Mixed request execution
- **WHEN** the user runs `sonic-point send --all`
- **THEN** the runner executes all supported endpoint methods using the method-specific request planner

## ADDED Requirements

### Requirement: Send method selector SHALL require an explicit endpoint target
The system SHALL require an explicit endpoint path whenever the user uses `send --method`.

#### Scenario: Missing endpoint target
- **WHEN** the user runs `sonic-point send --method POST`
- **THEN** the CLI fails before request execution with the message `Error: endpoint target is required.`
- **THEN** the CLI shows an example such as `send --method POST /api/lahan`

#### Scenario: Unknown endpoint target
- **WHEN** the user runs `sonic-point send --method GET /api/unknown`
- **THEN** the CLI fails before request execution with a clear error that the target endpoint was not found for the selected method

#### Scenario: Single endpoint execution
- **WHEN** the user runs `sonic-point send --method PUT /api/lahan/:lahanId`
- **THEN** the CLI does not execute any other `PUT` endpoint discovered by the scanner
