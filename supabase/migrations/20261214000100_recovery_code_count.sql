-- How many unused Recovery Codes the caller has. The app sends a user with none to the Recovery
-- Codes screen, so nobody stays signed in without a way back in. Only the count leaves the table.
create function public.my_unused_recovery_code_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.recovery_codes
  where user_id = private.require_mfa() and used_at is null
$$;

revoke execute on function public.my_unused_recovery_code_count() from public, anon;
grant execute on function public.my_unused_recovery_code_count() to authenticated;
