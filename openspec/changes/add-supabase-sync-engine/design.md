## Context

Sonic Point already has most of the local execution pieces needed for useful endpoint testing: scanner-based endpoint discovery, reusable auth, dynamic path resolution, schema-linked payload generation, and AI-assisted request values. The missing piece is persistence. Today, `send` prints a summary and detailed responses, then drops all state when the process exits.

The current runner shape matters here. `runTests()` performs one pass to render the summary table and then performs a second pass that re-resolves paths, regenerates payloads, and re-sends requests to render detailed output. That behavior is already inefficient, and it becomes unacceptable for sync because it would either duplicate network side effects or force the sync path to guess which execution is canonical.

This change needs to preserve the existing local-first contract: execution still happens locally, sync remains optional, and provider failures must not become a hard dependency for users who only want endpoint testing.

## Goals / Non-Goals

**Goals:**
- Add `send --sync` as an explicit opt-in path for post-run result persistence.
- Record runtime execution results in memory as normalized session data that can be reused by renderers and sync providers.
- Refactor `send` execution into a single request pass so the runner does not re-execute endpoints just to render details.
- Introduce a provider-agnostic sync engine with a Supabase provider for MVP.
- Upsert endpoint registry state and store recent payload/response examples with bounded retention.
- Truncate oversized responses before sync and avoid uploading sensitive auth material.
- Keep CLI success independent from Supabase availability or sync health.

**Non-Goals:**
- Real-time streaming or per-request uploads.
- Websocket monitoring, collaboration features, analytics, CI integration, or replay tooling.
- A full remote dashboard implementation inside this change.
- Making Supabase mandatory for normal `send` usage.

## Decisions

### Use a runtime collector as the boundary between execution and sync

Add `src/runtime/runtimeCollector.ts` with a small collector API that accepts one normalized record per executed endpoint. The record should include:
- `method`
- `path`
- `resolvedPath`
- `requestPayload`
- `responsePreview`
- `statusCode`
- `success`
- `latencyMs`
- `authUsed`
- `aiGenerated`
- `testedAt`

The collector owns normalization and produces a finalized session payload for downstream consumers. This keeps sync logic out of the executor and gives renderers, storage helpers, and providers one stable shape.

Rationale: the executor should know how to run requests, not how to shape cloud records or batch provider writes.

Alternative considered: let the Supabase provider observe each request directly. Rejected because it couples network sync into execution, encourages per-request uploads, and makes future providers harder to add.

### Collapse `runTests()` into one execution pass

Replace the current "summary pass + details pass" behavior with one execution pipeline that:
1. resolves dynamic params,
2. generates payloads,
3. executes the request,
4. records the normalized result,
5. renders summary and details from the collected session data.

Skipped endpoints should also be represented in runtime session metadata when useful for local reporting, but only executed request results should be eligible for Supabase sync in MVP.

Rationale: sync needs one canonical result set. A single-pass runner also avoids duplicated side effects on mutation endpoints and cuts total execution time.

Alternative considered: keep the second execution pass and exclude it from sync. Rejected because the CLI would still send duplicate POST/PUT/DELETE requests and the rendered details could diverge from the synced results.

### Trigger sync only after local rendering completes

`send --sync` should only change the final stage of the workflow. The runner still:
1. selects endpoints,
2. executes locally,
3. renders summary and detail output,
4. then calls `syncResultsToSupabase()` with the finalized runtime session.

If sync throws, the CLI logs a warning and exits successfully unless local execution itself failed.

Rationale: local execution remains primary, and sync must never slow down every request or become part of the critical path for individual endpoint execution.

Alternative considered: sync in parallel while requests are still running. Rejected because it complicates batching, increases write noise, and makes failure semantics harder to reason about.

### Introduce a provider-agnostic sync engine with Supabase as the first provider

Add:
- `src/sync/types.ts` for provider/session contracts
- `src/sync/syncEngine.ts` for orchestration, batching, retention policy, and failure isolation
- `src/sync/supabaseProvider.ts` for Supabase-specific persistence

