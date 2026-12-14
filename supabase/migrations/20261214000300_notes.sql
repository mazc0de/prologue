-- Notes (HANDOFF Phase 2, item 2): Markdown pages a Project keeps, such as runbooks and decisions.

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null default '' check (char_length(body) <= 100000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notes_project_idx on public.notes (project_id, updated_at desc);

-- Who last saved a Note comes from the session, never from the client.
create function private.stamp_note()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

revoke all on function private.stamp_note() from public, anon;

create trigger notes_stamp before update on public.notes
  for each row execute function private.stamp_note();

alter table public.notes enable row level security;

create policy "notes: readable with the Project" on public.notes
  for select to authenticated using (private.can_view_project(project_id));
create policy "notes: Editors insert" on public.notes
  for insert to authenticated with check (private.can_edit_project(project_id));
create policy "notes: Editors update" on public.notes
  for update to authenticated
  using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id));
create policy "notes: Editors delete" on public.notes
  for delete to authenticated using (private.can_edit_project(project_id));

-- Start from no privileges: new tables may inherit defaults that would override column grants.
revoke all on public.notes from anon, authenticated;
grant select on public.notes to authenticated;
grant insert (project_id, title, body), update (title, body), delete on public.notes to authenticated;
grant all on public.notes to service_role;
