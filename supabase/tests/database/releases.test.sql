-- Release log access. Run with: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'r-editor@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'r-viewer@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'r-member@acme.test', now());
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-0000000000a1', 'Releases Inc');
insert into public.workspace_members (workspace_id, user_id, role) values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'member'),
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'member'),
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'member');
insert into public.projects (id, workspace_id, name) values
  ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000a1', 'App');
insert into public.project_members (project_id, user_id, role) values
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'editor'),
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'viewer');

create function pg_temp.act_as(p_email text)
returns void
language plpgsql
as $$
declare
  v_id uuid;
begin
  reset role;
  select id into v_id from auth.users where email = p_email;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'aal', 'aal2', 'email', p_email)::text, true);
  set local role authenticated;
end;
$$;

select pg_temp.act_as('r-editor@acme.test');
select lives_ok(
  $$ insert into public.releases (project_id, version, target) values ('20000000-0000-0000-0000-0000000000a1', '1.4.0', 'Production') $$,
  'Editor logs a Release');
select throws_ok(
  $$ insert into public.releases (project_id, version, target, created_by) values
       ('20000000-0000-0000-0000-0000000000a1', '1.4.1', 'Production', '00000000-0000-0000-0000-0000000000a2') $$,
  '42501', null, 'Clients cannot set who logged a Release');
select is((select created_by from public.releases limit 1), '00000000-0000-0000-0000-0000000000a1'::uuid,
  'The Release records who logged it');

select pg_temp.act_as('r-viewer@acme.test');
select is((select count(*) from public.releases), 1::bigint, 'Viewer reads the Release log');
select throws_ok(
  $$ insert into public.releases (project_id, version, target) values ('20000000-0000-0000-0000-0000000000a1', '9.9.9', 'Production') $$,
  '42501', null, 'Viewer cannot log a Release');
update public.releases set version = 'hacked';
select is((select count(*) from public.releases where version = 'hacked'), 0::bigint, 'Viewer cannot change a Release');

select pg_temp.act_as('r-member@acme.test');
select throws_ok(
  $$ insert into public.releases (project_id, version, target) values ('20000000-0000-0000-0000-0000000000a1', '6.6.6', 'Production') $$,
  '42501', null, 'A Workspace member outside the Project cannot log a Release');
select is((select count(*) from public.releases), 0::bigint, 'A Workspace member outside the Project sees no Releases');

select * from finish();
rollback;
