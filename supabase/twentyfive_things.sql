-- twentyfive_things.sql — "25 Things About Me" (added 2026-11-30, T2 on). Page: 25things.html. Teacher: tt_teacher.js.
-- Part 1: each student writes 25 things about themselves (draft saves; "share" needs all 25 filled).
-- Part 2 (speed round): pick a classmate from the same class period, read their shared list, and take notes.
-- Lists are visible only to signed-in classmates in the same class_code + trimester (and Mr. Dopp).
-- Score (Orion 2026-11-30; Schoology "02 - 25 Things About Me", 50 pts, id 8664748231):
--   70% own list = 35 x (items filled / 25)   +   30% notes = 15 x (classmates with notes / 10), capped.
--   Need = 10 classmates (2026-12-10, was half the class; fewer if the period has under 10 classmates). Partial credit both ways. Same 3-week rule.

create table if not exists public.tt_lists (
  student_id   uuid not null references public.students(id) on delete cascade,
  trimester    text not null,
  items        jsonb not null default '[]'::jsonb,
  status       text not null default 'draft',          -- draft | shared
  shared_at    timestamptz,
  updated_at   timestamptz not null default now(),
  posted_score int, posted_at timestamptz,
  primary key (student_id, trimester)
);
alter table public.tt_lists enable row level security;

create table if not exists public.tt_notes (
  author_id   uuid not null references public.students(id) on delete cascade,
  subject_id  uuid not null references public.students(id) on delete cascade,
  trimester   text not null,
  note        text not null,
  updated_at  timestamptz not null default now(),
  primary key (author_id, subject_id, trimester)
);
alter table public.tt_notes enable row level security;

create or replace function public._tt_due(p_trimester text) returns date language sql immutable as $$
  select case when p_trimester = '2026-T2' then date '2026-12-15' else null end;
$$;

create or replace function public._tt_open_check(p_student_id uuid, p_trimester text) returns void language plpgsql stable security definer set search_path = public as $$
declare d date := public._tt_due(p_trimester);
begin
  if d is null then raise exception '25 Things isn''t part of this trimester.'; end if;
  if (now() at time zone 'America/Denver')::date < d - 21
     and not exists (select 1 from public.students where id = p_student_id and class_code = 'TEST') then
    raise exception '25 Things opens % (3 weeks before it''s due).', to_char(d - 21, 'Mon DD');
  end if;
end $$;

-- score for one student (live version; see header for the rule)
create or replace function public._tt_score(p_student_id uuid, p_trimester text) returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select class_code from public.students where id = p_student_id),
       mates as (select s.id from public.students s
                  where s.trimester = p_trimester and s.class_code = (select class_code from me) and s.id <> p_student_id
                    and not coalesce(s.is_demo, false) and s.class_code <> 'TEST' and s.class_code not ilike 'VISITOR%'),
       noted as (select count(*) n from public.tt_notes n where n.author_id = p_student_id and n.trimester = p_trimester
                  and n.subject_id in (select id from mates) and length(btrim(n.note)) >= 3),
       mine as (select status, (select count(*) from jsonb_array_elements_text(items) x where length(x) >= 3) filled
                  from public.tt_lists where student_id = p_student_id and trimester = p_trimester),
       v as (select coalesce((select filled from mine), 0)::int filled, coalesce((select status from mine), '') = 'shared' shared,
                    (select count(*) from mates)::int mates, (select n from noted)::int noted,
                    greatest(1, least(10, (select count(*) from mates)))::int need)
  select jsonb_build_object('shared', shared, 'filled', filled, 'mates', mates, 'noted', noted, 'need', need,
    'list_pts', round(35.0 * least(filled, 25) / 25)::int,
    'notes_pts', round(15.0 * least(noted, need) / need)::int,
    'score', round(35.0 * least(filled, 25) / 25)::int + round(15.0 * least(noted, need) / need)::int, 'max', 50) from v;
$$;

create or replace function public.tt_get(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me public.students; l public.tt_lists;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select * into me from public.students where id = p_student_id;
  select * into l from public.tt_lists where student_id = p_student_id and trimester = p_trimester;
  return jsonb_build_object('due', public._tt_due(p_trimester), 'opens', public._tt_due(p_trimester) - 21,
    'items', coalesce(l.items, '[]'::jsonb), 'status', coalesce(l.status, 'draft'), 'score', public._tt_score(p_student_id, p_trimester),
    'mates', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'first', s.display_name, 'last', s.last_name,
        'shared', coalesce(x.status, '') = 'shared',
        'noted', exists (select 1 from public.tt_notes n where n.author_id = p_student_id and n.subject_id = s.id and n.trimester = p_trimester))
        order by lower(s.display_name), lower(s.last_name))
      from public.students s left join public.tt_lists x on x.student_id = s.id and x.trimester = p_trimester
      where s.trimester = p_trimester and s.class_code = me.class_code and s.id <> p_student_id
        and not coalesce(s.is_demo, false) and s.class_code <> 'TEST' and s.class_code not ilike 'VISITOR%'), '[]'::jsonb));
end $$;

