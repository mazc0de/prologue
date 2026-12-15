-- Access rules from HANDOFF.md and docs/adr/0001, 0002. Run with: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres, bypassing RLS)
-- ---------------------------------------------------------------------------
-- Workspace "Acme": owner, admin, editor, viewer, member (no Projects).
-- Project "Portal": editor = Editor, viewer = Viewer. Project "Gateway": nobody added.
-- Workspace "Other": outsider is its Owner, with Project "Elsewhere".

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@acme.test', now()),
  ('00000000-0000-0000-0000-00000000000b', 'admin@acme.test', now()),
  ('00000000-0000-0000-0000-00000000000c', 'editor@acme.test', now()),
  ('00000000-0000-0000-0000-00000000000d', 'viewer@acme.test', now()),
  ('00000000-0000-0000-0000-00000000000e', 'member@acme.test', now()),
  ('00000000-0000-0000-0000-00000000000f', 'outsider@other.test', now()),
  ('00000000-0000-0000-0000-000000000010', 'invitee@acme.test', now()),
  ('00000000-0000-0000-0000-000000000011', 'squatter@acme.test', null);

insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Acme'),
  ('10000000-0000-0000-0000-000000000002', 'Other');

insert into public.workspace_members (workspace_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'admin'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'member'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'member'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000e', 'member'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000f', 'owner');

insert into public.projects (id, workspace_id, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Portal'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Gateway'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Elsewhere');

insert into public.project_members (project_id, user_id, role) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'editor'),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'viewer');

insert into public.board_columns (id, project_id, name, position, is_done) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'To Do', 1, false),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Done', 2, true),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'To Do', 1, false);

insert into public.tasks (project_id, column_id, title) values
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Portal task'),
  ('20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', 'Gateway task');

insert into public.credentials (id, project_id, label) values
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Staging, Merchant A');

insert into public.credential_fields (credential_id, name, value, is_secret) values
  ('40000000-0000-0000-0000-000000000001', 'Username', 'merchant-a', false),
  ('40000000-0000-0000-0000-000000000001', 'Password', 'hunter2', true);

insert into public.envs (id, project_id, name, variable_count) values
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Staging', 3);

insert into public.env_secrets (env_id, ciphertext, iv) values
  ('50000000-0000-0000-0000-000000000001', '\x00', '\x00');

insert into public.env_access_logs (workspace_id, project_id, env_id, user_id, project_name, env_name, user_email, action) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-00000000000c', 'Portal', 'Staging', 'editor@acme.test', 'reveal');

insert into public.invitations (id, workspace_id, email, invited_by) values
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'invitee@acme.test', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'squatter@acme.test', '00000000-0000-0000-0000-00000000000a');

-- Act as a user. aal2 means they entered an Authenticator Code at sign-in.
create function pg_temp.act_as(p_email text, p_aal text default 'aal2')
returns void
language plpgsql
as $$
declare
  v_id uuid;
begin
  reset role;
  select id into v_id from auth.users where email = p_email;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated', 'aal', p_aal, 'email', p_email)::text, true);
  set local role authenticated;
end;
$$;

-- ---------------------------------------------------------------------------
-- No authenticator, no data
-- ---------------------------------------------------------------------------

select pg_temp.act_as('editor@acme.test', 'aal1');
select is((select count(*) from public.projects), 0::bigint, 'aal1 session sees no Projects');
select is((select count(*) from public.workspaces), 0::bigint, 'aal1 session sees no Workspaces');
select throws_ok($$ select public.create_workspace('Sneaky') $$, '42501', null, 'aal1 session cannot create a Workspace');

-- ---------------------------------------------------------------------------
-- Visibility: Member sees only the Projects they were added to
-- ---------------------------------------------------------------------------

select pg_temp.act_as('editor@acme.test');
select results_eq($$ select name from public.projects order by name $$, array['Portal'], 'Editor sees only their Project');
select is((select count(*) from public.tasks), 1::bigint, 'Editor sees only their Project''s Tasks');

select pg_temp.act_as('member@acme.test');
select is((select count(*) from public.projects), 0::bigint, 'Member without Projects sees none');
select is((select count(*) from public.workspaces), 1::bigint, 'Member still sees their Workspace');

select pg_temp.act_as('admin@acme.test');
select results_eq($$ select name from public.projects order by name $$, array['Gateway', 'Portal'], 'Admin sees every Project in the Workspace');

select pg_temp.act_as('owner@acme.test');
select is((select count(*) from public.projects), 2::bigint, 'Owner sees every Project in the Workspace');

select pg_temp.act_as('outsider@other.test');
select results_eq($$ select name from public.projects $$, array['Elsewhere'], 'Outsider sees nothing of another Workspace');
select is((select count(*) from public.profiles where email like '%@acme.test'), 0::bigint, 'Outsider cannot read Acme profiles');

-- ---------------------------------------------------------------------------
-- Viewers are read-only and never see secrets
-- ---------------------------------------------------------------------------

select pg_temp.act_as('viewer@acme.test');
select is((select count(*) from public.tasks), 1::bigint, 'Viewer reads the Board');
select throws_ok(
  $$ insert into public.tasks (project_id, column_id, title) values
     ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Nope') $$,
  '42501', null, 'Viewer cannot create a Task');
select throws_ok(
  $$ insert into public.branches (project_id, name) values ('20000000-0000-0000-0000-000000000001', 'hotfix') $$,
  '42501', null, 'Viewer cannot add a Branch');
update public.tasks set column_id = '30000000-0000-0000-0000-000000000002' where title = 'Portal task';
select results_eq($$ select name from public.credential_fields order by name $$, array['Username'],
  'Viewer sees non-secret Credential fields only');
