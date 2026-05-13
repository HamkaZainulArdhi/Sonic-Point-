# Session Report Web View

`sonic-point report` publishes one cached local test run and returns a session-specific URL:

```text
https://sider.hackathon.sev-2.com/report/session/:sessionId
```

For MVP, the frontend can read the session data directly from Supabase.

## Session page route

- FE route: `/report/session/:sessionId`
- Canonical web base: `https://sider.hackathon.sev-2.com`

## Supabase tables used by FE

- `report_sessions`
- `report_session_results`

`endpoints` and `endpoint_examples` still exist, but they are not the source of truth for one historical session page.

For a single-query page, you can also expose the optional view:

- `report_session_page`

## FE query shape

Load the session header:

```ts
const { data: session } = await supabase
  .from("report_sessions")
  .select(`
    id,
    project_id,
    project_name,
    started_at,
    finished_at,
    published_at,
    total_tested,
    total_success,
    total_failed,
    total_skipped
  `)
  .eq("id", sessionId)
  .single();
```

Load the session result rows:

```ts
const { data: results } = await supabase
  .from("report_session_results")
  .select(`
    id,
    session_id,
    method,
    path,
    resolved_path,
    payload,
    response_preview,
    status_code,
    success,
    latency,
    auth_used,
    ai_generated,
    tested_at,
    error_message
  `)
  .eq("session_id", sessionId)
  .order("tested_at", { ascending: true });
```

Optional one-query shape via `report_session_page`:

```ts
const { data: page } = await supabase
  .from("report_session_page")
  .select("*")
  .eq("session_id", sessionId)
  .single();
```

## FE page contract

Header summary:

- `project_name`
- `project_id`
- `published_at`
- `total_tested`
- `total_success`
- `total_failed`
- `total_skipped`

Per-result list:

- `method`
- `path`
- `resolved_path`
- `status_code`
- `success`
- `latency`
- `payload`
- `response_preview`
- `auth_used`
- `ai_generated`
- `tested_at`
- `error_message`

## MVP RLS posture

For an internal MVP, FE direct reads can temporarily use:

- disabled RLS on these two tables, or
- permissive read policies for authenticated internal users

For production hardening later, policies should be constrained by project ownership or workspace ownership.