create or replace function public.tt_save(p_student_id uuid, p_pin_hash text, p_trimester text, p_items jsonb, p_share boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare clean jsonb; filled int;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  perform public._tt_open_check(p_student_id, p_trimester);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 25 then raise exception 'Up to 25 things'; end if;
  select coalesce(jsonb_agg(left(btrim(coalesce(v #>> '{}', '')), 200) order by o), '[]'::jsonb) into clean
    from jsonb_array_elements(p_items) with ordinality t(v, o);
  select count(*) into filled from jsonb_array_elements_text(clean) x where length(x) >= 3;
  if p_share and filled < 25 then raise exception 'Fill in all 25 before you share (you have %).', filled; end if;
  insert into public.tt_lists (student_id, trimester, items, status, shared_at, updated_at)
       values (p_student_id, p_trimester, clean, case when p_share then 'shared' else 'draft' end, case when p_share then now() end, now())
  on conflict (student_id, trimester) do update
     set items = excluded.items, updated_at = now(),
         status = case when p_share then 'shared' when filled < 25 then 'draft' else public.tt_lists.status end,
         shared_at = case when p_share then coalesce(public.tt_lists.shared_at, now()) when filled < 25 then null else public.tt_lists.shared_at end;
  return public.tt_get(p_student_id, p_pin_hash, p_trimester);
end $$;

-- a classmate's shared list + my note about them (same class period only)
create or replace function public.tt_classmate(p_student_id uuid, p_pin_hash text, p_trimester text, p_subject uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me public.students; them public.students; l public.tt_lists;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select * into me from public.students where id = p_student_id;
  select * into them from public.students where id = p_subject and trimester = p_trimester;
  if them.id is null or them.class_code <> me.class_code or them.id = me.id then raise exception 'That student isn''t in your class.'; end if;
  select * into l from public.tt_lists where student_id = p_subject and trimester = p_trimester;
  return jsonb_build_object('first', them.display_name, 'last', them.last_name,
    'items', case when l.status = 'shared' then l.items else null end,
    'note', (select note from public.tt_notes where author_id = p_student_id and subject_id = p_subject and trimester = p_trimester));
end $$;

create or replace function public.tt_note(p_student_id uuid, p_pin_hash text, p_trimester text, p_subject uuid, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me public.students; them public.students;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  perform public._tt_open_check(p_student_id, p_trimester);
  select * into me from public.students where id = p_student_id;
  select * into them from public.students where id = p_subject and trimester = p_trimester;
  if them.id is null or them.class_code <> me.class_code or them.id = me.id then raise exception 'That student isn''t in your class.'; end if;
  if nullif(btrim(p_note), '') is null then
    delete from public.tt_notes where author_id = p_student_id and subject_id = p_subject and trimester = p_trimester;
  else
    insert into public.tt_notes (author_id, subject_id, trimester, note) values (p_student_id, p_subject, p_trimester, left(btrim(p_note), 800))
    on conflict (author_id, subject_id, trimester) do update set note = excluded.note, updated_at = now();
  end if;
  return public._tt_score(p_student_id, p_trimester);
end $$;

-- Teacher: every student's progress and score; tt_teacher_student for one student's list + notes they wrote
create or replace function public.tt_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'first', s.display_name, 'last', s.last_name, 'class_code', s.class_code,
      'filled', (select count(*) from jsonb_array_elements_text(coalesce(l.items, '[]'::jsonb)) x where length(x) >= 3),
      'status', coalesce(l.status, 'none'), 'updated_at', l.updated_at, 'posted_score', l.posted_score) || public._tt_score(s.id, p_trimester)
      order by s.class_code, lower(s.last_name), lower(s.display_name))
    from public.students s left join public.tt_lists l on l.student_id = s.id and l.trimester = p_trimester
    where s.trimester = p_trimester and not coalesce(s.is_demo, false) and s.class_code <> 'TEST' and s.class_code not ilike 'VISITOR%'), '[]'::jsonb);
end $$;

create or replace function public.tt_teacher_student(p_teacher_pass text, p_trimester text, p_student uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return jsonb_build_object('items', (select items from public.tt_lists where student_id = p_student and trimester = p_trimester),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('about', s.display_name || ' ' || s.last_name, 'note', n.note) order by lower(s.display_name))
      from public.tt_notes n join public.students s on s.id = n.subject_id where n.author_id = p_student and n.trimester = p_trimester), '[]'::jsonb));
end $$;

revoke all on function public._tt_due(text) from public;
revoke all on function public._tt_open_check(uuid, text) from public;
revoke all on function public._tt_score(uuid, text) from public;
revoke all on function public.tt_get(uuid, text, text) from public;
revoke all on function public.tt_save(uuid, text, text, jsonb, boolean) from public;
revoke all on function public.tt_classmate(uuid, text, text, uuid) from public;
revoke all on function public.tt_note(uuid, text, text, uuid, text) from public;
revoke all on function public.tt_teacher_list(text, text) from public;
revoke all on function public.tt_teacher_student(text, text, uuid) from public;
grant execute on function public.tt_get(uuid, text, text) to anon, authenticated;
grant execute on function public.tt_save(uuid, text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.tt_classmate(uuid, text, text, uuid) to anon, authenticated;
grant execute on function public.tt_note(uuid, text, text, uuid, text) to anon, authenticated;
grant execute on function public.tt_teacher_list(text, text) to anon, authenticated;
grant execute on function public.tt_teacher_student(text, text, uuid) to anon, authenticated;

-- 2026-11-30 (later), migration "tt_other_notes": "Other (classmate not listed)" in the speed round.
-- tt_other_notes(id, author_id, trimester, name, note); tt_others() lists them; tt_other_save(id|null, name, note)
-- adds/edits (empty name+note deletes). Each one with a name and a note counts toward the notes score
-- (_tt_score.noted). tt_teacher_student shows them as "Name (other)".
