-- 2026-12-17: Classwork Learn (vocab match) — after a 2nd try that's still under 80%, the student may move on.
-- The real best score is kept in learn_best[ch]; a cleared chapter gets learn_best['ok<ch>'] = true.
-- Grade is still the average of all tries. Rollback: re-run _cw_learn_ok / cw_learn_submit from classwork_v4.sql + live defs.

create or replace function public._cw_learn_ok(p_unit integer, p_lb jsonb, p_ch integer)
 returns boolean language sql stable set search_path to 'public', 'extensions'
as $function$
  select coalesce((p_lb->>(p_ch::text))::int, 0) >= public._cw_rule('learn_pass')
      or coalesce((p_lb->>('ok' || p_ch))::boolean, false);
$function$;

CREATE OR REPLACE FUNCTION public.cw_learn_submit(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer, p_answers jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare tries int; sm int; reveal boolean; r public.cw_work; k jsonb; ch int; i int := 0; w int; pick int; right_n int := 0; total int; score int; misses jsonb := '[]'; d jsonb; best int; cleared boolean;
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  k := r.learn_key; if k is null then raise exception 'Start Learn first'; end if;
  ch := (k->>'ch')::int; total := jsonb_array_length(k->'words');
  for w in select (x)::int from jsonb_array_elements_text(k->'words') x loop
    pick := case when jsonb_typeof(p_answers->i) = 'number' then (p_answers->>i)::int else -1 end;
    d := k->'defs'->pick;
    if d is not null and (d->>0)::int = p_unit and (d->>1)::int = w then right_n := right_n + 1;
    else misses := misses || jsonb_build_array(jsonb_build_object('i', i,
           'term', (select term from public.cw_terms where unit = p_unit and n = w),
           'def',  (select def  from public.cw_terms where unit = p_unit and n = w)));
    end if;
    i := i + 1;
  end loop;
  score := round(100.0 * right_n / greatest(total, 1))::int;
  best := greatest(coalesce((r.learn_best->>(ch::text))::int, 0), score);
  tries := coalesce((r.learn_tries->>(ch::text))::int, 0) + 1;
  sm := coalesce((r.learn_sum->>(ch::text))::int, 0) + score;
  cleared := best < public._cw_rule('learn_pass') and tries >= 2;   -- 2nd try: move on with any score
  reveal := best >= public._cw_rule('learn_pass') or tries >= 2;     -- show right definitions so they can review
  if not reveal then
    select coalesce(jsonb_agg(m - 'def'), '[]') into misses from jsonb_array_elements(misses) m;
  end if;
  update public.cw_work set learn_key = null,
         learn_sum = learn_sum || jsonb_build_object(ch::text, sm),
         learn_grade = learn_grade || jsonb_build_object(ch::text, round(sm::numeric / tries)::int),
         last_try = last_try || jsonb_build_object('L' || ch, now()),
         learn_best = learn_best || jsonb_build_object(ch::text, best)
                      || case when cleared then jsonb_build_object('ok' || ch, true) else '{}'::jsonb end,
         learn_tries = learn_tries || jsonb_build_object(ch::text, tries),
         updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit returning * into r;
  return jsonb_build_object('chapter', ch, 'score', score, 'right', right_n, 'total', total, 'best', best,
                            'passed', best >= public._cw_rule('learn_pass'), 'cleared', cleared,
                            'misses', misses, 'reveal', reveal, 'tries', tries, 'grade', round(sm::numeric / tries)::int, 'work', public._cw_view(r));
end $function$;

-- Students who already have 2+ tries under 80% can move on now too
update public.cw_work w set learn_best = w.learn_best || x.oks, updated_at = now()
from (select w2.student_id, w2.trimester, w2.unit, jsonb_object_agg('ok' || t.key, true) oks
        from public.cw_work w2, jsonb_each_text(w2.learn_tries) t
       where t.value::int >= 2 and coalesce((w2.learn_best->>t.key)::int, 0) < public._cw_rule('learn_pass')
         and w2.status <> 'submitted'
       group by 1, 2, 3) x
where w.student_id = x.student_id and w.trimester = x.trimester and w.unit = x.unit;
