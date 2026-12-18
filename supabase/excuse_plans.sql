-- excuse_plans.sql — Excuse Plan (2026-12-18). Teacher Dashboard -> "Excuse Plan".
-- Mr. Dopp excuses one student from chapters, tests or projects, or gives reduced work (fewer stories, shorter tests).
-- NEVER store a reason, diagnosis or document here. The student only ever sees "Excused".
--
-- plan = { "ch": [3,4],               whole chapters excused
--          "off": ["ch:5","pf:psa"],  single assignments excused (same keys as grades_t2.js src)
--          "st": {"*":1,"6":2},       stories needed per chapter ("*" = every chapter; default 3)
--          "qt": {"*":10,"6":20},     Chapter Test questions (default 20)
--          "uq": 20 }                 Unit Test questions (default 40)
-- _ex_plan() adds "items": every excused Schoology assignment, worked out from ch + off.
-- Unit Classwork is graded on the chapters that are left, so the % still scales to the full points.
-- Students with no plan get exactly the same results as before.
-- Undo: supabase/excuse_plans_rollback.sql

create table if not exists public.excuse_plans (
  student_id uuid not null references public.students(id) on delete cascade,
  trimester text not null, plan jsonb not null, updated_at timestamptz not null default now(),
  primary key (student_id, trimester));
alter table public.excuse_plans enable row level security;   -- no policies: only the security-definer functions touch it
revoke all on public.excuse_plans from public, anon, authenticated;
drop trigger if exists demo_block on public.excuse_plans;
create trigger demo_block before insert or delete or update on public.excuse_plans
  for each row execute function public._demo_block_write('student_id');

create or replace function public._ex_ch(p_plan jsonb, p_ch int) returns boolean language sql immutable set search_path to 'public'
as $$ select coalesce(p_plan->'ch' @> to_jsonb(p_ch), false) $$;

create or replace function public._ex_item(p_plan jsonb, p_key text) returns boolean language sql immutable set search_path to 'public'
as $$ select coalesce(p_plan->'items' ? p_key, false) $$;

-- every excused Schoology assignment: single ones, the Chapter Tests of excused chapters,
-- and a unit's Classwork + Unit Test when all its chapters are excused
create or replace function public._ex_items(p_plan jsonb) returns jsonb language sql stable set search_path to 'public'
as $$
  select coalesce(jsonb_agg(distinct k), '[]') from (
    select jsonb_array_elements_text(coalesce(p_plan->'off', '[]')) k
    union select 'ch:' || c from jsonb_array_elements_text(coalesce(p_plan->'ch', '[]')) c
    union select x || t.unit from (select unit from public.cw_terms group by unit having bool_and(public._ex_ch(p_plan, chapter))) t,
                 unnest(array['cw:', 'ut:']) x) z
$$;

create or replace function public._ex_plan(p_student uuid, p_trimester text) returns jsonb
language sql stable security definer set search_path to 'public'
as $$ select plan || jsonb_build_object('items', public._ex_items(plan)) from public.excuse_plans
       where student_id = p_student and trimester = p_trimester $$;
revoke all on function public._ex_plan(uuid, text) from public, anon, authenticated;

create or replace function public.ex_teacher_list(p_teacher_pass text, p_trimester text) returns jsonb
language plpgsql security definer set search_path to 'public'
as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return (select coalesce(jsonb_object_agg(student_id, plan || jsonb_build_object('items', public._ex_items(plan), 'at', updated_at)), '{}')
            from public.excuse_plans where trimester = p_trimester);
end $$;

-- saves a cleaned copy (unknown keys are dropped); an empty plan deletes the row
create or replace function public.ex_teacher_save(p_teacher_pass text, p_trimester text, p_student uuid, p_plan jsonb) returns jsonb
language plpgsql security definer set search_path to 'public'
as $$
declare c jsonb := '{}'; p jsonb := coalesce(p_plan, '{}'); v jsonb;
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.students where id = p_student and trimester = p_trimester) then raise exception 'No such student this trimester'; end if;
  if jsonb_typeof(p) <> 'object' or pg_column_size(p) > 8000 then raise exception 'bad plan'; end if;
  select jsonb_agg(distinct x::int) into v from jsonb_array_elements_text(coalesce(p->'ch', '[]')) x where x ~ '^([1-9]|1[0-9]|2[0-8])$';
  if v is not null then c := c || jsonb_build_object('ch', v); end if;
  select jsonb_agg(distinct x) into v from jsonb_array_elements_text(coalesce(p->'off', '[]')) x
   where x ~ '^(ch:([1-9]|1[0-9]|2[0-8])|(ut|cw):[1-9]|pf:[a-z]{2,20}|rc|tt|gc|fc|fg|wc|fin|op|fe|cl)$';
  if v is not null then c := c || jsonb_build_object('off', v); end if;
  select jsonb_object_agg(key, value::int) into v from jsonb_each_text(coalesce(p->'st', '{}')) where key ~ '^(\*|[1-9]|1[0-9]|2[0-8])$' and value ~ '^[0-3]$';
  if v is not null and v <> '{"*":3}' then c := c || jsonb_build_object('st', v); end if;
  select jsonb_object_agg(key, value::int) into v from jsonb_each_text(coalesce(p->'qt', '{}')) where key ~ '^(\*|[1-9]|1[0-9]|2[0-8])$' and value in ('10', '20');
  if v is not null and v <> '{"*":20}' then c := c || jsonb_build_object('qt', v); end if;
  if p->>'uq' = '20' then c := c || '{"uq":20}'; end if;
  if c = '{}' then
    delete from public.excuse_plans where student_id = p_student and trimester = p_trimester;
    return null;
  end if;
  insert into public.excuse_plans (student_id, trimester, plan) values (p_student, p_trimester, c)
  on conflict (student_id, trimester) do update set plan = excluded.plan, updated_at = now();
  return public._ex_plan(p_student, p_trimester);
