-- Run once in the Supabase SQL editor. Stores website form submissions; only the server (service key) can read or write.
create table if not exists public.site_submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('contact', 'creator', 'sponsor', 'talib')),
  name text not null,
  email text not null,
  details jsonb not null default '{}'::jsonb,
  country text,
  handled boolean not null default false
);
alter table public.site_submissions enable row level security;
-- No policies: the public (anon) key can't read or write. The Pages Function uses the service role key.
create index if not exists site_submissions_created_idx on public.site_submissions (created_at desc);
