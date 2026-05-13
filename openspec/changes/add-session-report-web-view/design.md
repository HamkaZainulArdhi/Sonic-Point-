## Context

The current CLI publish flow already has a local-first split: `send` executes endpoint tests and stores a runtime session locally, while `report` publishes that stored session to the cloud. The existing persistence model focuses on endpoint registry state (`endpoints`) and bounded examples (`endpoint_examples`), which is useful for latest-known endpoint summaries but does not preserve a first-class record for one specific testing run.

Frontend consumers now need a URL shaped like `/report/session/:sessionId` that can render the results from one exact CLI report publish. For the MVP, the frontend team will read directly from Supabase, so the persistence model must be clean, queryable, and stable enough for FE consumption without an API abstraction layer.

## Goals / Non-Goals

**Goals:**
- Create a durable session record every time `sonic-point report` publishes successfully.
- Store per-endpoint session result rows tied to that session.
- Return a `sessionId` and a session-specific report URL from the cloud publish response.
- Preserve the existing `endpoints` and `endpoint_examples` tables for latest-state and example use cases.
- Define Supabase tables, indexes, and FE-friendly query shapes for the MVP session page.

**Non-Goals:**
- Do not redesign the existing endpoint registry tables away from their latest-state purpose.
- Do not add realtime updates, comments, collaboration, analytics rollups, or replay execution.
- Do not require a new backend API abstraction for the MVP web page; FE can read Supabase directly.
- Do not introduce complex role modeling beyond minimal MVP RLS guidance.

## Decisions

### Add first-class session tables instead of overloading endpoint registry tables

Add two new tables:
- `report_sessions`: one row per published report run
- `report_session_results`: one row per endpoint execution result inside that session

Rationale: `endpoints` is a latest-state registry keyed by `(project_id, method, path)`, so it cannot represent one exact run cleanly. A session table pair keeps the current registry behavior intact while making session-first reads explicit for FE.

Alternative considered: put `session_id` onto `endpoint_examples` and reuse it as session history. Rejected because examples are bounded and pruned by endpoint, while session pages need a complete, durable record of the full report run.

### The cloud publish response returns a canonical session URL

The cloud publish contract should return:
- `sessionId`
- `reportUrl`
- existing summary metadata as needed

The CLI prints that URL directly after a successful report publish.

Rationale: the CLI should not construct the final public URL locally because the cloud service owns the canonical domain and routing pattern.

Alternative considered: derive the URL in CLI from a configured base domain. Rejected because deployment domains differ across environments and the backend is the natural source of truth.

### Session summary counts are stored on the session header row

`report_sessions` should store:
- `total_tested`
- `total_success`
- `total_failed`
- `total_skipped`

Rationale: FE session pages need these values immediately and repeatedly. Persisting them on the header avoids recomputing every page load and makes list views possible later.

Alternative considered: derive counts dynamically from `report_session_results`. Rejected for MVP because it adds avoidable query cost and complexity for a field set that is deterministic at publish time.

### Session result rows are denormalized enough for FE direct reads

Each `report_session_results` row should include the full endpoint execution snapshot needed by FE:
- method
- original path
- resolved path
- payload
- response preview
- status code
- success
- latency
- auth used
- ai generated
- tested at
- error message

Optional foreign key to `endpoints.id` may be added when a matching registry row exists, but FE should not depend on that relationship for the session page.

Rationale: because FE reads Supabase directly in MVP, the session page should not need joins to render core content.

Alternative considered: only store `endpoint_id` and look up all content through `endpoints`. Rejected because latest-state rows can drift away from the historical content of the specific session.

### Keep session report data durable and separate from local cache lifecycle

`send` can continue to populate local cached runtime sessions, and `report` can continue to publish from that cache. Once published, the session becomes durable in Supabase regardless of local cache pruning or later test runs.

Rationale: the web session URL must remain meaningful after future local runs overwrite the local CLI cache.

Alternative considered: use the local cache as the only session record and let FE fetch it indirectly. Rejected because it cannot support shared web access.

### MVP Supabase access remains direct, with simple row-level constraints

For MVP, FE may query Supabase directly using:
- `report_sessions` by `id`
- `report_session_results` by `session_id`

RLS guidance should stay minimal:
- if the app is not yet multi-tenant/authenticated, document that RLS may be disabled temporarily for internal environments
- if auth exists, policy boundaries should be based on project ownership or workspace ownership

Rationale: this preserves speed for MVP while still documenting the boundary that must harden later.

Alternative considered: require RLS-complete multi-tenant design now. Rejected because it expands scope beyond the requested MVP.

## Risks / Trade-offs

- [Direct FE reads create tighter coupling to Supabase schema] → Keep table names and columns explicit in the spec, and treat them as the MVP data contract.
- [Session tables duplicate some endpoint registry data] → Accept controlled duplication because session pages need immutable historical snapshots, not mutable latest state.
- [Large payload/response fields can grow quickly] → Reuse existing preview/truncation rules and store bounded preview text, not unlimited raw response bodies.
- [RLS may be weak during MVP] → Document MVP-only posture clearly and plan a later API/auth hardening step.

## Migration Plan

1. Add `report_sessions` and `report_session_results` tables in Supabase.
2. Update the cloud report publish flow to create one session row and corresponding result rows for every publish.
3. Return `sessionId` and `reportUrl` from the cloud publish response.
4. Update CLI `report` output to print the session URL.
5. Hand FE the direct Supabase query contract for `/report/session/:sessionId`.
6. Preserve current `endpoints` and `endpoint_examples` writes during the transition.

Rollback:
- stop writing the new session tables
- keep existing endpoint registry sync untouched
- session URLs become unavailable, but latest endpoint sync remains intact

## Open Questions

- Will the public FE route be exactly `/report/session/:sessionId`, or will it be nested under a project/workspace segment later?
- Should skipped endpoint rows be inserted into `report_session_results`, or only reflected in session summary counts for MVP?
- Does the FE team want one merged “results” list, or separate sections for passed, failed, and skipped items on day one?
