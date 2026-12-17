-- 2026-12-17: "Move on" is a CHOICE after a 2nd honest try that misses the bar.
-- Vocab games (flashcard, speedquiz, wordbuild, conceptmap): 70% bar. Classwork Learn: 80% bar.
-- Finished-but-low rounds are counted in cl_vocab_fails; from the 2nd one the student may choose to move on.
-- Learn no longer clears itself on try 2 (learn_two_tries.sql); the student taps "Move on" (cw_learn_move_on).
-- "Round not finished" / "too fast" still never count.

create table if not exists public.cl_vocab_fails (
  student_id uuid not null, trimester text not null, chapter int not null, item text not null,
  n int not null default 0, best_pct int not null default 0, last_at timestamptz not null default now(),
  primary key (student_id, trimester, chapter, item));
alter table public.cl_vocab_fails enable row level security;   -- no policies: only the security-definer functions touch it

CREATE OR REPLACE FUNCTION public.cl_log(p_student_id uuid, p_pin_hash text, p_trimester text, p_kind text, p_chapter integer, p_item text, p_meta jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare tot int; ans int; cor int; ms int; sec int; pct int; m jsonb := coalesce(p_meta, '{}'::jsonb); r public.checklist_events; f public.cl_vocab_fails;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if p_chapter is null or p_chapter < 1 or p_chapter > 28 then raise exception 'bad chapter'; end if;
  if pg_column_size(m) > 2000 then raise exception 'too big'; end if;

  if p_kind = 'read' then
    if p_item !~ '^s([1-9]|1[0-9])$' then raise exception 'bad section'; end if;
    sec := coalesce((m->>'sec')::int, 0);
    if sec < 10 then raise exception 'not read long enough'; end if;
    m := jsonb_build_object('sec', sec, 'of', least(greatest(coalesce((m->>'of')::int, 0), 0), 19));
  elsif p_kind = 'vocab' then
    if p_item not in ('flashcard', 'speedquiz', 'wordbuild', 'conceptmap') then raise exception 'bad mode'; end if;
    tot := coalesce((m->>'total')::int, 0); ans := coalesce((m->>'answered')::int, 0);
    cor := coalesce((m->>'correct')::int, 0); ms := coalesce((m->>'ms')::int, 0);
    if tot < 4 or tot > 80 or ans > tot or cor > ans or cor < 0 then raise exception 'bad round'; end if;
    if ans * 10 < tot * 8 then raise exception 'round not finished'; end if;
    if ms < ans * 1200 then raise exception 'round too fast'; end if;
    pct := (cor * 100) / tot;
    if cor * 10 < tot * 7 then   -- under 70%: count the honest try; from the 2nd one they may choose to move on
      insert into public.cl_vocab_fails as v (student_id, trimester, chapter, item, n, best_pct)
      values (p_student_id, p_trimester, p_chapter, p_item, 1, pct)
      on conflict (student_id, trimester, chapter, item)
      do update set n = v.n + case when v.last_at > now() - interval '5 seconds' then 0 else 1 end,
                    best_pct = greatest(v.best_pct, excluded.best_pct), last_at = now()
      returning * into f;
      return jsonb_build_object('ok', false, 'reason', 'score below 70%', 'pct', pct, 'tries', f.n,
        'can_move_on', f.n >= 2 and not exists (select 1 from public.checklist_events e where e.student_id = p_student_id
            and e.trimester = p_trimester and e.kind = 'vocab' and e.chapter = p_chapter and e.item = p_item));
    end if;
    m := jsonb_build_object('total', tot, 'answered', ans, 'correct', cor, 'pct', pct);
  else
    raise exception 'bad kind';
  end if;

  select * into r from public.checklist_events
   where student_id = p_student_id and trimester = p_trimester and kind = p_kind and chapter = p_chapter and item = p_item
   for update;
  if r.student_id is null then
    insert into public.checklist_events (student_id, trimester, kind, chapter, item, meta)
    values (p_student_id, p_trimester, p_kind, p_chapter, p_item,
            case when p_kind = 'vocab' then m || jsonb_build_object('first_pct', pct, 'best_pct', pct) else m end)
    returning * into r;
  elsif r.last_at > now() - interval '5 seconds' then
    return jsonb_build_object('ok', true, 'n', r.n, 'dup', true);
  else
    update public.checklist_events set n = n + 1, last_at = now(),
           meta = case when p_kind = 'vocab'
                       then r.meta || m || jsonb_build_object('best_pct', greatest(coalesce((r.meta->>'best_pct')::int, 0), pct),
                                                              'first_pct', coalesce((r.meta->>'first_pct')::int, pct))
                       else r.meta end
     where student_id = r.student_id and trimester = r.trimester and kind = r.kind and chapter = r.chapter and item = r.item
    returning * into r;
  end if;
  return jsonb_build_object('ok', true, 'n', r.n);
end $function$;

-- student chose "Move on" after 2+ finished vocab rounds under 70%
create or replace function public.cl_vocab_move_on(p_student_id uuid, p_pin_hash text, p_trimester text, p_chapter integer, p_item text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare f public.cl_vocab_fails;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select * into f from public.cl_vocab_fails where student_id = p_student_id and trimester = p_trimester and chapter = p_chapter and item = p_item;
  if f.n is null or f.n < 2 then raise exception 'Finish two full rounds first'; end if;
  insert into public.checklist_events (student_id, trimester, kind, chapter, item, meta)
  values (p_student_id, p_trimester, 'vocab', p_chapter, p_item,
          jsonb_build_object('pct', f.best_pct, 'first_pct', f.best_pct, 'best_pct', f.best_pct, 'moved_on', true, 'tries', f.n))
  on conflict do nothing;
  return jsonb_build_object('ok', true, 'pct', f.best_pct);
end $function$;
revoke all on function public.cl_vocab_move_on(uuid, text, text, integer, text) from public;
grant execute on function public.cl_vocab_move_on(uuid, text, text, integer, text) to anon, authenticated, service_role;

-- Classwork Learn: 2nd try no longer clears itself; it offers the choice
CREATE OR REPLACE FUNCTION public.cw_learn_submit(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer, p_answers jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare tries int; sm int; reveal boolean; r public.cw_work; k jsonb; ch int; i int := 0; w int; pick int; right_n int := 0; total int; score int; misses jsonb := '[]'; d jsonb; best int;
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
  reveal := best >= public._cw_rule('learn_pass') or tries >= 2;
  if not reveal then
    select coalesce(jsonb_agg(m - 'def'), '[]') into misses from jsonb_array_elements(misses) m;
  end if;
  update public.cw_work set learn_key = null,
         learn_sum = learn_sum || jsonb_build_object(ch::text, sm),
         learn_grade = learn_grade || jsonb_build_object(ch::text, round(sm::numeric / tries)::int),
         last_try = last_try || jsonb_build_object('L' || ch, now()),
         learn_best = learn_best || jsonb_build_object(ch::text, best),
         learn_tries = learn_tries || jsonb_build_object(ch::text, tries),
         updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit returning * into r;
  return jsonb_build_object('chapter', ch, 'score', score, 'right', right_n, 'total', total, 'best', best,
                            'passed', best >= public._cw_rule('learn_pass'),
                            'can_move_on', not public._cw_learn_ok(p_unit, r.learn_best, ch) and tries >= 2,
                            'misses', misses, 'reveal', reveal, 'tries', tries, 'grade', round(sm::numeric / tries)::int, 'work', public._cw_view(r));
end $function$;

create or replace function public.cw_learn_move_on(p_student_id uuid, p_pin_hash text, p_trimester text, p_unit integer, p_ch integer)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare r public.cw_work;
begin
  if not public._cw_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'Classwork is not open yet'; end if;
  r := public._cw_row(p_student_id, p_trimester, p_unit);
  if r.status = 'submitted' then raise exception 'This unit is turned in'; end if;
  if coalesce((r.learn_tries->>(p_ch::text))::int, 0) < 2 then raise exception 'Finish two tries first'; end if;
  update public.cw_work set learn_best = learn_best || jsonb_build_object('ok' || p_ch, true), updated_at = now()
   where student_id = p_student_id and trimester = p_trimester and unit = p_unit returning * into r;
  return public._cw_view(r);
end $function$;
revoke all on function public.cw_learn_move_on(uuid, text, text, integer, integer) from public;
grant execute on function public.cw_learn_move_on(uuid, text, text, integer, integer) to anon, authenticated, service_role;
