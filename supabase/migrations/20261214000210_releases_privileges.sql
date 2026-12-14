-- New tables may inherit default privileges (all, for anon and authenticated), which would
-- override the column grants in 20261214000200. Reset releases to exactly what the app needs.

revoke all on public.releases from anon, authenticated;
grant select on public.releases to authenticated;
grant insert (project_id, version, target, released_on, notes),
      update (version, target, released_on, notes),
      delete on public.releases to authenticated;
