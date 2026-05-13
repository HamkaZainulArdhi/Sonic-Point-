create table if not exists report_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id text not null,
  project_name text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  published_at timestamptz not null default now(),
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

create or replace view report_session_page as
select
  s.id as session_id,
  s.project_id,
  s.project_name,
  s.started_at,
  s.finished_at,
  s.published_at,
  s.total_tested,
  s.total_success,
  s.total_failed,
  s.total_skipped,
  coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'session_id', r.session_id,
        'method', r.method,
        'path', r.path,
        'resolved_path', r.resolved_path,
        'payload', r.payload,
        'response_preview', r.response_preview,
        'status_code', r.status_code,
        'success', r.success,
        'latency', r.latency,
        'auth_used', r.auth_used,
        'ai_generated', r.ai_generated,
        'tested_at', r.tested_at,
        'error_message', r.error_message
      )
      order by r.tested_at asc
    ) filter (where r.id is not null),
    '[]'::jsonb
  ) as results
from report_sessions s
left join report_session_results r on r.session_id = s.id
group by
  s.id,
  s.project_id,
  s.project_name,
  s.started_at,
  s.finished_at,
  s.published_at,
  s.total_tested,
  s.total_success,
  s.total_failed,
  s.total_skipped;