select is((select count(*) from public.envs), 1::bigint, 'Viewer sees the Env name and count');
select throws_ok($$ select * from public.env_secrets $$, '42501', null, 'Viewer cannot read Env contents');

select pg_temp.act_as('owner@acme.test');
select is((select column_id from public.tasks where title = 'Portal task'), '30000000-0000-0000-0000-000000000001'::uuid,
  'Viewer''s attempt to move a Task changed nothing');

-- ---------------------------------------------------------------------------
-- Editors write Project content
-- ---------------------------------------------------------------------------

select pg_temp.act_as('editor@acme.test');
select lives_ok(
  $$ insert into public.branches (project_id, name, description) values
     ('20000000-0000-0000-0000-000000000001', 'main', 'Production, protected') $$,
  'Editor adds a Branch');
select lives_ok(
  $$ update public.tasks set column_id = '30000000-0000-0000-0000-000000000002' where title = 'Portal task' $$,
  'Editor moves a Task');
select results_eq($$ select name from public.credential_fields order by name $$, array['Password', 'Username'],
  'Editor sees secret Credential fields');
select throws_ok($$ select * from public.env_secrets $$, '42501', null, 'Editor cannot read Env ciphertext directly');
select is((select count(*) from public.env_access_logs), 0::bigint, 'Editor cannot read the Env Access Log');
select throws_ok(
  $$ insert into public.project_members (project_id, user_id, role) values
     ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000e', 'viewer') $$,
  '42501', null, 'Editor cannot add Project Members');
select throws_ok(
  $$ select public.create_project('10000000-0000-0000-0000-000000000001', 'Side project') $$,
  '42501', null, 'Workspace Member cannot create a Project');

-- ---------------------------------------------------------------------------
-- Owners and Admins
-- ---------------------------------------------------------------------------

select pg_temp.act_as('admin@acme.test');
select is((select count(*) from public.env_access_logs), 1::bigint, 'Admin reads the Env Access Log');
select lives_ok(
  $$ insert into public.project_members (project_id, user_id, role) values
     ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000e', 'viewer') $$,
  'Admin adds a Workspace member to a Project');
select lives_ok($$ select public.create_project('10000000-0000-0000-0000-000000000001', 'Kiosk') $$, 'Admin creates a Project');
select results_eq(
  $$ select c.name || ':' || c.is_done from public.board_columns c join public.projects p on p.id = c.project_id
     where p.name = 'Kiosk' order by c.position $$,
  array['To Do:false', 'In Progress:false', 'Review:false', 'Done:true'],
  'New Project gets the default Columns with Done as the Done Column');
select is(
  (select icon from public.create_project('10000000-0000-0000-0000-000000000001', 'Till', '', null, 'store')),
  'store', 'New Project keeps the chosen icon');
select is((select icon from public.projects where name = 'Kiosk'), null, 'New Project without an icon stays automatic');
select throws_ok(
  $$ update public.projects set icon = 'Not An Icon!' where name = 'Kiosk' $$,
  '23514', null, 'Project icon must be a lowercase icon name');
select throws_ok($$ select public.delete_project('20000000-0000-0000-0000-000000000002', 'gateway') $$,
  '22023', null, 'Deleting a Project needs its exact name');
select lives_ok($$ select public.delete_project('20000000-0000-0000-0000-000000000002', 'Gateway') $$,
  'Admin deletes a Project after typing its name');
select throws_ok(
  $$ update public.workspace_members set role = 'owner' where user_id = '00000000-0000-0000-0000-00000000000e' $$,
  '42501', null, 'Admin cannot make someone Owner');

select pg_temp.act_as('member@acme.test');
select lives_ok($$ delete from public.workspaces where id = '10000000-0000-0000-0000-000000000001' $$, 'Member delete runs');
select pg_temp.act_as('owner@acme.test');
select is((select count(*) from public.workspaces where id = '10000000-0000-0000-0000-000000000001'), 1::bigint,
  'Only the Owner can delete a Workspace');

-- ---------------------------------------------------------------------------
-- Invitations need a confirmed, matching email
-- ---------------------------------------------------------------------------

select pg_temp.act_as('squatter@acme.test');
select throws_ok($$ select public.respond_to_invitation('60000000-0000-0000-0000-000000000002', true) $$,
  'P0002', null, 'Unconfirmed email cannot accept an Invitation');

select pg_temp.act_as('outsider@other.test');
select throws_ok($$ select public.respond_to_invitation('60000000-0000-0000-0000-000000000001', true) $$,
  'P0002', null, 'Someone else cannot accept an Invitation');

select pg_temp.act_as('invitee@acme.test');
select lives_ok($$ select public.respond_to_invitation('60000000-0000-0000-0000-000000000001', true) $$,
  'Invitee accepts');
select is((select count(*) from public.projects), 0::bigint, 'A new Workspace member sees no Projects until added');

-- ---------------------------------------------------------------------------
-- Recovery Codes: only a count leaves the table
-- ---------------------------------------------------------------------------

reset role;
insert into public.recovery_codes (user_id, code_hash)
select id, 'hash-' || n from auth.users, generate_series(1, 3) n where email = 'member@acme.test';

select pg_temp.act_as('member@acme.test');
select is(public.my_unused_recovery_code_count(), 3, 'A user sees how many Recovery Codes are left');
select throws_ok($$ select count(*) from public.recovery_codes $$, '42501', null,
  'Recovery Code hashes cannot be read');

select pg_temp.act_as('member@acme.test', 'aal1');
select throws_ok($$ select public.my_unused_recovery_code_count() $$, '42501', null,
  'The count needs an Authenticator Code');

select * from finish();
rollback;
