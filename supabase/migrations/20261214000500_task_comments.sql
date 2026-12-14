-- Task comments (HANDOFF Phase 2, item 4). Editors comment; authors edit and delete their own;
-- Workspace Owners and Admins delete any. Viewers read.

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  project_id uuid not null,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (task_id, project_id) references public.tasks (id, project_id) on delete cascade
);

create index task_comments_task_idx on public.task_comments (task_id, created_at);
create index task_comments_project_idx on public.task_comments (project_id);

create function private.task_comments_set_project()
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

create trigger task_comments_set_project before insert on public.task_comments
  for each row execute function private.task_comments_set_project();
create trigger task_comments_touch before update on public.task_comments
  for each row execute function private.touch_updated_at();

-- Owner or Admin of the Workspace a Project belongs to.
create function private.is_project_workspace_admin(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select private.is_workspace_admin(p.workspace_id) from public.projects p where p.id = p_project_id
  ), false)
$$;

revoke all on function private.task_comments_set_project(), private.is_project_workspace_admin(uuid) from public, anon;
grant execute on function private.is_project_workspace_admin(uuid) to authenticated;

alter table public.task_comments enable row level security;

create policy "task_comments: readable with the Project" on public.task_comments
  for select to authenticated using (private.can_view_project(project_id));
create policy "task_comments: Editors comment as themselves" on public.task_comments
  for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_edit_project(project_id));
create policy "task_comments: authors edit their own" on public.task_comments
  for update to authenticated
  using (author_id = (select auth.uid()) and private.can_edit_project(project_id))
  with check (author_id = (select auth.uid()) and private.can_edit_project(project_id));
create policy "task_comments: authors and Workspace admins delete" on public.task_comments
  for delete to authenticated
  using (
    (author_id = (select auth.uid()) and private.can_edit_project(project_id))
    or private.is_project_workspace_admin(project_id)
  );

-- Start from no privileges: new tables may inherit defaults that would override column grants.
revoke all on public.task_comments from anon, authenticated;
grant select on public.task_comments to authenticated;
grant insert (task_id, body), update (body), delete on public.task_comments to authenticated;
grant all on public.task_comments to service_role;

alter publication supabase_realtime add table public.task_comments;
