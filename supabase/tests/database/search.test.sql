-- Workspace search sees exactly what RLS allows. Run with: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000c1', 's-editor@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000c2', 's-viewer@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000c3', 's-member@acme.test', now());
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-0000000000c1', 'Search Inc');
insert into public.workspace_members (workspace_id, user_id, role)
  select '10000000-0000-0000-0000-0000000000c1', id, 'member' from auth.users where email like 's-%@acme.test';
insert into public.projects (id, workspace_id, name) values
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c1', 'Payment Gateway');
insert into public.project_members (project_id, user_id, role) values
  ('20000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1', 'editor'),
  ('20000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2', 'viewer');
insert into public.board_columns (id, project_id, name, position) values
  ('30000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'To Do', 1);
insert into public.tasks (project_id, column_id, title, description) values
  ('20000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c1', 'Fix refund rounding', 'Off by one rupiah');
insert into public.credentials (id, project_id, label) values
  ('40000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Staging merchant');
insert into public.credential_fields (credential_id, project_id, name, value, is_secret) values
  ('40000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Username', 'merchant-alpha', false),
  ('40000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Password', 'hunter2-zebra', true);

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

create function pg_temp.kinds(p_query text)
returns text
language sql
as $$
  select coalesce(string_agg(kind || ':' || title, ',' order by kind, title), '')
  from public.search_workspace('10000000-0000-0000-0000-0000000000c1', p_query);
$$;

select pg_temp.act_as('s-viewer@acme.test');
select is(pg_temp.kinds('refund'), 'task:Fix refund rounding', 'Finds a Task by title');
select is(pg_temp.kinds('rupiah'), 'task:Fix refund rounding', 'Finds a Task by description');
select is(pg_temp.kinds('gateway'), 'project:Payment Gateway', 'Finds a Project');
select is(pg_temp.kinds('alpha'), 'credential:Staging merchant', 'Finds a Credential by a non-secret field');
select is(pg_temp.kinds('zebra'), '', 'Viewer cannot find a secret field value');
select is(pg_temp.kinds('r'), '', 'Ignores one-character queries');

select pg_temp.act_as('s-editor@acme.test');
select is(pg_temp.kinds('zebra'), '', 'Even an Editor never finds a secret field value');

select pg_temp.act_as('s-member@acme.test');
select is(pg_temp.kinds('refund'), '', 'A Workspace member outside the Project finds nothing in it');

select pg_temp.act_as('s-viewer@acme.test', 'aal1');
select is(pg_temp.kinds('refund'), '', 'Without an Authenticator Code, search finds nothing');

select * from finish();
rollback;
