## Why

`send` already performs local endpoint execution, auth reuse, dynamic parameter resolution, schema-aware payload generation, and AI-assisted request building, but every result disappears when the process exits. That blocks Sonic Point from becoming a documentation and observability foundation, and it is the right time to add an optional cloud sync path without breaking the tool's local-first behavior.

## What Changes

- Add an explicit `--sync` flag to `sonic-point send` so cloud sync is opt-in and never part of the default local workflow.
- Collect endpoint execution results in runtime memory during the send session instead of uploading request-by-request.
- Add a post-run sync engine that receives the collected runtime results after local execution and summary rendering complete.
- Introduce a provider abstraction for result sync, with Supabase as the MVP implementation and room for future PostgreSQL or other providers.
- Upsert a stable `endpoints` registry row per `(project_id, method, path)` and store bounded `endpoint_examples` snapshots for recent payload/response pairs.
- Truncate large responses before upload, keep preview-only payloads where needed, and ensure sync failures never fail the CLI run.
- Add the `@supabase/supabase-js` dependency and reuse the existing Supabase environment variables already present in the project.

## Capabilities

### New Capabilities
- `send-result-sync`: Optional post-run cloud sync for `send`, including runtime result collection, bounded payload/response snapshots, provider abstraction, and Supabase endpoint/example persistence.

### Modified Capabilities

None.

## Impact

- `bin/index.ts` and `src/cli.ts` will need to expose `send --sync` and pass sync intent into the test runner.
- `src/tester.ts` will need a single execution pipeline that records each endpoint result once and reuses the collected data for summary, detail rendering, and sync.
- New modules will be added under `src/runtime/`, `src/sync/`, and `src/storage/` to isolate collection, session staging, and provider integration.
- `package.json` will need the `@supabase/supabase-js` runtime dependency.
- Tests will need coverage for opt-in sync behavior, non-blocking failure handling, truncation, and Supabase persistence behavior.
