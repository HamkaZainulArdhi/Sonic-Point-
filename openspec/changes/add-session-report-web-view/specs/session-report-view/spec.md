## ADDED Requirements

### Requirement: Report publish SHALL create a first-class session record
The system SHALL create a durable session record for every successful `sonic-point report` publish so one exact report run can be viewed later in the web application.

#### Scenario: Successful report publish creates session header
- **WHEN** a cached local test session is published through `sonic-point report`
- **THEN** the cloud persistence layer SHALL insert one `report_sessions` row for that publish

#### Scenario: Session record stores summary metadata
- **WHEN** a `report_sessions` row is created
- **THEN** it SHALL store at least `id`, `project_id`, `project_name`, `published_at`, `total_tested`, `total_success`, `total_failed`, and `total_skipped`

### Requirement: Report publish SHALL persist per-endpoint session results
The system SHALL persist child result rows for the endpoint executions that belong to one published report session.

#### Scenario: Endpoint execution result rows are inserted
- **WHEN** a report session is published
- **THEN** the system SHALL insert one `report_session_results` row per endpoint execution result associated with that session

#### Scenario: Session result rows preserve endpoint snapshot fields
- **WHEN** a `report_session_results` row is inserted
- **THEN** it SHALL store at least `session_id`, `method`, `path`, `resolved_path`, `payload`, `response_preview`, `status_code`, `success`, `latency`, `auth_used`, `ai_generated`, `tested_at`, and `error_message`

### Requirement: Report publish SHALL return a session-specific web URL
The system SHALL return a canonical session-specific report URL when a report publish succeeds.

#### Scenario: CLI prints session report URL
- **WHEN** `sonic-point report` completes successfully
- **THEN** the CLI SHALL print a web URL in the form `/report/session/:sessionId` or a canonical domain equivalent that embeds the created session identifier

#### Scenario: Cloud response includes session identity
- **WHEN** the cloud publish request succeeds
- **THEN** the cloud response SHALL include the session identifier and the canonical report URL for that session

### Requirement: Session report web view SHALL support FE direct Supabase reads
The MVP session report page SHALL be readable directly from Supabase without requiring a new backend API abstraction layer.

#### Scenario: FE reads session header by session id
- **WHEN** the frontend loads `/report/session/:sessionId`
- **THEN** it SHALL be able to query `report_sessions` by `id` and retrieve the session summary fields needed for the page header

#### Scenario: FE reads session results by session id
- **WHEN** the frontend loads the session results area
- **THEN** it SHALL be able to query `report_session_results` by `session_id` and retrieve the endpoint result rows needed for the page

### Requirement: Session report page SHALL represent one exact report run
The session report page SHALL render the results of one specific published report session rather than the latest endpoint state across time.

#### Scenario: Historical session content remains stable
- **WHEN** newer report publishes occur for the same project and endpoint paths
- **THEN** the existing `/report/session/:sessionId` page SHALL continue to show the original results stored for that specific session

#### Scenario: Existing endpoint registry remains separate
- **WHEN** session persistence is enabled
- **THEN** the system SHALL continue to maintain `endpoints` and `endpoint_examples` for latest-state and example use cases without using them as the source of truth for a session page

### Requirement: Supabase session schema SHALL be structured for direct frontend usage
The Supabase schema for session reports SHALL be explicit enough for frontend consumers to query efficiently and safely for the MVP.

#### Scenario: Session schema includes relational integrity
- **WHEN** the new session tables are created
- **THEN** `report_session_results.session_id` SHALL reference `report_sessions.id` with a foreign key relationship

#### Scenario: Session schema includes query indexes
- **WHEN** the new session tables are created
- **THEN** the schema SHALL include indexes that support querying `report_sessions` by `id` and `project_id`, and querying `report_session_results` by `session_id`

#### Scenario: MVP access posture is documented
- **WHEN** the session report schema is proposed
- **THEN** the design SHALL document the MVP row-level security posture and any temporary direct-read assumptions for the frontend team