end $$;
revoke all on function public.ex_teacher_list(text, text), public.ex_teacher_save(text, text, uuid, jsonb) from public;
grant execute on function public.ex_teacher_list(text, text), public.ex_teacher_save(text, text, uuid, jsonb) to anon, authenticated, service_role;

-- ───────── plan-aware versions of the Classwork rules (the originals stay as they are; Bedrock shares some of them) ─────────
create or replace function public._cw_chapters(p_unit int, p_plan jsonb) returns int[] language sql stable set search_path to 'public'
as $$ select coalesce(array_agg(c order by c), '{}') from unnest(public._cw_chapters(p_unit)) c where not public._ex_ch(p_plan, c) $$;

create or replace function public._cw_need(p_unit int, p_ch int, p_plan jsonb) returns int language sql stable set search_path to 'public'
as $$ select case when public._ex_ch(p_plan, p_ch) then 0
                  else least(public._cw_need(p_unit, p_ch), coalesce((p_plan->'st'->>p_ch::text)::int, (p_plan->'st'->>'*')::int, 3)) end $$;

create or replace function public._cw_all_learned(p_unit int, p_lb jsonb, p_plan jsonb) returns boolean language sql stable set search_path to 'public'
as $$ select coalesce(bool_and(public._cw_learn_ok(p_unit, p_lb, c)), true) from unnest(public._cw_chapters(p_unit, p_plan)) c $$;

create or replace function public._cw_ch_open(p_unit int, p_lb jsonb, p_ch int, p_plan jsonb) returns boolean language sql stable set search_path to 'public'
as $$ select p_ch = any(public._cw_chapters(p_unit))
         and (p_ch >= 17 or coalesce((select bool_and(public._cw_learn_ok(p_unit, p_lb, c)) from unnest(public._cw_chapters(p_unit, p_plan)) c where c < p_ch), true)) $$;

create or replace function public._cw_learn_avg(p_unit int, p_lb jsonb, p_plan jsonb) returns int language sql stable set search_path to 'public'
as $$ select round(avg(coalesce((p_lb->>(c::text))::numeric, 0)))::int from unnest(public._cw_chapters(p_unit, p_plan)) c $$;

create or replace function public._cw_stories_ok(p_unit int, p_ch jsonb, p_plan jsonb) returns boolean language sql stable set search_path to 'public'
as $$ select coalesce(bool_and((select count(*) from jsonb_array_elements(coalesce(p_ch->(c::text), '[]')) e where jsonb_typeof(e) = 'object')
                               >= public._cw_need(p_unit, c, p_plan)), true) from unnest(public._cw_chapters(p_unit, p_plan)) c $$;

-- average of each chapter's best stories, as many as that chapter needs; null until they're all written, or when none are needed
create or replace function public._cw_avg2(p_unit int, p_ch jsonb, p_plan jsonb) returns int language sql stable set search_path to 'public'
as $$
  select case when public._cw_stories_ok(p_unit, p_ch, p_plan) then (
    select round(avg(t))::int from (
      select (e->'score'->>'total')::numeric t, row_number() over (partition by c order by (e->'score'->>'total')::numeric desc) k, c
        from unnest(public._cw_chapters(p_unit, p_plan)) c, jsonb_array_elements(coalesce(p_ch->(c::text), '[]')) e
       where jsonb_typeof(e) = 'object') z where k <= public._cw_need(p_unit, c, p_plan)) end
$$;

-- Classwork score: (Learn average + story average) / 2; Learn alone when no stories are needed; null = not ready
create or replace function public._cw_fin(p_unit int, p_lg jsonb, p_ch jsonb, p_plan jsonb) returns int language sql stable set search_path to 'public'
as $$
  select case when not public._cw_stories_ok(p_unit, p_ch, p_plan) or public._cw_chapters(p_unit, p_plan) = '{}' then null
              when public._cw_avg2(p_unit, p_ch, p_plan) is null then public._cw_learn_avg(p_unit, p_lg, p_plan)
              else round((public._cw_learn_avg(p_unit, p_lg, p_plan) + public._cw_avg2(p_unit, p_ch, p_plan)) / 2.0)::int end
