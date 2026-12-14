-- RPCs for actions that touch several tables at once or need a server-side check.
-- All are security definer, so each one checks the caller itself.

create function private.require_mfa()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.has_mfa() then
    raise exception 'An Authenticator Code is required' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

grant execute on function private.require_mfa() to authenticated;

-- ---------------------------------------------------------------------------
-- Workspaces
-- ---------------------------------------------------------------------------

create function public.create_workspace(p_name text)
returns public.workspaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_mfa();
  v_workspace public.workspaces;
begin
  insert into public.workspaces (name) values (btrim(p_name)) returning * into v_workspace;
  insert into public.workspace_members (workspace_id, user_id, role) values (v_workspace.id, v_uid, 'owner');
  update public.profiles set last_workspace_id = v_workspace.id where id = v_uid;
  return v_workspace;
end;
$$;

create function public.transfer_workspace_ownership(p_workspace_id uuid, p_new_owner_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_mfa();
begin
  if private.workspace_role_of(p_workspace_id) is distinct from 'owner' then
    raise exception 'Only the Workspace Owner can transfer ownership' using errcode = '42501';
  end if;
  if p_new_owner_id = v_uid then
    return;
  end if;
  if not exists (
    select 1 from public.workspace_members where workspace_id = p_workspace_id and user_id = p_new_owner_id
  ) then
    raise exception 'The new Owner must be a member of the Workspace' using errcode = '22023';
  end if;
  -- Demote first: the one-owner index allows only one Owner row at a time.
  update public.workspace_members set role = 'admin' where workspace_id = p_workspace_id and user_id = v_uid;
  update public.workspace_members set role = 'owner' where workspace_id = p_workspace_id and user_id = p_new_owner_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------

-- Pending Invitations for the caller, with the Workspace name they cannot otherwise read yet.
create function public.my_invitations()
returns table (
  id uuid,
  workspace_id uuid,
  workspace_name text,
  role public.workspace_role,
  invited_by_name text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.workspace_id, w.name, i.role, p.display_name, i.created_at
  from public.invitations i
  join public.workspaces w on w.id = i.workspace_id
  left join public.profiles p on p.id = i.invited_by
  where i.status = 'pending'
    and private.has_mfa()
    and i.email = (
      select lower(u.email) from auth.users u
      where u.id = (select auth.uid()) and u.email_confirmed_at is not null
    )
  order by i.created_at desc
$$;

-- Accept or decline. The caller's email must match and be confirmed, so nobody can take an
-- Invitation by signing up with someone else's address.
create function public.respond_to_invitation(p_invitation_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_mfa();
  v_email text;
  v_invitation public.invitations;
begin
  select lower(u.email) into v_email
  from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;

  select * into v_invitation
  from public.invitations
  where id = p_invitation_id and status = 'pending'
  for update;

  if v_invitation.id is null or v_email is null or v_invitation.email <> v_email then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;

  update public.invitations
  set status = case when p_accept then 'accepted' else 'declined' end::public.invitation_status,
      responded_at = now()
  where id = v_invitation.id;

  if p_accept then
    insert into public.workspace_members (workspace_id, user_id, role)
    values (v_invitation.workspace_id, v_uid, v_invitation.role)
    on conflict (workspace_id, user_id) do nothing;
    update public.profiles set last_workspace_id = v_invitation.workspace_id where id = v_uid;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------

create function public.create_project(
  p_workspace_id uuid,
  p_name text,
  p_description text default '',
  p_repository_url text default null
)
returns public.projects
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_mfa();
  v_project public.projects;
begin
  if not private.is_workspace_admin(p_workspace_id) then
    raise exception 'Only Workspace Owners and Admins can create Projects' using errcode = '42501';
  end if;

  insert into public.projects (workspace_id, name, description, repository_url, created_by)
  values (
    p_workspace_id,
    btrim(p_name),
    coalesce(btrim(p_description), ''),
    nullif(btrim(p_repository_url), ''),
    v_uid
  )
  returning * into v_project;

  -- The creator becomes an Editor.
  insert into public.project_members (project_id, workspace_id, user_id, role)
  values (v_project.id, p_workspace_id, v_uid, 'editor');

  -- Default Board: To Do → In Progress → Review → Done, with Done as the Done Column.
  insert into public.board_columns (project_id, name, position, is_done)
  values
    (v_project.id, 'To Do', 1, false),
    (v_project.id, 'In Progress', 2, false),
    (v_project.id, 'Review', 3, false),
    (v_project.id, 'Done', 4, true);

  return v_project;
end;
$$;

-- Hard delete, no trash. The caller must type the Project name to confirm.
create function public.delete_project(p_project_id uuid, p_confirm_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project public.projects;
begin
  perform private.require_mfa();
  select * into v_project from public.projects where id = p_project_id;
  if v_project.id is null or not private.is_workspace_admin(v_project.workspace_id) then
    raise exception 'Only Workspace Owners and Admins can delete Projects' using errcode = '42501';
  end if;
  if p_confirm_name is distinct from v_project.name then
    raise exception 'Type the Project name to confirm' using errcode = '22023';
  end if;
  delete from public.projects where id = p_project_id;
end;
$$;

-- The caller's effective Project Role ('editor', 'viewer' or null). Used by the UI to show or hide
-- write actions, and by Edge Functions so they apply the same rule as RLS.
create function public.my_project_role(p_project_id uuid)
returns public.project_role
language sql
stable
set search_path = ''
as $$
  select private.project_role_of(p_project_id)
$$;

grant execute on function
  public.my_project_role(uuid),
  public.create_workspace(text),
  public.transfer_workspace_ownership(uuid, uuid),
  public.my_invitations(),
  public.respond_to_invitation(uuid, boolean),
  public.create_project(uuid, text, text, text),
  public.delete_project(uuid, text)
to authenticated;

-- Functions are executable by PUBLIC by default, and Supabase also grants anon: take that back.
revoke execute on all functions in schema public from public, anon;
