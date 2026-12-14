-- Access helpers and Row Level Security.
-- Every rule requires an aal2 session: Prologue cannot be used without a linked authenticator (ADR 0002).
-- Workspace Owners and Admins act as Editors on every Project in their Workspace (ADR 0001).

-- ---------------------------------------------------------------------------
-- Helpers (private schema: not exposed through the API)
-- ---------------------------------------------------------------------------

grant usage on schema private to authenticated;

create function private.has_mfa()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
$$;

create function private.workspace_role_of(p_workspace_id uuid)
returns public.workspace_role
language sql
stable
security definer
set search_path = ''
as $$
  select wm.role
  from public.workspace_members wm
  where wm.workspace_id = p_workspace_id
    and wm.user_id = (select auth.uid())
    and private.has_mfa()
$$;

create function private.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.workspace_role_of(p_workspace_id) is not null
$$;

create function private.is_workspace_admin(p_workspace_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(private.workspace_role_of(p_workspace_id) in ('owner', 'admin'), false)
$$;

-- The caller's effective Project Role: 'editor' for Workspace Owners and Admins,
-- their Project Member role otherwise, null when they cannot see the Project.
create function private.project_role_of(p_project_id uuid)
returns public.project_role
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when wm.role in ('owner', 'admin') then 'editor'::public.project_role
           else pm.role
         end
  from public.projects p
  join public.workspace_members wm
    on wm.workspace_id = p.workspace_id and wm.user_id = (select auth.uid())
  left join public.project_members pm
    on pm.project_id = p.id and pm.user_id = (select auth.uid())
  where p.id = p_project_id
    and private.has_mfa()
$$;

create function private.can_view_project(p_project_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.project_role_of(p_project_id) is not null
$$;

create function private.can_edit_project(p_project_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(private.project_role_of(p_project_id) = 'editor', false)
$$;

create function private.shares_workspace_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_mfa() and exists (
    select 1
    from public.workspace_members mine
    join public.workspace_members theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  )
$$;

create function private.my_email()
returns text
language sql
stable
set search_path = ''
as $$
  select lower((select auth.jwt() ->> 'email'))
$$;

revoke all on all functions in schema private from public, anon;
grant execute on function
  private.has_mfa(),
  private.workspace_role_of(uuid),
  private.is_workspace_member(uuid),
  private.is_workspace_admin(uuid),
  private.project_role_of(uuid),
  private.can_view_project(uuid),
  private.can_edit_project(uuid),
  private.shares_workspace_with(uuid),
  private.my_email()
to authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges: nothing for anon; column-level grants for authenticated.
-- Supabase grants everything by default, so start from zero.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

grant select on
  public.profiles, public.workspaces, public.workspace_members, public.invitations,
  public.projects, public.project_members, public.branches, public.quick_links,
  public.credentials, public.credential_fields, public.envs, public.env_access_logs,
  public.board_columns, public.labels, public.tasks, public.task_labels
to authenticated;

grant update (display_name, last_workspace_id) on public.profiles to authenticated;
grant update (name), delete on public.workspaces to authenticated;
grant update (role), delete on public.workspace_members to authenticated;
grant insert (workspace_id, email, role, invited_by), update (status) on public.invitations to authenticated;
grant update (name, description, repository_url, status) on public.projects to authenticated;
grant insert (project_id, user_id, role), update (role), delete on public.project_members to authenticated;
grant insert (project_id, name, description, position), update (name, description, position), delete on public.branches to authenticated;
grant insert (project_id, name, description, url, position), update (name, description, url, position), delete on public.quick_links to authenticated;
grant insert (project_id, label, position), update (label, position), delete on public.credentials to authenticated;
grant insert (credential_id, name, value, is_secret, position), update (name, value, is_secret, position), delete on public.credential_fields to authenticated;
grant update (name), delete on public.envs to authenticated;
grant insert (project_id, name, position, is_done), update (name, position, is_done), delete on public.board_columns to authenticated;
grant insert (project_id, name, color), update (name, color), delete on public.labels to authenticated;
grant insert (project_id, column_id, title, description, assignee_id, priority, due_date, position),
      update (column_id, title, description, assignee_id, priority, due_date, position),
      delete on public.tasks to authenticated;
grant insert (task_id, label_id), delete on public.task_labels to authenticated;
-- env_secrets, recovery_codes, authenticator_code_uses: no grants. Edge Functions use the service role.

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.branches enable row level security;
alter table public.quick_links enable row level security;
alter table public.credentials enable row level security;
alter table public.credential_fields enable row level security;
alter table public.envs enable row level security;
alter table public.env_secrets enable row level security;
alter table public.env_access_logs enable row level security;
alter table public.board_columns enable row level security;
alter table public.labels enable row level security;
alter table public.tasks enable row level security;
alter table public.task_labels enable row level security;
alter table public.recovery_codes enable row level security;
alter table public.authenticator_code_uses enable row level security;

-- profiles: yourself (even before MFA, to finish sign-up), and people you share a Workspace with.
create policy "profiles: read self and Workspace peers" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_workspace_with(id));

create policy "profiles: update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and private.has_mfa())
  with check (
    id = (select auth.uid())
    and (last_workspace_id is null or private.is_workspace_member(last_workspace_id))
  );

-- workspaces: created through create_workspace().
create policy "workspaces: members read" on public.workspaces
  for select to authenticated using (private.is_workspace_member(id));

create policy "workspaces: Owner and Admins rename" on public.workspaces
  for update to authenticated
  using (private.is_workspace_admin(id)) with check (private.is_workspace_admin(id));

create policy "workspaces: Owner deletes" on public.workspaces
  for delete to authenticated using (private.workspace_role_of(id) = 'owner');

-- workspace_members: joined through respond_to_invitation(); the Owner row only changes
-- through transfer_workspace_ownership().
create policy "workspace_members: members read" on public.workspace_members
  for select to authenticated using (private.is_workspace_member(workspace_id));

create policy "workspace_members: Owner and Admins change roles" on public.workspace_members
  for update to authenticated
  using (private.is_workspace_admin(workspace_id) and role <> 'owner')
  with check (private.is_workspace_admin(workspace_id) and role <> 'owner');

create policy "workspace_members: remove or leave" on public.workspace_members
  for delete to authenticated
  using (
    role <> 'owner'
    and (
      private.is_workspace_admin(workspace_id)
      or (user_id = (select auth.uid()) and private.has_mfa())
    )
  );

-- invitations: Owners and Admins invite and revoke; the invitee sees their own.
create policy "invitations: admins and invitee read" on public.invitations
  for select to authenticated
  using (
    private.is_workspace_admin(workspace_id)
    or (email = private.my_email() and private.has_mfa())
  );

create policy "invitations: Owner and Admins invite" on public.invitations
  for insert to authenticated
  with check (
    private.is_workspace_admin(workspace_id)
    and status = 'pending'
    and invited_by = (select auth.uid())
  );

create policy "invitations: Owner and Admins revoke" on public.invitations
  for update to authenticated
  using (private.is_workspace_admin(workspace_id) and status = 'pending')
  with check (status = 'revoked');

-- projects: created through create_project(), deleted through delete_project().
create policy "projects: Project Members and admins read" on public.projects
  for select to authenticated using (private.can_view_project(id));

create policy "projects: Editors update" on public.projects
  for update to authenticated
  using (private.can_edit_project(id)) with check (private.can_edit_project(id));

-- project_members: Owners and Admins add people to Projects.
create policy "project_members: readable with the Project" on public.project_members
  for select to authenticated using (private.can_view_project(project_id));

create policy "project_members: Owner and Admins add" on public.project_members
  for insert to authenticated with check (private.is_workspace_admin(workspace_id));

create policy "project_members: Owner and Admins change roles" on public.project_members
  for update to authenticated
  using (private.is_workspace_admin(workspace_id)) with check (private.is_workspace_admin(workspace_id));

create policy "project_members: Owner and Admins remove" on public.project_members
  for delete to authenticated using (private.is_workspace_admin(workspace_id));

-- Project content: everyone on the Project reads, Editors write.
do $$
declare
  t text;
begin
  foreach t in array array['branches', 'quick_links', 'credentials', 'board_columns', 'labels', 'tasks', 'task_labels']
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.can_view_project(project_id))',
      t || ': readable with the Project', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (private.can_edit_project(project_id))',
      t || ': Editors insert', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id))',
      t || ': Editors update', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (private.can_edit_project(project_id))',
      t || ': Editors delete', t);
  end loop;
