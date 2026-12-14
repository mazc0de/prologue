-- Helpers only Edge Functions (service role) may call.

-- Ends every session of a user (refresh tokens go with them). Access tokens already issued expire
-- on their own, within jwt_expiry.
create function public.end_user_sessions(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.sessions where user_id = p_user_id
$$;

revoke execute on function public.end_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.end_user_sessions(uuid) to service_role;

-- Edge Functions run as service_role. Grant explicitly so they keep working when the project has
-- "automatically expose new tables" turned off (no default privileges on public).
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
