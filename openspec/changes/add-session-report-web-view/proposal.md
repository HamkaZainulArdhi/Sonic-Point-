## Why

`sonic-point report` already publishes test output, but the product still lacks a canonical web page for reviewing one specific report run. Without a session-first report URL, users and frontend consumers can only work with latest endpoint state and lose the context of a single testing run.

## What Changes

- Add session-based persistence for each successful `sonic-point report` publish so every report run creates a durable `sessionId`.
- Extend the report publish contract so the CLI prints a web URL in the form `/report/session/:sessionId`.
- Introduce Supabase-backed session tables for report headers and per-endpoint session results, while keeping `endpoints` and `endpoint_examples` for latest-state registry behavior.
- Define an FE-readable session data model so the web app can read one report session directly from Supabase for MVP.
- Define the web page contract for `/report/session/:sessionId`, including session summary fields and endpoint result rows.

## Capabilities

### New Capabilities
- `session-report-view`: Persist report sessions and expose a session-specific web view contract for `/report/session/:sessionId`.

### Modified Capabilities
<!-- None -->

## Impact

- Affected code: CLI report publish flow, cloud publish contract, Supabase persistence layer, runtime session mapping, and mock/cloud response metadata.
- Affected data model: new `report_sessions` and `report_session_results` tables plus indexes, foreign keys, and MVP RLS decisions.
- Affected systems: Sonic Point CLI, Sonic Point Cloud publish service, Supabase storage, and frontend session report pages that read directly from Supabase.
