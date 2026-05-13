# Supabase Sync MVP

`sonic-point send --sync` keeps endpoint execution local-first and only attempts cloud persistence after local testing finishes.

`report` and `send --sync` both publish directly to the user's Supabase project.
Supabase credential is not expected in the downstream project `.env`.

```bash
sonic-point send --sync
sonic-point report
```

Configure it once in `init`:

```bash
sonic-point init
```

Or, for headless/CI usage, provide CLI-owned env:

- `SONIC_POINT_SUPABASE_URL`
- `SONIC_POINT_SUPABASE_KEY`

## Optional execution environment

- Optional: `SONIC_POINT_PROJECT_ID`
- Optional: `SYNC_MAX_RESPONSE_CHARS`
- Optional: `SYNC_MAX_EXAMPLES_PER_ENDPOINT`

`SONIC_POINT_PROJECT_ID` overrides the derived project identifier. Without it, Sonic Point uses `package.json` name and then falls back to the folder name.

## Required tables

```sql
create table if not exists endpoints (
  id uuid primary key default gen_random_uuid(),
  project_id text not null,
  method text not null,
  path text not null,
  resolved_path text not null,
  latest_payload text,
  latest_response text,
  latest_status text not null,
  success boolean not null default false,
  latency integer not null default 0,
  auth_required boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, method, path)
);

create table if not exists endpoint_examples (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references endpoints(id) on delete cascade,
  payload text,
  response text,
  status_code text not null,
  created_at timestamptz not null default now()
);

create table if not exists report_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id text not null,
  project_name text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  published_at timestamptz not null,
  total_tested integer not null default 0,
  total_success integer not null default 0,
  total_failed integer not null default 0,
  total_skipped integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists report_sessions_project_id_idx
  on report_sessions (project_id);

create table if not exists report_session_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references report_sessions(id) on delete cascade,
  method text not null,
  path text not null,
  resolved_path text not null,
  payload text,
  response_preview text,
  status_code text not null,
  success boolean not null default false,
  latency integer not null default 0,
  auth_used text not null default 'none',
  ai_generated boolean not null default false,
  tested_at timestamptz not null,
  error_message text
);

create index if not exists report_session_results_session_id_idx
  on report_session_results (session_id);
```

## Session report URL

Every successful `sonic-point report` publish now creates a durable session row and returns a session-specific web URL:

```text
https://sider.hackathon.sev-2.com/report/session/:sessionId
```

The frontend MVP can read that page directly from:

- `report_sessions`
- `report_session_results`

If you want a single read for the page, create the optional view in
[`supabase-session-schema.sql`](./supabase-session-schema.sql) and query:

- `report_session_page`

See [session-report.md](./session-report.md) for the FE query contract.

## Behavior

- Sonic Point executes requests locally first.
- Runtime results are collected in memory.
- Summary and response output are rendered locally.
- `report` publishes the cached session afterward and never blocks per-request execution.
- Sync failures are reported as warnings and do not fail the local CLI run.
