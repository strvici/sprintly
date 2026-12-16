-- Sprintly – Datenbankschema für Supabase
-- Im Supabase-Dashboard: SQL Editor -> New query -> alles einfügen -> Run

create table if not exists public.projects (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#5b5bd6',
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table if not exists public.sprints (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  status text not null default 'planned' check (status in ('planned','active','closed')),
  closed_at timestamptz,
  report jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date date,
  due_time text,
  sprint_id uuid,
  project_id uuid,
  parent_id uuid,
  tags text[] not null default '{}',
  recurrence text,
  position double precision not null default 0,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create index if not exists tasks_sync_idx on public.tasks (user_id, synced_at);
create index if not exists projects_sync_idx on public.projects (user_id, synced_at);
create index if not exists sprints_sync_idx on public.sprints (user_id, synced_at);

-- Server-Zeitstempel für den Sync-Cursor + "Last write wins":
-- Eine ältere Änderung (z. B. von einem lange offline gewesenen Gerät) überschreibt keine neuere.
create or replace function public.sprintly_touch() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists touch_tasks on public.tasks;
create trigger touch_tasks before insert or update on public.tasks for each row execute function public.sprintly_touch();
drop trigger if exists touch_projects on public.projects;
create trigger touch_projects before insert or update on public.projects for each row execute function public.sprintly_touch();
drop trigger if exists touch_sprints on public.sprints;
create trigger touch_sprints before insert or update on public.sprints for each row execute function public.sprintly_touch();

-- Row Level Security: jeder sieht nur seine eigenen Daten
alter table public.tasks enable row level security;
alter table public.projects enable row level security;
alter table public.sprints enable row level security;

drop policy if exists own_tasks on public.tasks;
create policy own_tasks on public.tasks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists own_projects on public.projects;
create policy own_projects on public.projects for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists own_sprints on public.sprints;
create policy own_sprints on public.sprints for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Realtime für sofortige Updates auf anderen Geräten
do $$ begin
  alter publication supabase_realtime add table public.tasks;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.projects;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.sprints;
exception when duplicate_object then null; end $$;