The engine should accept a `SyncProvider` interface with operations such as:
- resolve project identity
- upsert endpoint rows
- insert endpoint example rows
- prune excess examples
- return sync metadata such as counts and a dashboard URL

Supabase should be chosen when `--sync` is present and the required environment variables resolve successfully. The provider should support the current env names already in the repo:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_ANON_KEY`

The key resolution logic can prioritize the publishable key and fall back to `SUPABASE_ANON_KEY` if needed for the CLI environment.

Rationale: the architecture needs to be scalable toward PostgreSQL or other storage backends without forcing another executor refactor later.

Alternative considered: write Supabase calls inline inside `src/tester.ts`. Rejected because it couples a transport provider to the request runner and makes future provider support expensive.

### Resolve `project_id` deterministically with an override path

For MVP, the sync engine should resolve a stable project identifier using:
1. explicit environment override such as `SONIC_POINT_PROJECT_ID`, if present,
2. `package.json` name, if present,
3. fallback normalized folder name.

The resolved string becomes the `project_id` used in the `(project_id, method, path)` uniqueness key. If needed, the implementation can hash the raw source string before persistence to keep the column stable and compact.

Rationale: the requested schema needs a stable project key, but the current project does not yet have a remote project registry or explicit Supabase-side project table.

Alternative considered: require a new manual project setup command before sync can run. Rejected for MVP because it adds friction and blocks the local-first workflow.

### Sync only safe previews and bounded examples

The provider should never upload raw unlimited responses. Add configurable bounds such as:
- `SYNC_MAX_RESPONSE_CHARS` defaulting to a conservative preview length
- `SYNC_MAX_EXAMPLES_PER_ENDPOINT` defaulting to a small fixed count, such as 5

Each runtime result should store a preview-safe serialized response rather than the full raw response. Auth persistence should record metadata like `bearer`, `session`, or `none`, but must never upload the actual token value. Example retention can be enforced by pruning older `endpoint_examples` rows after insert.

Rationale: the MVP needs to be useful for documentation and endpoint snapshots without turning the CLI into an unbounded data uploader.

Alternative considered: upload full JSON responses and let Supabase size limits handle it. Rejected because it is wasteful, noisy, and risks syncing sensitive or irrelevant payloads.

### Return a remote reference after successful sync

The sync engine should return a concise result containing synced counts and a dashboard/report URL when it can be derived. For Supabase MVP, the provider can derive the project reference from the API URL and print a table editor or project dashboard URL so users have an immediate remote destination after `send --sync`.

Rationale: a sync success message without a remote reference makes the feature feel opaque and incomplete.

Alternative considered: print only "sync completed". Rejected because the requested workflow explicitly expects a dashboard/report URL after sync.

## Risks / Trade-offs

- [Runner refactor touches core `send` flow] -> Keep the collector shape small, reuse existing request helpers, and add regression tests for GET, dynamic params, and single-endpoint method execution.
- [Supabase schema may not exist yet] -> Document the required `endpoints` and `endpoint_examples` tables and fail sync gracefully with an actionable warning.
- [Locally derived `project_id` may differ across machines] -> Allow an explicit env override so teams can pin a shared identifier later.
- [Response truncation may omit useful debugging detail] -> Make the preview limit configurable and keep full details in the local CLI output.
- [Example pruning adds extra writes] -> Keep the retention window small and isolate prune logic inside the provider so it can be optimized later.

## Migration Plan

1. Install `@supabase/supabase-js`.
2. Add the `send --sync` CLI option and thread sync intent into the runner.
3. Refactor the runner into one execution pass backed by a runtime collector.
4. Add sync engine and Supabase provider modules.
5. Create or document the Supabase `endpoints` and `endpoint_examples` tables with the required uniqueness and retention assumptions.
6. Add tests and verify that normal `send` still works without any Supabase configuration.

## Open Questions

- Should skipped endpoints be persisted as a separate session artifact later, or remain local-only in MVP?
- Do we want the configurable sync limits to live in env vars only, in `.sonic-point.json`, or both?
- Is a Supabase table-editor URL sufficient for the initial "dashboard/report URL", or should a future hosted read model become the primary destination?
