## 1. Supabase Session Schema

- [x] 1.1 Define `report_sessions` table columns, primary key, summary fields, and `published_at` semantics.
- [x] 1.2 Define `report_session_results` table columns for per-endpoint session snapshots and add the foreign key to `report_sessions.id`.
- [x] 1.3 Add indexes for `report_sessions.id`, `report_sessions.project_id`, and `report_session_results.session_id`, and document the MVP RLS posture.

## 2. Cloud Publish Contract

- [x] 2.1 Extend the cloud report publish request/response contract to include session creation and return `sessionId` plus canonical `reportUrl`.
- [x] 2.2 Update the report persistence flow so one published report writes both the existing endpoint registry data and the new session tables.
- [x] 2.3 Ensure report publish summary counts (`total_tested`, `total_success`, `total_failed`, `total_skipped`) are calculated and stored on the session header row.

## 3. CLI Output And Session Mapping

- [x] 3.1 Update CLI report output to print the returned session-specific web URL after a successful publish.
- [x] 3.2 Map cached runtime session results into `report_session_results` payload rows, including bounded payload/response preview fields and error state.
- [x] 3.3 Preserve existing latest-state endpoint sync while keeping session persistence independent from endpoint registry overwrites.

## 4. Frontend Read Model

- [x] 4.1 Document the direct Supabase query shape for loading one session header by `sessionId`.
- [x] 4.2 Document the direct Supabase query shape for loading per-endpoint session results by `session_id`.
- [x] 4.3 Define the session page data contract for header summary, endpoint result list, and payload/response preview rendering.

## 5. Verification

- [x] 5.1 Add tests covering successful session creation and CLI output of the session report URL.
- [x] 5.2 Add tests covering session result persistence shape and summary count storage.
- [x] 5.3 Update docs and Supabase setup guidance for FE direct-read session pages and run build/test verification.
