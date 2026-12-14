-- Prologue core schema. Vocabulary follows GLOSSARY.md; access model follows docs/adr/0001 and 0002.

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.workspace_role as enum ('owner', 'admin', 'member');
create type public.project_role as enum ('editor', 'viewer');
create type public.project_status as enum ('active', 'inactive');
create type public.invitation_status as enum ('pending', 'accepted', 'declined', 'revoked');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.env_access_action as enum ('reveal', 'copy', 'update');

-- ---------------------------------------------------------------------------
-- Shared trigger functions
-- ---------------------------------------------------------------------------

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- People and Workspaces
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique check (email = lower(email)),
  display_name text not null default '' check (char_length(display_name) <= 80),
  last_workspace_id uuid,
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_last_workspace_fk
  foreign key (last_workspace_id) references public.workspaces (id) on delete set null;

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.workspace_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- A Workspace has exactly one Owner. RPCs create and transfer it; RLS never lets clients touch it.
create unique index workspace_members_one_owner on public.workspace_members (workspace_id) where role = 'owner';
create index workspace_members_user_idx on public.workspace_members (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  role public.workspace_role not null default 'member' check (role <> 'owner'),
  status public.invitation_status not null default 'pending',
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create unique index invitations_one_pending on public.invitations (workspace_id, email) where status = 'pending';
create index invitations_pending_email_idx on public.invitations (email) where status = 'pending';

-- Keep profiles in step with auth.users.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, lower(new.email), split_part(lower(new.email), '@', 1));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  repository_url text check (repository_url is null or repository_url ~* '^https?://'),
  status public.project_status not null default 'active',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id)
);

create index projects_workspace_idx on public.projects (workspace_id);
create trigger projects_touch before update on public.projects
  for each row execute function private.touch_updated_at();

create table public.project_members (
  project_id uuid not null,
  workspace_id uuid not null,
  user_id uuid not null,
  role public.project_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (project_id, user_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  -- Only Workspace members can be Project Members; leaving the Workspace removes them from its Projects.
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade
);

create index project_members_user_idx on public.project_members (user_id);

-- Derive workspace_id from the Project so clients cannot point a membership at another Workspace.
create function private.project_members_set_workspace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.workspace_id into new.workspace_id from public.projects p where p.id = new.project_id;
  return new;
end;
$$;

create trigger project_members_set_workspace before insert on public.project_members
  for each row execute function private.project_members_set_workspace();

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 500),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table public.quick_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  url text not null check (url ~* '^https?://'),
  position double precision not null default 0,
  created_at timestamptz not null default now()
);

create index quick_links_project_idx on public.quick_links (project_id);

-- ---------------------------------------------------------------------------
-- Credentials: a free label plus named fields; secret fields are hidden from Viewers.
-- ---------------------------------------------------------------------------

create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, project_id)
);

create index credentials_project_idx on public.credentials (project_id);
create trigger credentials_touch before update on public.credentials
  for each row execute function private.touch_updated_at();

create table public.credential_fields (
  id uuid primary key default gen_random_uuid(),
  credential_id uuid not null,
  project_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  value text not null default '' check (char_length(value) <= 2000),
  is_secret boolean not null default false,
  position double precision not null default 0,
  foreign key (credential_id, project_id) references public.credentials (id, project_id) on delete cascade
);

create index credential_fields_credential_idx on public.credential_fields (credential_id);
create index credential_fields_project_idx on public.credential_fields (project_id);

create function private.credential_fields_set_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select c.project_id into new.project_id from public.credentials c where c.id = new.credential_id;
  return new;
end;
$$;

create trigger credential_fields_set_project before insert on public.credential_fields
  for each row execute function private.credential_fields_set_project();

-- ---------------------------------------------------------------------------
-- Envs: metadata is readable by Project Members; contents live encrypted in env_secrets,
-- which only Edge Functions (service role) can touch. See docs/adr/0002.
-- ---------------------------------------------------------------------------

create table public.envs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  variable_count integer not null default 0 check (variable_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  unique (project_id, name)
);

create trigger envs_touch before update on public.envs
  for each row execute function private.touch_updated_at();

create table public.env_secrets (
  env_id uuid primary key references public.envs (id) on delete cascade,
  ciphertext bytea not null,
  iv bytea not null,
  key_version smallint not null default 1,
  updated_at timestamptz not null default now()
);

create table public.env_access_logs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  env_id uuid references public.envs (id) on delete set null,
  user_id uuid references public.profiles (id) on delete set null,
  -- Snapshots, so the log still reads after a Project or Env is deleted.
  project_name text not null,
  env_name text not null,
  user_email text not null,
  action public.env_access_action not null,
  created_at timestamptz not null default now()
);

create index env_access_logs_workspace_idx on public.env_access_logs (workspace_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Board: one per Project, implicit. Columns, Tasks, Labels.
-- ---------------------------------------------------------------------------

create table public.board_columns (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  position double precision not null default 0,
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, project_id)
);

create index board_columns_project_idx on public.board_columns (project_id);
create unique index board_columns_one_done on public.board_columns (project_id) where is_done;

create table public.labels (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null default '#55605a' check (color ~* '^#[0-9a-f]{6}$'),
  unique (project_id, name),
  unique (id, project_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  column_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 20000),
  assignee_id uuid,
  priority public.task_priority not null default 'medium',
  due_date date,
  position double precision not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, project_id),
  -- A Task stays on its own Project's Board; a Column with Tasks cannot be deleted.
  foreign key (column_id, project_id) references public.board_columns (id, project_id) on delete restrict,
  -- The Assignee must be a Project Member; removing them clears the Assignee.
  foreign key (project_id, assignee_id) references public.project_members (project_id, user_id) on delete set null (assignee_id)
);

create index tasks_project_idx on public.tasks (project_id);
create index tasks_column_idx on public.tasks (column_id, position);
create trigger tasks_touch before update on public.tasks
  for each row execute function private.touch_updated_at();

create table public.task_labels (
  task_id uuid not null,
  label_id uuid not null,
  project_id uuid not null,
  primary key (task_id, label_id),
  foreign key (task_id, project_id) references public.tasks (id, project_id) on delete cascade,
  foreign key (label_id, project_id) references public.labels (id, project_id) on delete cascade
);

create index task_labels_project_idx on public.task_labels (project_id);

create function private.task_labels_set_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select t.project_id into new.project_id from public.tasks t where t.id = new.task_id;
  return new;
end;
$$;

create trigger task_labels_set_project before insert on public.task_labels
  for each row execute function private.task_labels_set_project();

-- ---------------------------------------------------------------------------
-- Auth support, managed only by Edge Functions.
-- ---------------------------------------------------------------------------

create table public.recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, code_hash)
);

-- Replay guard: an Authenticator Code is accepted for an Env reveal only once.
create table public.authenticator_code_uses (
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  used_at timestamptz not null default now(),
  primary key (user_id, code_hash)
);
