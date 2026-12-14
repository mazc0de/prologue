-- Notes access. Run with: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000b1', 'n-editor@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000b2', 'n-editor2@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000b3', 'n-viewer@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000b4', 'n-member@acme.test', now());
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-0000000000b1', 'Notes Inc');
insert into public.workspace_members (workspace_id, user_id, role)
  select '10000000-0000-0000-0000-0000000000b1', id, 'member' from auth.users where email like 'n-%@acme.test';
insert into public.projects (id, workspace_id, name) values
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'App');
insert into public.project_members (project_id, user_id, role) values
  ('20000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b1', 'editor'),
  ('20000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'editor'),
  ('20000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b3', 'viewer');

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

select pg_temp.act_as('n-editor@acme.test');
select lives_ok(
  $$ insert into public.notes (project_id, title, body) values ('20000000-0000-0000-0000-0000000000b1', 'Runbook', 'Restart the worker') $$,
  'Editor writes a Note');
select throws_ok(
  $$ insert into public.notes (project_id, title, updated_by) values
       ('20000000-0000-0000-0000-0000000000b1', 'Forged', '00000000-0000-0000-0000-0000000000b3') $$,
  '42501', null, 'Clients cannot set who saved a Note');

select pg_temp.act_as('n-editor2@acme.test');
update public.notes set body = 'Restart the worker, then the queue';
select is((select updated_by from public.notes), '00000000-0000-0000-0000-0000000000b2'::uuid,
  'Saving a Note records who saved it');
select is((select created_by from public.notes), '00000000-0000-0000-0000-0000000000b1'::uuid,
  'The Note keeps who wrote it');

select pg_temp.act_as('n-viewer@acme.test');
select is((select count(*) from public.notes), 1::bigint, 'Viewer reads Notes');
update public.notes set title = 'hacked';
select is((select count(*) from public.notes where title = 'hacked'), 0::bigint, 'Viewer cannot change a Note');

select pg_temp.act_as('n-member@acme.test');
select is((select count(*) from public.notes), 0::bigint, 'A Workspace member outside the Project sees no Notes');

select * from finish();
rollback;