$$;

-- ───────── existing functions, now reading the plan ─────────

CREATE OR REPLACE FUNCTION public._cw_view(r cw_work)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$
  select jsonb_build_object('unit', r.unit, 'status', r.status, 'submitted_at', r.submitted_at, 'returned_at', r.returned_at,
    'learn_best', r.learn_best, 'learn_tries', r.learn_tries, 'ch_test', r.ch_test, 'ch_stories', r.ch_stories,
    'swapped', r.swapped, 'story_open', r.story_open, 'unit_best', r.unit_best, 'unit_tries', r.unit_tries,
    'learn_avg', case when r.status = 'submitted' then coalesce(r.learn_avg, public._cw_learn_avg(r.unit, r.learn_grade, p.plan)) else public._cw_learn_avg(r.unit, r.learn_grade, p.plan) end,
    'story_avg', case when r.status = 'submitted' then coalesce(r.story_avg, public._cw_avg2(r.unit, r.ch_stories, p.plan)) else public._cw_avg2(r.unit, r.ch_stories, p.plan) end,
    'final_score', case when r.status = 'submitted' then r.final_score
                        else public._cw_fin(r.unit, r.learn_grade, r.ch_stories, p.plan) end, 'plan', p.plan,
    'chapters', to_jsonb(public._cw_chapters(r.unit)),
    'learn_open', r.learn_key ->> 'ch', 'learn_grade', r.learn_grade, 'last_try', r.last_try, 'cooldown', public._cw_cooldown(), 'now', now(), 'test_open', r.test_key ->> 'kind', 'test_ch', r.test_key -> 'ch')
    from (select public._ex_plan(r.student_id, r.trimester) plan) p;
$function$
;

