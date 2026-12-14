-- Release log (HANDOFF Phase 2, item 1): which version of a Project runs where, with notes.

create table public.releases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  version text not null check (char_length(btrim(version)) between 1 and 60),
  -- Where it runs: "Production", "Staging", "Play Store". Free text; the UI suggests earlier targets.
  target text not null check (char_length(btrim(target)) between 1 and 60),
  released_on date not null default current_date,
  notes text not null default '' check (char_length(notes) <= 20000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index releases_project_idx on public.releases (project_id, released_on desc, created_at desc);
create trigger releases_touch before update on public.releases
  for each row execute function private.touch_updated_at();

alter table public.releases enable row level security;

create policy "releases: readable with the Project" on public.releases
  for select to authenticated using (private.can_view_project(project_id));
create policy "releases: Editors insert" on public.releases
  for insert to authenticated with check (private.can_edit_project(project_id));
create policy "releases: Editors update" on public.releases
  for update to authenticated
  using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id));
create policy "releases: Editors delete" on public.releases
  for delete to authenticated using (private.can_edit_project(project_id));

grant select on public.releases to authenticated;
grant insert (project_id, version, target, released_on, notes),
      update (version, target, released_on, notes),
      delete on public.releases to authenticated;
grant all on public.releases to service_role;