end;
$$;

-- credential_fields: secret fields are invisible to Viewers, not just masked.
create policy "credential_fields: Viewers read non-secret, Editors read all" on public.credential_fields
  for select to authenticated
  using (private.can_view_project(project_id) and (not is_secret or private.can_edit_project(project_id)));

create policy "credential_fields: Editors insert" on public.credential_fields
  for insert to authenticated with check (private.can_edit_project(project_id));

create policy "credential_fields: Editors update" on public.credential_fields
  for update to authenticated
  using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id));

create policy "credential_fields: Editors delete" on public.credential_fields
  for delete to authenticated using (private.can_edit_project(project_id));

-- envs: name and variable count are readable with the Project; contents only via Edge Functions.
create policy "envs: readable with the Project" on public.envs
  for select to authenticated using (private.can_view_project(project_id));

create policy "envs: Editors rename" on public.envs
  for update to authenticated
  using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id));

create policy "envs: Editors delete" on public.envs
  for delete to authenticated using (private.can_edit_project(project_id));

-- env_access_logs: Workspace Owners and Admins only. Written by Edge Functions.
create policy "env_access_logs: Owner and Admins read" on public.env_access_logs
  for select to authenticated using (private.is_workspace_admin(workspace_id));

-- env_secrets, recovery_codes, authenticator_code_uses: RLS on, no policies, no grants.

-- ---------------------------------------------------------------------------
-- Realtime: the Board updates live (RLS applies to postgres_changes).
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.tasks, public.board_columns, public.labels, public.task_labels;
