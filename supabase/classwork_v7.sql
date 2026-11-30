-- STATUS: APPLIED 2026-11-30 (Claude, via Supabase).
-- Classwork v7 (run after classwork_v6.sql). Safe to re-run.
-- Closes the "peek and restart" hole on Chapter and Unit Tests:
--  * An open (started, not turned in) test is RESUMED with the same questions instead of re-rolled.
--  * Starting a test now starts the 15-minute retake wait too (before, only turning it in did).
-- * Unit Tests are 40 questions (2x a Chapter Test: about 16 reasoning + 24 recall). Chapter Tests stay 20.
-- Rollback: re-run the cw_test_start function from supabase/classwork_v4.sql.
create or replace function public.cw_test_start(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit int, p_ch int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.cw_work; chs int[]; ids text[]; nr int := public._cw_rule('reason_n'); n int := public._cw_rule('quiz_n');
        v_kind text := case when p_ch is null then 'unit' else 'ch' end; wk text := coalesce('T' || p_ch, 'U');
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  if p_ch is null then
    nr := nr * 2; n := n * 2;   -- Unit Test: 40 questions, worth twice a Chapter Test
    if r.status <> 'submitted' and (not public._cw_all_learned(p_unit, r.learn_best) or public._cw_avg2(p_unit, r.ch_stories) is null) then
      raise exception 'Finish Learn and the stories in every chapter first';
    end if;
    chs := public._cw_chapters(p_unit);
  else
    if not public._cw_ch_open(p_unit, r.learn_best, p_ch) or not public._cw_learn_ok(p_unit, r.learn_best, p_ch) then
      raise exception 'Pass Learn (80%%) for this chapter first'; end if;
    chs := array[p_ch];
  end if;
  -- same test already open: give the same questions back (no re-roll)
  if r.test_key is not null and r.test_key->>'kind' = v_kind and (r.test_key->'ch') is not distinct from to_jsonb(p_ch) then
    return jsonb_build_object('kind', v_kind, 'chapter', p_ch, 'ids', r.test_key->'ids', 'resumed', true);
  end if;
  if public._cw_wait(r.last_try, wk) > 0 then
    raise exception '%', format('You can retake this test in %s min. Review your missed questions while you wait.', ceil(public._cw_wait(r.last_try, wk) / 60.0));
  end if;
  select array_agg(id) into ids from (
    (select id from public.cw_bank where chapter = any(chs) and kind = 'reason' order by random() limit nr)) a;
  ids := coalesce(ids, '{}');
  ids := ids || array(select id from public.cw_bank where chapter = any(chs) and kind = 'recall' and id <> all(ids)
                       order by random() limit n - coalesce(array_length(ids, 1), 0));
  select array_agg(x order by random()) into ids from unnest(ids) x;
  update public.cw_work set test_key = jsonb_build_object('kind', v_kind, 'ch', p_ch, 'ids', to_jsonb(ids), 'started_at', now()),
         last_try = last_try || jsonb_build_object(wk, now()),
         updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit;
  return jsonb_build_object('kind', v_kind, 'chapter', p_ch, 'ids', to_jsonb(ids));
end $$;
revoke all on function public.cw_test_start(uuid, text, text, int, int) from public;
grant execute on function public.cw_test_start(uuid, text, text, int, int) to anon, authenticated;

-- _cw_view also reports which chapter's test is open ('test_ch'), so the page can offer "Resume".
do $do$
declare d text := pg_get_functiondef('public._cw_view(public.cw_work)'::regprocedure);
begin
  if position('''test_ch''' in d) = 0 then
    d := replace(d, '''test_open'', r.test_key ->> ''kind'')', '''test_open'', r.test_key ->> ''kind'', ''test_ch'', r.test_key -> ''ch'')');
    execute d;
  end if;
end $do$;

-- 2026-11-30: Unit Tests = 40 questions (nr * 2, n * 2 when p_ch is null), and the Chapter 12 Test (Dance Day)
-- is one fixed True/False question, id 'dance12' (cw_bank chapter 0 so it is never drawn at random; answer True).
-- Both were applied as patches to the live cw_test_start:
--   after "if p_ch is null then":                 nr := nr * 2; n := n * 2;
--   after the "order by random()" shuffle line:   if p_ch = 12 then ids := array['dance12']; end if;
insert into public.cw_bank (id, chapter, kind, h) values ('dance12', 0, 'recall', left(md5('true'), 12))
on conflict (id) do update set chapter = excluded.chapter, kind = excluded.kind, h = excluded.h;

-- 2026-11-30: Chapter 27 moved from Classwork Unit 9 to Unit 5 (Schoology "17 - Unit 5 (Ch 13, 14, 15, 16 & 27)").
-- tools/build_classwork.js now has Unit 5 = [13,14,15,16,27], Unit 9 = [26,28]; classwork_data.js and
-- classwork_terms.sql were rebuilt. Live cw_terms was updated in place (units 1-8 numbering unchanged; Unit 5 adds
-- n 95-114 for Ch 27; Unit 9 Ch 28 renumbered 21-41) and verified identical to the rebuilt list.
-- Unit 5 Classwork + Unit 5 Test now include Chapter 27.
