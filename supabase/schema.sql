create extension if not exists pgcrypto;

create table if not exists public.analysis_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  job_description text not null,
  skills text not null,
  resume_text text not null,
  analysis jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.analysis_history
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'analysis_history'
      and column_name = 'session_id'
  ) then
    alter table public.analysis_history
      alter column session_id drop not null;
  end if;
end
$$;

create index if not exists analysis_history_user_created_idx
  on public.analysis_history (user_id, created_at desc);

alter table public.analysis_history enable row level security;

drop policy if exists "Users can read own history" on public.analysis_history;

create policy "Users can read own history"
  on public.analysis_history
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own history" on public.analysis_history;

create policy "Users can insert own history"
  on public.analysis_history
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own history" on public.analysis_history;

create policy "Users can delete own history"
  on public.analysis_history
  for delete
  to authenticated
  using (auth.uid() = user_id);
