## 1. CLI Sync Contract

- [x] 1.1 Install `@supabase/supabase-js` and wire Supabase environment resolution for the existing project env variables.
- [x] 1.2 Add `--sync` to `sonic-point send` in `bin/index.ts` and `src/cli.ts`, and pass sync intent into the test runner.
- [x] 1.3 Resolve a stable `project_id` from explicit env override, package name, or project folder fallback.

## 2. Runtime Collection Refactor

- [x] 2.1 Refactor `src/tester.ts` from a two-pass executor into a single execution pipeline that records each endpoint result exactly once.
- [x] 2.2 Add `src/runtime/runtimeCollector.ts` with normalized runtime result/session types covering method, original path, resolved path, payload, response preview, status, success, latency, auth metadata, AI flag, and timestamp.
- [x] 2.3 Add bounded response serialization and auth-safe metadata shaping so syncable records never include raw bearer tokens or unlimited response bodies.
- [x] 2.4 Add `src/storage/sessionCache.ts` to stage the finalized session payload and sync metadata for post-run handoff.

## 3. Sync Engine And Supabase Provider

- [x] 3.1 Add `src/sync/types.ts` for provider contracts and sync result metadata.
- [x] 3.2 Add `src/sync/syncEngine.ts` to batch runtime results, enforce explicit opt-in, and isolate provider failures from CLI success.
- [x] 3.3 Add `src/sync/supabaseProvider.ts` to upsert `endpoints` rows by `(project_id, method, path)` and insert `endpoint_examples` snapshots.
- [x] 3.4 Enforce latest-N example retention per endpoint and return a dashboard/report URL after successful sync.

## 4. Verification

- [x] 4.1 Add tests covering `send` without `--sync`, `send --sync` post-run behavior, and sync failure warnings that do not fail the CLI run.
- [x] 4.2 Add tests for response truncation, runtime collector record shape, endpoint upsert payload shape, and example retention behavior.
- [x] 4.3 Document the required Supabase tables and env assumptions for the MVP sync workflow.
- [x] 4.4 Run build and targeted send verification after the runtime refactor and Supabase sync integration.
