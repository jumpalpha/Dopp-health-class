-- STATUS: APPLIED 2026-11-30 (Claude, via Supabase). Safe to re-run.
-- 3-week work window (Orion, 2026-11-30): graded work opens 3 weeks before its due date.
--   Chapter work (Learn, stories, Chapter Test) for a chapter opens on (chapter due date - 21 days).
--   Unit work (Unit Test, Turn In) opens on (unit due date - 21 days); unit due = the latest due date of its chapters.
--   Due dates come from checklist_config.targets for the term (the same dates as Schoology).
--   Chapters with no due date (the light track: 17-26, 28) are not locked. Class TEST (Mr. Dopp, Pilot) is never locked.
--   Submitting (learn/test answers already started) is never blocked; only starting/saving new work is.
create or replace function public._cw_due(p_trimester text, p_ch int) returns date
language sql stable security definer set search_path = public as $$
  select (config->'targets'->>p_ch::text)::date from public.checklist_config where trimester = p_trimester;
$$;

create or replace function public._cw_window(p_student uuid, p_trimester text, p_unit int, p_ch int) returns void
language plpgsql stable security definer set search_path = public as $$
declare due date; opens date; today date := (now() at time zone 'America/Denver')::date;
begin
  if exists (select 1 from public.students where id = p_student and class_code ilike 'TEST') then return; end if;
  if p_ch is not null then
    due := public._cw_due(p_trimester, p_ch);
  else
    select max(public._cw_due(p_trimester, c)) into due from unnest(public._cw_chapters(p_unit)) c;
  end if;
  if due is null then return; end if;
  opens := due - 21;
  if today < opens then
    raise exception '%', format('%s opens %s (3 weeks before it''s due %s). Read ahead and practice until then!',
      case when p_ch is null then 'Unit ' || p_unit || ' Test and Turn In' else 'Chapter ' || p_ch || ' Classwork and Test' end,
      to_char(opens, 'Dy Mon FMDD'), to_char(due, 'Dy Mon FMDD'));
  end if;
end $$;
revoke all on function public._cw_window(uuid, text, int, int) from public, anon, authenticated;

-- when each chapter / unit opens, for the page to show (null = no lock)
create or replace function public.cw_windows(p_trimester text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ch', (select coalesce(jsonb_object_agg(k, ((v #>> '{}')::date - 21)), '{}') from public.checklist_config, jsonb_each(config->'targets') e(k, v) where trimester = p_trimester),
    'unit', (select coalesce(jsonb_object_agg(u, d - 21), '{}') from (
               select t.unit u, max(public._cw_due(p_trimester, t.chapter)) d from (select distinct unit, chapter from public.cw_terms) t group by t.unit) x where d is not null));
$$;
grant execute on function public.cw_windows(text) to anon, authenticated;

-- patch the start/save functions: right after the _cw_ok check
do $do$
declare f text; d text; ok text := 'if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception ''Classwork is not open yet''; end if;';
  calls jsonb := jsonb_build_object(
    'public.cw_learn_start(uuid,text,text,int,int)',             'perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);',
    'public.cw_test_start(uuid,text,text,int,int)',              'perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);',
    'public.cw_story_open2(uuid,text,text,int,int,int)',         'perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);',
    'public.cw_story_save2(uuid,text,text,int,int,int,int,int,text)', 'perform public._cw_window(p_student_id, p_trimester, p_unit, p_ch);',
    'public.cw_submit(uuid,text,text,int)',                      'perform public._cw_window(p_student_id, p_trimester, p_unit, null);');
begin
  for f in select jsonb_object_keys(calls) loop
    d := pg_get_functiondef(f::regprocedure);
    if position('_cw_window' in d) = 0 then
      if position(ok in d) = 0 then raise exception 'patch point not found in %', f; end if;
      d := regexp_replace(d, regexp_replace(ok, '([().|*+?^$\[\]{}\\])', '\\\1', 'g'), ok || E'\n  ' || (calls->>f));
      execute d;
    end if;
  end loop;
end $do$;
