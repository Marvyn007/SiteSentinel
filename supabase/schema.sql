create table if not exists public.analysis_sessions (
  id text primary key,
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),
  session jsonb not null
);

create index if not exists analysis_sessions_created_at_idx
  on public.analysis_sessions (created_at desc);
