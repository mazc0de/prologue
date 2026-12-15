-- Project icons: each Project shows a Lucide glyph so a list of them is easier to scan.
-- NULL means "automatic": the client derives a stable icon from the Project id.
-- The name set lives in the client (src/components/project-icons.ts); unknown names fall back to automatic.

alter table public.projects
  add column icon text check (icon is null or icon ~ '^[a-z0-9-]{1,32}$');

grant update (icon) on public.projects to authenticated;

-- create_project gains p_icon. A new parameter changes the signature, so replace the function.
drop function public.create_project(uuid, text, text, text);

create function public.create_project(
  p_workspace_id uuid,
  p_name text,
  p_description text default '',
  p_repository_url text default null,
  p_icon text default null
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

  insert into public.projects (workspace_id, name, description, repository_url, icon, created_by)
  values (
    p_workspace_id,
    btrim(p_name),
    coalesce(btrim(p_description), ''),
    nullif(btrim(p_repository_url), ''),
    nullif(btrim(p_icon), ''),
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

revoke execute on function public.create_project(uuid, text, text, text, text) from public, anon;
grant execute on function public.create_project(uuid, text, text, text, text) to authenticated;