CREATE OR REPLACE FUNCTION public.cw_status(p_student_id uuid, p_pin_hash text, p_trimester text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then return jsonb_build_object('open', false); end if;
  return jsonb_build_object('open', true, 'live', (select live from public.cw_live where id = 1),
    'plan', public._ex_plan(p_student_id, p_trimester),
    'units', coalesce((select jsonb_agg(public._cw_view(w) order by w.unit) from public.cw_work w
                        where w.student_id = p_student_id and w.trimester = p_trimester), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION public.cw_learn_start(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer, p_ch integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.cw_work; words int[]; defs jsonb;
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  if r.status = 'submitted' then raise exception 'Already submitted'; end if;
  if not public._cw_ch_open(p_unit, r.learn_best, p_ch, public._ex_plan(p_student_id, p_trimester)) then raise exception 'Finish Learn in the earlier chapter first'; end if;
  if public._cw_wait(r.last_try, 'L' || p_ch) > 0 then
    raise exception '%', format('You can retake Learn for Chapter %s in %s min. Review the flashcards while you wait.', p_ch, ceil(public._cw_wait(r.last_try, 'L' || p_ch) / 60.0));
  end if;
  select array_agg(n order by random()) into words from public.cw_terms where unit = p_unit and chapter = p_ch;
  select jsonb_agg(jsonb_build_array(u, n, def) order by random()) into defs from (
    select unit u, n, def from public.cw_terms where unit = p_unit and chapter = p_ch
    union all
    (select unit, n, def from public.cw_terms
      where chapter in (p_ch - 1, p_ch + 1, p_ch - 2, p_ch + 2) and def not in (select def from public.cw_terms where unit = p_unit and chapter = p_ch)
      order by random() limit public._cw_rule('extra_defs'))) d;
  update public.cw_work set learn_key = jsonb_build_object('ch', p_ch, 'words', to_jsonb(words),
           'defs', (select jsonb_agg(jsonb_build_array(e->0, e->1)) from jsonb_array_elements(defs) e)), updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit;
  return jsonb_build_object('chapter', p_ch,
    'words', (select jsonb_agg(t.term order by array_position(words, t.n)) from public.cw_terms t where t.unit = p_unit and t.n = any(words)),
    'defs', (select jsonb_agg(e->2) from jsonb_array_elements(defs) e));
end $function$
;

CREATE OR REPLACE FUNCTION public.cw_test_start(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer, p_ch integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.cw_work; chs int[]; ids text[]; nr int := public._cw_rule('reason_n'); n int := public._cw_rule('quiz_n');
        v_kind text := case when p_ch is null then 'unit' else 'ch' end; wk text := coalesce('T' || p_ch, 'U');
        pl jsonb := public._ex_plan(p_student_id, p_trimester); free boolean := public._ex_item(pl, 'cw:' || p_unit); stale boolean := false;
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  if p_ch is null then
    if pl->>'uq' = '20' then null; else nr := nr * 2; n := n * 2; end if;   -- short Unit Test = 20 questions
    if r.status <> 'submitted' and not free and (not public._cw_all_learned(p_unit, r.learn_best, pl) or not public._cw_stories_ok(p_unit, r.ch_stories, pl)) then
      raise exception 'Finish Learn and the stories in every chapter first';
    end if;
    chs := public._cw_chapters(p_unit, pl);
    if chs = '{}' then raise exception 'You are excused from this unit'; end if;
  else
    if coalesce((pl->'qt'->>p_ch::text)::int, (pl->'qt'->>'*')::int, 20) = 10 then nr := 4; n := 10; end if;   -- short Chapter Test
    if not free and (not public._cw_ch_open(p_unit, r.learn_best, p_ch, pl) or not public._cw_learn_ok(p_unit, r.learn_best, p_ch)) then
      raise exception 'Pass Learn (80%%) for this chapter first'; end if;
    chs := array[p_ch];
  end if;
  if r.test_key is not null and r.test_key->>'kind' = v_kind and (r.test_key->>'ch') is not distinct from p_ch::text then   -- text compare: a Unit Test's null chapter never matched before, so it couldn't be resumed
    -- an open test is dropped (no waiting) when a new plan makes it too long or takes one of its chapters away
    stale := pl is not null and (jsonb_array_length(r.test_key->'ids') > n or exists (
      select 1 from public.cw_bank b where r.test_key->'ids' ? b.id and b.chapter > 0 and b.chapter <> all(chs)));
    if not stale then return jsonb_build_object('kind', v_kind, 'chapter', p_ch, 'ids', r.test_key->'ids', 'resumed', true); end if;
  end if;
  if not stale and public._cw_wait(r.last_try, wk) > 0 then
    raise exception '%', format('You can retake this test in %s min. Review your missed questions while you wait.', ceil(public._cw_wait(r.last_try, wk) / 60.0));
  end if;
  select array_agg(id) into ids from (
    (select id from public.cw_bank where chapter = any(chs) and kind = 'reason' order by random() limit nr)) a;
  ids := coalesce(ids, '{}');
  ids := ids || array(select id from public.cw_bank where chapter = any(chs) and kind = 'recall' and id <> all(ids)
                       order by random() limit n - coalesce(array_length(ids, 1), 0));
  select array_agg(x order by random()) into ids from unnest(ids) x;
  if p_ch = 12 then ids := array['dance12']; end if;   -- Chapter 12 Test (Dance Day): one question
  update public.cw_work set test_key = jsonb_build_object('kind', v_kind, 'ch', p_ch, 'ids', to_jsonb(ids), 'started_at', now()),
         last_try = last_try || jsonb_build_object(wk, now()),
         updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit;
  return jsonb_build_object('kind', v_kind, 'chapter', p_ch, 'ids', to_jsonb(ids));
end $function$
;

CREATE OR REPLACE FUNCTION public.cw_story_save2(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer, p_ch integer, p_slot integer, p_a integer, p_b integer, p_text text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.cw_work; ta public.cw_terms; tb public.cw_terms; sc jsonb; opened timestamptz; i int; arr jsonb;
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);
  if not public._cw_story_slot_ok(p_unit, p_ch, p_slot) then raise exception 'bad story'; end if;
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  if r.status = 'submitted' then raise exception 'Already submitted. Ask Mr. Dopp to return it if you need to change something.'; end if;
  if not public._cw_ch_open(p_unit, r.learn_best, p_ch, public._ex_plan(p_student_id, p_trimester)) or not public._cw_learn_ok(p_unit, r.learn_best, p_ch) then
    raise exception 'Pass Learn (80%%) for this chapter first'; end if;
  if p_a = p_b then raise exception 'Pick two different words'; end if;
  select * into ta from public.cw_terms where unit = p_unit and n = p_a and chapter = p_ch;
  select * into tb from public.cw_terms where unit = p_unit and n = p_b and chapter = p_ch;
  if ta.term is null or tb.term is null then raise exception 'Pick two words from this chapter'; end if;
  if not ta.story_ok or not tb.story_ok then raise exception 'That word can''t be used for a story'; end if;
  if exists (select 1 from jsonb_array_elements(r.swapped) s where (s->>'n')::int in (p_a, p_b)) then
    raise exception 'You already swapped out that word'; end if;
  arr := coalesce(r.ch_stories->(p_ch::text), '[null,null,null]'::jsonb);
  for i in 0 .. 2 loop
    if i <> p_slot and jsonb_typeof(arr->i) = 'object'
       and ((arr->i->>'a')::int in (p_a, p_b) or (arr->i->>'b')::int in (p_a, p_b)) then
      raise exception 'Each story needs 2 new words (you used one already)';
    end if;
  end loop;
  if length(coalesce(p_text, '')) > 3000 then raise exception 'That story is too long'; end if;
  opened := (r.story_open->>(p_ch || ':' || p_slot))::timestamptz;
  if opened is null or now() - opened < make_interval(secs => public._cw_rule('min_seconds')) then
    raise exception 'Take a little more time on your story before saving it';
  end if;
  sc := public._cw_story_score(p_text, ta.term, tb.term);
  arr := jsonb_set(arr, array[p_slot::text], jsonb_build_object('a', p_a, 'b', p_b, 'text', btrim(p_text), 'score', sc, 'saved_at', now()));
  update public.cw_work set ch_stories = ch_stories || jsonb_build_object(p_ch::text, arr), updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit returning * into r;
  return jsonb_build_object('ok', true, 'score', sc, 'work', public._cw_view(r));
end $function$
;

CREATE OR REPLACE FUNCTION public.cw_submit(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.cw_work; avg_s int; avg_l int; fin int; pl jsonb := public._ex_plan(p_student_id, p_trimester);
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  perform public._cw_window(p_student_id, p_trimester, p_unit, null);
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  if r.status = 'submitted' then return jsonb_build_object('ok', true, 'already', true, 'work', public._cw_view(r)); end if;
  if public._ex_item(pl, 'cw:' || p_unit) then raise exception 'You are excused from this one. Nothing to turn in.'; end if;
  if not public._cw_all_learned(p_unit, r.learn_best, pl) then raise exception 'Pass Learn (80%%) in every chapter first'; end if;
  avg_s := public._cw_avg2(p_unit, r.ch_stories, pl);   -- null = no stories needed
  if not public._cw_stories_ok(p_unit, r.ch_stories, pl) then raise exception 'Finish all the stories in every chapter first'; end if;
  avg_l := public._cw_learn_avg(p_unit, r.learn_grade, pl);
  fin := public._cw_fin(p_unit, r.learn_grade, r.ch_stories, pl);
  if fin < public._cw_rule('min_final') then
    raise exception '%', format('Your score is %s%%. You need at least 70%% to turn this in. Retake Learn or improve a story.', fin);
  end if;
  update public.cw_work set status = 'submitted', submitted_at = now(), story_avg = avg_s, learn_avg = avg_l, final_score = fin, updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit returning * into r;
  perform public._cw_marker(p_student_id, p_trimester, p_unit, true);
  return jsonb_build_object('ok', true, 'work', public._cw_view(r));
end $function$
;

CREATE OR REPLACE FUNCTION public.cw_teacher_list(p_teacher_pass text, p_trimester text, p_unit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return jsonb_build_object('live', (select live from public.cw_live where id = 1),
    'chapters', to_jsonb(public._cw_chapters(p_unit)),
    'terms', (select jsonb_agg(jsonb_build_object('n', n, 'term', term) order by n) from public.cw_terms where unit = p_unit),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', s.id, 'first', s.display_name, 'last', s.last_name, 'code', s.class_code,
            'status', coalesce(w.status, 'not_started'), 'learn_best', w.learn_best, 'learn_avg', public._cw_learn_avg(p_unit, coalesce(w.learn_grade, '{}'), x.plan), 'plan', x.plan,
            'ch_test', w.ch_test, 'ch_stories', w.ch_stories, 'swapped', w.swapped,
            'story_avg', public._cw_avg2(p_unit, coalesce(w.ch_stories, '{}'), x.plan), 'unit_best', w.unit_best, 'unit_tries', w.unit_tries,
            'final_score', w.final_score, 'submitted_at', w.submitted_at, 'updated_at', w.updated_at,
            'posted_score', w.posted_score, 'posted_at', w.posted_at,
            'posted_unit_score', w.posted_unit_score, 'posted_unit_at', w.posted_unit_at)
          order by s.class_code, s.last_name, s.display_name), '[]'::jsonb)
            from public.students s
            left join public.cw_work w on w.student_id = s.id and w.trimester = p_trimester and w.unit = p_unit
            left join lateral (select public._ex_plan(s.id, p_trimester) plan) x on true
           where s.trimester = p_trimester and s.class_code not ilike 'VISITOR%'));
end $function$
;

CREATE OR REPLACE FUNCTION public._cl_bundle(p_student uuid, p_trimester text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cfg jsonb; d0 date; d1 date;
begin
  select config into cfg from public.checklist_config where trimester = p_trimester;
  d0 := coalesce((cfg->>'start')::date, case p_trimester when '2026-T2' then date '2026-12-01'
                                                         when '2026-T3' then date '2027-03-08' else date '2026-09-02' end);
  d1 := coalesce((cfg->>'end')::date,   case p_trimester when '2026-T2' then date '2027-03-05'
                                                         when '2026-T3' then date '2027-06-03' else date '2026-11-20' end);
  return jsonb_build_object(
    'plan', public._ex_plan(p_student, p_trimester),   -- 2026-12-18: Excuse Plan
    'start', public._cl_start(p_student, p_trimester),   -- 2026-12-07: start-of-class items
    'reads', (select coalesce(jsonb_agg(jsonb_build_object('c', chapter, 'i', item, 'n', n, 'at', first_at)), '[]')
                from public.checklist_events where student_id = p_student and trimester = p_trimester and kind = 'read'),
    'vocab', (select coalesce(jsonb_agg(jsonb_build_object('c', chapter, 'm', item, 'n', n, 'meta', meta, 'at', last_at)), '[]')
                from public.checklist_events where student_id = p_student and trimester = p_trimester and kind = 'vocab'),
    'mastery', (select coalesce(jsonb_agg(x), '[]') from (
                  select jsonb_build_object('c', chapter, 'passed', bool_or(passed is true),
                         'attempts', count(*) filter (where finished_at is not null),
                         'fails', count(*) filter (where finished_at is not null and passed is not true),
                         'best', max(correct) filter (where finished_at is not null),
                         'first_fail', min(finished_at) filter (where passed is not true and finished_at is not null),
                         'last', max(finished_at)) x
                    from public.mastery_attempts where student_id = p_student and trimester = p_trimester group by chapter) t),
    'arcade', (select coalesce(jsonb_agg(jsonb_build_object('g', game, 'plays', plays, 'best', best, 'wins', wins)), '[]')
                 from public.arcade_scores where student_id = p_student and trimester = p_trimester),
    'trail', jsonb_build_object(
        'days', (select coalesce(jsonb_agg(day order by day), '[]') from public.trail_daily
                  where student_id = p_student and miles > 0 and day between d0 and d1),
        'finished', (select count(*) from public.trail_runs where student_id = p_student and trimester = p_trimester and status = 'done'),
        'miles', (select coalesce(max(miles), 0) from public.trail_runs where student_id = p_student and trimester = p_trimester)),
    'pet', (select jsonb_build_object('born', born_at, 'alive', alive, 'care_points', care_points,
                                      'streak', streak, 'best_streak', best_streak)
              from public.student_pets where student_id = p_student and trimester = p_trimester),
    'care', (select coalesce(jsonb_agg(jsonb_build_object('d', day, 'h', habits, 'q', quiz, 'b', backfill) order by day), '[]')
               from public.pet_care_days where student_id = p_student and trimester = p_trimester),
    'live', (select coalesce(jsonb_agg(x order by x->>'at'), '[]') from (
               select jsonb_build_object('s', ls.id, 't', ls.game_type, 'at', ls.created_at,
                      'answered', count(la.q_index), 'correct', count(la.q_index) filter (where la.is_correct)) x
                 from public.live_players lp join public.live_sessions ls on ls.id = lp.session_id
                 left join public.live_answers la on la.player_id = lp.id and la.session_id = ls.id
                where lp.student_id = p_student and ls.created_at::date between d0 and d1
                group by ls.id) t),
    'xp', jsonb_build_object(
        'verified', (select coalesce(jsonb_object_agg(source, s), '{}') from (
                       select source, sum(xp)::int s from public.xp_events
                        where student_id = p_student and trimester = p_trimester group by source) v),
        'quest_tasks', (select count(*) from public.quest_progress where student_id = p_student),
        'quest_days', (select count(*) from public.active_days ad
                        where ad.student_id = p_student and public._real_day(ad.student_id, ad.day_date))),
    'quest', (select coalesce(jsonb_agg(task_key), '[]') from public.quest_progress where student_id = p_student),
    'manual', (select coalesce(jsonb_object_agg(key, jsonb_build_object('on', checked, 'at', updated_at)), '{}')
                 from public.checklist_manual where student_id = p_student and trimester = p_trimester),
    'verify', (select coalesce(jsonb_object_agg(item, status), '{}')
                 from public.checklist_verify where student_id = p_student and trimester = p_trimester),
    'learn', (select coalesce(jsonb_object_agg(e.key, e.value), '{}') from public.cw_work w, jsonb_each(coalesce(w.learn_best, '{}'::jsonb)) e
                where w.student_id = p_student and w.trimester = p_trimester),   -- 2026-11-18: Classwork Learn best % per chapter (light track 17-28)
    'cwtests', jsonb_build_object(   -- 2026-11-30: site Chapter Tests (best % per chapter) and Unit Tests (best % per unit)
        'ch', (select coalesce(jsonb_object_agg(e.key, (e.value->>'best')::int), '{}') from public.cw_work w, jsonb_each(coalesce(w.ch_test, '{}'::jsonb)) e
                where w.student_id = p_student and w.trimester = p_trimester),
        'unit', (select coalesce(jsonb_object_agg(w.unit::text, w.unit_best), '{}') from public.cw_work w
                where w.student_id = p_student and w.trimester = p_trimester and coalesce(w.unit_tries, 0) > 0)),
    'bonus', jsonb_build_object(
        'wcq', (select jsonb_build_object('stage', stage_completed, 'submitted', is_submitted)
                  from public.weight_control_quest_progress where student_id = p_student and trimester = p_trimester limit 1),
        'projects', (select coalesce(jsonb_agg(project_key), '[]') from public.student_project_data
                      where student_id = p_student and trimester = p_trimester))
  );
end $function$
;

-- the read-only demo account can call this one, so plans stay out of it; the dashboard adds them from ex_teacher_list
CREATE OR REPLACE FUNCTION public.cl_teacher_evidence(p_teacher_pass text, p_trimester text, p_student uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  if p_student is not null then return public._cl_bundle(p_student, p_trimester) - 'plan'; end if;
  return (select coalesce(jsonb_object_agg(id, public._cl_bundle(id, p_trimester) - 'plan'), '{}')
            from public.students where trimester = p_trimester and class_code not ilike 'VISITOR%');
end $function$
;

CREATE OR REPLACE FUNCTION public._merge_students(p_keep uuid, p_drop uuid, p_last_name text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k public.students; d public.students; recent public.students; mv jsonb := '{}'::jsonb; cnt int;
        kp public.student_pets; dp public.student_pets;
begin
  if p_keep is null or p_drop is null or p_keep = p_drop then raise exception 'Pick two different accounts'; end if;
  select * into k from public.students where id = p_keep for update;
  select * into d from public.students where id = p_drop for update;
  if k.id is null or d.id is null then raise exception 'Account not found'; end if;
  if k.trimester <> d.trimester then raise exception 'Accounts are in different trimesters'; end if;

  insert into public.active_days (student_id, day_date) select p_keep, day_date from public.active_days where student_id = p_drop on conflict do nothing;
  get diagnostics cnt = row_count; mv := mv || jsonb_build_object('active_days', cnt);
  delete from public.active_days where student_id = p_drop;

  insert into public.arcade_scores (student_id, trimester, game, best, wins, plays, updated_at)
    select p_keep, trimester, game, best, wins, plays, updated_at from public.arcade_scores where student_id = p_drop
  on conflict (student_id, trimester, game) do update
    set best = greatest(arcade_scores.best, excluded.best), wins = arcade_scores.wins + excluded.wins,
        plays = arcade_scores.plays + excluded.plays, updated_at = greatest(arcade_scores.updated_at, excluded.updated_at);
  get diagnostics cnt = row_count; mv := mv || jsonb_build_object('arcade_scores', cnt);
  delete from public.arcade_scores where student_id = p_drop;

  insert into public.checklist_events (student_id, trimester, kind, chapter, item, n, meta, first_at, last_at)
    select p_keep, trimester, kind, chapter, item, n, meta, first_at, last_at from public.checklist_events where student_id = p_drop
  on conflict (student_id, trimester, kind, chapter, item) do update
    set n = checklist_events.n + excluded.n, first_at = least(checklist_events.first_at, excluded.first_at),
        last_at = greatest(checklist_events.last_at, excluded.last_at);
  get diagnostics cnt = row_count; mv := mv || jsonb_build_object('checklist_events', cnt);
  delete from public.checklist_events where student_id = p_drop;

  insert into public.checklist_manual (student_id, trimester, key, checked, updated_at)
    select p_keep, trimester, key, checked, updated_at from public.checklist_manual where student_id = p_drop
  on conflict (student_id, trimester, key) do update
    set checked = checklist_manual.checked or excluded.checked, updated_at = greatest(checklist_manual.updated_at, excluded.updated_at);
  delete from public.checklist_manual where student_id = p_drop;

  insert into public.checklist_verify (student_id, trimester, item, status, note, updated_at)
    select p_keep, trimester, item, status, note, updated_at from public.checklist_verify where student_id = p_drop
  on conflict (student_id, trimester, item) do nothing;
  delete from public.checklist_verify where student_id = p_drop;

  insert into public.pet_care_days (student_id, trimester, day, habits, quiz, backfill)
    select p_keep, trimester, day, habits, quiz, backfill from public.pet_care_days where student_id = p_drop
  on conflict (student_id, trimester, day) do update
    set habits = greatest(pet_care_days.habits, excluded.habits), quiz = greatest(pet_care_days.quiz, excluded.quiz),
        backfill = pet_care_days.backfill and excluded.backfill;
  delete from public.pet_care_days where student_id = p_drop;

  insert into public.quest_progress (student_id, task_key, completed_at)
    select p_keep, task_key, completed_at from public.quest_progress where student_id = p_drop
  on conflict (student_id, task_key) do update set completed_at = least(quest_progress.completed_at, excluded.completed_at);
  get diagnostics cnt = row_count; mv := mv || jsonb_build_object('quest_progress', cnt);
  delete from public.quest_progress where student_id = p_drop;

  insert into public.student_project_data (student_id, trimester, project_key, data, updated_at)
    select p_keep, trimester, project_key, data, updated_at from public.student_project_data where student_id = p_drop
  on conflict (student_id, trimester, project_key) do update
    set data = case when excluded.updated_at > student_project_data.updated_at then excluded.data else student_project_data.data end,
        updated_at = greatest(student_project_data.updated_at, excluded.updated_at);
  delete from public.student_project_data where student_id = p_drop;

  insert into public.weight_control_quest_progress (student_id, trimester, draft_data, stage_completed, is_submitted, submitted_at, updated_at)
    select p_keep, trimester, draft_data, stage_completed, is_submitted, submitted_at, updated_at from public.weight_control_quest_progress where student_id = p_drop
  on conflict (student_id, trimester) do update
    set draft_data = case when (excluded.is_submitted and not weight_control_quest_progress.is_submitted)
                            or (excluded.is_submitted = weight_control_quest_progress.is_submitted and excluded.stage_completed > weight_control_quest_progress.stage_completed)
                          then excluded.draft_data else weight_control_quest_progress.draft_data end,
        stage_completed = greatest(weight_control_quest_progress.stage_completed, excluded.stage_completed),
        is_submitted = weight_control_quest_progress.is_submitted or excluded.is_submitted,
        submitted_at = coalesce(weight_control_quest_progress.submitted_at, excluded.submitted_at),
        updated_at = greatest(weight_control_quest_progress.updated_at, excluded.updated_at);
  delete from public.weight_control_quest_progress where student_id = p_drop;

  insert into public.survey_answers (survey_id, student_id, trimester, choice, answered_at)
    select survey_id, p_keep, trimester, choice, answered_at from public.survey_answers where student_id = p_drop
  on conflict (survey_id, student_id) do nothing;
  delete from public.survey_answers where student_id = p_drop;

  insert into public.trail_daily (student_id, day, miles) select p_keep, day, miles from public.trail_daily where student_id = p_drop
  on conflict (student_id, day) do update set miles = greatest(trail_daily.miles, excluded.miles);
  delete from public.trail_daily where student_id = p_drop;
  insert into public.trail_members (student_id, trimester, team_id, joined_at)
    select p_keep, trimester, team_id, joined_at from public.trail_members where student_id = p_drop
  on conflict (student_id, trimester) do nothing;
  delete from public.trail_members where student_id = p_drop;
  update public.trail_runs set student_id = p_keep where student_id = p_drop;
  update public.trail_gifts set from_id = p_keep where from_id = p_drop;
  update public.trail_gifts set to_id = p_keep where to_id = p_drop;

  insert into public.xp_events (student_id, trimester, source, ref, xp, created_at)
    select p_keep, trimester, source, ref, xp, created_at from public.xp_events where student_id = p_drop
  on conflict (student_id, ref) do nothing;
  get diagnostics cnt = row_count; mv := mv || jsonb_build_object('xp_events', cnt);
  delete from public.xp_events where student_id = p_drop;

  update public.mastery_attempts set student_id = p_keep where student_id = p_drop;
  get diagnostics cnt = row_count; mv := mv || jsonb_build_object('mastery_attempts', cnt);
  update public.pet_deaths set student_id = p_keep where student_id = p_drop;
  update public.name_requests set student_id = p_keep where student_id = p_drop;
  update public.live_players set student_id = p_keep where student_id = p_drop;
  update public.duel_games set p1_student = p_keep where p1_student = p_drop;
  update public.duel_games set p2_student = p_keep where p2_student = p_drop;

  select * into kp from public.student_pets where student_id = p_keep;
  select * into dp from public.student_pets where student_id = p_drop;
  if dp.student_id is not null then
    if kp.student_id is null then
      update public.student_pets set student_id = p_keep where student_id = p_drop;
      mv := mv || jsonb_build_object('sprite', 'moved');
    else
      if coalesce(dp.care_points, 0) + coalesce(dp.knowledge_total, 0) > coalesce(kp.care_points, 0) + coalesce(kp.knowledge_total, 0) then
        delete from public.student_pets where student_id = p_keep;
        update public.student_pets set student_id = p_keep where student_id = p_drop;
        update public.student_pets set owned = coalesce((select array_agg(distinct x) from unnest(coalesce(dp.owned, '{}') || coalesce(kp.owned, '{}')) x), '{}')
         where student_id = p_keep;
        mv := mv || jsonb_build_object('sprite', 'kept ' || coalesce(dp.name, '?'));
      else
        update public.student_pets set owned = coalesce((select array_agg(distinct x) from unnest(coalesce(kp.owned, '{}') || coalesce(dp.owned, '{}')) x), '{}')
         where student_id = p_keep;
        delete from public.student_pets where student_id = p_drop;
        mv := mv || jsonb_build_object('sprite', 'kept ' || coalesce(kp.name, '?'));
      end if;
    end if;
  end if;

  recent := case when coalesce(d.last_seen, d.created_at) > coalesce(k.last_seen, k.created_at) then d else k end;
  insert into public.student_merge_log (keep_id, drop_id, drop_row, keep_row_before, moved)
    values (p_keep, p_drop, to_jsonb(d), to_jsonb(k), mv);
  insert into public.excuse_plans (student_id, trimester, plan)
    select p_keep, trimester, plan from public.excuse_plans where student_id = p_drop on conflict do nothing;   -- 2026-12-18
  delete from public.students where id = p_drop;
  update public.students set
      pin_hash = recent.pin_hash, display_name = recent.display_name, avatar = recent.avatar,
      last_name = coalesce(nullif(btrim(p_last_name), ''), k.last_name),
      created_at = least(k.created_at, d.created_at),
      last_seen = greatest(coalesce(k.last_seen, k.created_at), coalesce(d.last_seen, d.created_at))
    where id = p_keep;
  return jsonb_build_object('ok', true, 'kept', p_keep, 'name', recent.display_name,
                            'last_name', coalesce(nullif(btrim(p_last_name), ''), k.last_name), 'moved', mv);
end $function$;
