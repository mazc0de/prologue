-- Task comment access. Run with: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1', 'c-editor@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000d2', 'c-editor2@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000d3', 'c-viewer@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000d4', 'c-admin@acme.test', now()),
  ('00000000-0000-0000-0000-0000000000d5', 'c-member@acme.test', now());
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-0000000000d1', 'Comments Inc');
insert into public.workspace_members (workspace_id, user_id, role)
  select '10000000-0000-0000-0000-0000000000d1', id,
         case when email = 'c-admin@acme.test' then 'admin'::public.workspace_role else 'member'::public.workspace_role end
  from auth.users where email like 'c-%@acme.test';
insert into public.projects (id, workspace_id, name) values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'App'),
  ('20000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d1', 'Other');
insert into public.project_members (project_id, user_id, role) values
  ('20000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d1', 'editor'),
  ('20000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', 'editor'),
  ('20000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d3', 'viewer'),
  ('20000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d1', 'editor');
insert into public.board_columns (id, project_id, name, position) values
  ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 'To Do', 1);
insert into public.tasks (id, project_id, column_id, title) values
  ('50000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', '30000000-0000-0000-0000-0000000000d1', 'Ship it');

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

select pg_temp.act_as('c-editor@acme.test');
select lives_ok(
  $$ insert into public.task_comments (task_id, body) values ('50000000-0000-0000-0000-0000000000d1', 'First!') $$,
  'Editor comments on a Task');
select is((select project_id from public.task_comments), '20000000-0000-0000-0000-0000000000d1'::uuid,
  'The comment belongs to the Task''s Project');
select throws_ok(
  $$ insert into public.task_comments (task_id, body, author_id) values
       ('50000000-0000-0000-0000-0000000000d1', 'Forged', '00000000-0000-0000-0000-0000000000d2') $$,
  '42501', null, 'Clients cannot comment as someone else');
select throws_ok(
  $$ insert into public.task_comments (task_id, body) values ('50000000-0000-0000-0000-0000000000d1', '   ') $$,
  '23514', null, 'An empty comment is refused');
update public.task_comments set body = 'First, edited';
select is((select body from public.task_comments), 'First, edited', 'Author edits their comment');

select pg_temp.act_as('c-editor2@acme.test');
update public.task_comments set body = 'hijacked';
select is((select body from public.task_comments), 'First, edited', 'Another Editor cannot edit it');
delete from public.task_comments;
select is((select count(*) from public.task_comments), 1::bigint, 'Another Editor cannot delete it');

select pg_temp.act_as('c-viewer@acme.test');
select is((select count(*) from public.task_comments), 1::bigint, 'Viewer reads comments');
select throws_ok(
  $$ insert into public.task_comments (task_id, body) values ('50000000-0000-0000-0000-0000000000d1', 'Me too') $$,
  '42501', null, 'Viewer cannot comment');

select pg_temp.act_as('c-member@acme.test');
select is((select count(*) from public.task_comments), 0::bigint, 'A Workspace member outside the Project sees no comments');

select pg_temp.act_as('c-admin@acme.test');
update public.task_comments set body = 'admin edit';
select is((select body from public.task_comments), 'First, edited', 'A Workspace admin cannot edit someone else''s comment');
delete from public.task_comments;
select is((select count(*) from public.task_comments), 0::bigint, 'A Workspace admin deletes any comment');

select * from finish();
rollback;
