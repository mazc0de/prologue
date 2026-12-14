-- Workspace search for Cmd+K (HANDOFF Phase 2, item 3).
-- security invoker: every row comes through the caller's own RLS, so search can never show
-- more than the app does. Secret Credential fields and Env contents are never searched.

create function private.search_rank(p_title text, p_query text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case position(p_query in lower(p_title)) when 1 then 0 when 0 then 2 else 1 end;
$$;

-- About 120 characters of p_text around the first match, whitespace collapsed.
create function private.search_snippet(p_text text, p_query text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when s.t = '' then ''
    else (case when s.start > 1 then '…' else '' end)
      || substr(s.t, s.start, 120)
      || (case when char_length(s.t) >= s.start + 120 then '…' else '' end)
  end
  from (
    select t, greatest(position(p_query in lower(t)) - 40, 1) as start
    from (select btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')) as t) as collapsed
  ) as s;
$$;

revoke all on function private.search_rank(text, text), private.search_snippet(text, text) from public, anon;
grant execute on function private.search_rank(text, text), private.search_snippet(text, text) to authenticated;

create function public.search_workspace(p_workspace_id uuid, p_query text)
returns table (kind text, id uuid, project_id uuid, project_name text, title text, detail text, url text)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select lower(btrim(p_query)) as q where char_length(btrim(coalesce(p_query, ''))) between 2 and 200
  ),
  p as (
    select pr.id, pr.name, pr.description from public.projects pr where pr.workspace_id = p_workspace_id
  ),
  hits as (
    (select 'project'::text as kind, p.id, p.id as project_id, p.name as project_name, p.name as title,
            private.search_snippet(p.description, q.q) as detail, null::text as url, private.search_rank(p.name, q.q) as rank
       from p, q
      where position(q.q in lower(p.name)) > 0 or position(q.q in lower(p.description)) > 0
      order by rank, p.name limit 8)
    union all
    (select 'task', t.id, p.id, p.name, t.title,
            case when position(q.q in lower(t.title)) > 0 then c.name else private.search_snippet(t.description, q.q) end,
            null, private.search_rank(t.title, q.q)
       from public.tasks t
       join p on p.id = t.project_id
       join public.board_columns c on c.id = t.column_id
       cross join q
      where position(q.q in lower(t.title)) > 0 or position(q.q in lower(t.description)) > 0
      order by 8, t.updated_at desc limit 8)
    union all
    (select 'note', n.id, p.id, p.name, n.title, private.search_snippet(n.body, q.q), null, private.search_rank(n.title, q.q)
       from public.notes n
       join p on p.id = n.project_id
       cross join q
      where position(q.q in lower(n.title)) > 0 or position(q.q in lower(n.body)) > 0
      order by 8, n.updated_at desc limit 8)
    union all
    (select 'release', r.id, p.id, p.name, r.version,
            r.target || case when position(q.q in lower(r.notes)) > 0 then ' · ' || private.search_snippet(r.notes, q.q) else '' end,
            null, least(private.search_rank(r.version, q.q), private.search_rank(r.target, q.q))
       from public.releases r
       join p on p.id = r.project_id
       cross join q
      where position(q.q in lower(r.version)) > 0 or position(q.q in lower(r.target)) > 0 or position(q.q in lower(r.notes)) > 0
      order by 8, r.released_on desc, r.created_at desc limit 8)
    union all
    (select 'credential', c.id, p.id, p.name, c.label, coalesce(m.field, ''), null, private.search_rank(c.label, q.q)
       from public.credentials c
       join p on p.id = c.project_id
       cross join q
       left join lateral (
         select f.name || ': ' || f.value as field
           from public.credential_fields f
          where f.credential_id = c.id
            and not f.is_secret
            and (position(q.q in lower(f.name)) > 0 or position(q.q in lower(f.value)) > 0)
          order by f.position
          limit 1
       ) m on true
      where position(q.q in lower(c.label)) > 0 or m.field is not null
      order by 8, c.label limit 8)
    union all
    (select 'env', e.id, p.id, p.name, e.name,
            e.variable_count || case e.variable_count when 1 then ' variable' else ' variables' end,
            null, private.search_rank(e.name, q.q)
       from public.envs e
       join p on p.id = e.project_id
       cross join q
      where position(q.q in lower(e.name)) > 0
      order by 8, e.name limit 8)
    union all
    (select 'branch', b.id, p.id, p.name, b.name, b.description, null, private.search_rank(b.name, q.q)
       from public.branches b
       join p on p.id = b.project_id
       cross join q
      where position(q.q in lower(b.name)) > 0 or position(q.q in lower(b.description)) > 0
      order by 8, b.name limit 8)
    union all
    (select 'quick_link', l.id, p.id, p.name, l.name, coalesce(nullif(l.description, ''), l.url), l.url,
            private.search_rank(l.name, q.q)
       from public.quick_links l
       join p on p.id = l.project_id
       cross join q
      where position(q.q in lower(l.name)) > 0 or position(q.q in lower(l.description)) > 0
         or position(q.q in lower(l.url)) > 0
      order by 8, l.name limit 8)
  )
  select h.kind, h.id, h.project_id, h.project_name, h.title, h.detail, h.url
    from hits h
   order by h.rank,
            array_position(array['project', 'task', 'note', 'release', 'credential', 'env', 'branch', 'quick_link'], h.kind),
            h.title
   limit 60;
$$;

revoke execute on function public.search_workspace(uuid, text) from public, anon;
grant execute on function public.search_workspace(uuid, text) to authenticated;
