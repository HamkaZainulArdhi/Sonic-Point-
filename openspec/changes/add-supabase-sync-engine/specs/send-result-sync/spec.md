## ADDED Requirements

### Requirement: Send sync SHALL be explicit and post-run
The system SHALL only attempt cloud sync when the user explicitly runs `sonic-point send --sync`, and it SHALL perform the sync after local endpoint execution finishes.

#### Scenario: Default send remains local-only
- **WHEN** the user runs `sonic-point send` without `--sync`
- **THEN** the CLI executes endpoint tests locally and does not initialize any sync provider or perform remote writes

#### Scenario: Sync runs after local execution
- **WHEN** the user runs `sonic-point send --sync`
- **THEN** the CLI executes endpoint tests locally, renders the local summary first, and only then syncs the collected runtime results to the configured provider

### Requirement: Send execution SHALL collect runtime results in memory
The system SHALL collect each executed endpoint result into an in-memory runtime session instead of uploading results request-by-request.

#### Scenario: Executed endpoint result is normalized
- **WHEN** an endpoint request completes during `send`
- **THEN** the runtime session stores the method, original path, resolved path, request payload, response preview, status code, success boolean, latency, auth-used metadata, AI-generated flag, and tested timestamp for that request

#### Scenario: Dynamic paths are synced as executed
- **WHEN** an endpoint path contains runtime-resolved parameters such as `:id`
- **THEN** the runtime session stores both the original scanned path and the fully resolved request path that was actually executed

### Requirement: Result sync SHALL remain decoupled from execution
The system SHALL sync runtime results through a provider-agnostic sync engine so endpoint execution does not depend directly on Supabase APIs.

#### Scenario: Executor hands off finalized session data
- **WHEN** local endpoint execution completes
- **THEN** the executor passes the finalized runtime session to a sync engine instead of calling the provider during each request

#### Scenario: Future providers can reuse the same session payload
- **WHEN** a new storage provider is added after Supabase
- **THEN** it consumes the same normalized runtime session contract without requiring a different request execution flow

### Requirement: Supabase sync SHALL upsert endpoint registry state
The Supabase provider SHALL upsert endpoint rows in the `endpoints` table using the uniqueness key `(project_id, method, path)` and update the latest observed execution state from the current session.

#### Scenario: Existing endpoint is updated
- **WHEN** a synced result matches an existing `endpoints` row for the same project, method, and original path
- **THEN** the provider updates `resolved_path`, `latest_payload`, `latest_response`, `latest_status`, `success`, `latency`, `auth_required`, and `updated_at`

#### Scenario: New endpoint is inserted
- **WHEN** a synced result does not match an existing `endpoints` row for the same project, method, and original path
- **THEN** the provider inserts a new row with the endpoint identity and latest observed execution state

### Requirement: Supabase sync SHALL persist bounded endpoint examples
The Supabase provider SHALL store request/response snapshots in `endpoint_examples` and retain only the latest configured number of examples per endpoint.

#### Scenario: New example snapshot is stored
- **WHEN** an endpoint result is synced successfully
- **THEN** the provider inserts an `endpoint_examples` row containing the endpoint reference, payload preview, response preview, status code, and creation timestamp

#### Scenario: Older examples are pruned
- **WHEN** storing a new example would exceed the configured retention limit for that endpoint
- **THEN** the provider removes the oldest excess examples and keeps only the latest configured number of rows

### Requirement: Synced data SHALL be safe and failure-isolated
The system SHALL upload only bounded preview data, and sync failures SHALL not fail the local send workflow.

#### Scenario: Large response is truncated before upload
- **WHEN** an endpoint response exceeds the configured sync response size limit
- **THEN** the synced `latest_response` and example response store only a truncated preview rather than the full raw response body

#### Scenario: Auth secrets are not synced
- **WHEN** a request uses bearer authentication
- **THEN** the synced result records auth-used metadata without uploading the raw token value

#### Scenario: Sync failure does not fail send
- **WHEN** the provider cannot reach Supabase or a sync write fails
- **THEN** the CLI still completes the local send run and reports the sync problem as a warning instead of failing endpoint execution

### Requirement: Successful sync SHALL return a remote reference
The system SHALL print a dashboard or report URL after a successful sync so the user can inspect the remote state immediately.

#### Scenario: Sync completes successfully
- **WHEN** all eligible runtime results finish syncing
- **THEN** the CLI prints a remote dashboard or report URL derived from the active provider alongside the sync summary
