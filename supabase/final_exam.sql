-- STATUS: APPLIED 2026-11-30 (Claude, via Supabase). Question bank loaded separately (kept private, not in this repo).
-- ============================================================
-- Final Exam (doppsclass) — final_exam.html. Safe to re-run.
-- The 100-question "29 - Final Exam" from Schoology, taken on doppsclass.com:
--   * 3 tries, best score counts.
--   * Missed answers are shown only after the last (3rd) try.
--   * An open try comes back with the same questions (no re-roll); answers are kept on the device.
--   * HIDDEN until Mr. Dopp turns it on (Teacher Dashboard → Final Exam). Until then only class TEST can take it.
--   * Score is a percent; Grading Time posts the best score to the Schoology assignment "Final Exam (doppsclass)".
-- The question bank (fe_bank) holds the answer key as a hash; it is never sent to the page.
-- Same pattern as the rest of the site: RLS on, no policies, SECURITY DEFINER functions only.
-- ============================================================
create table if not exists public.fe_bank (
  n int primary key,
  q text not null,
  c jsonb not null,         -- choices, as written in Schoology
  h text not null           -- left(md5(lower(trim(correct choice))), 12)
);
alter table public.fe_bank enable row level security;

create table if not exists public.fe_live (id int primary key default 1, live boolean not null default false, changed_at timestamptz);
insert into public.fe_live (id, live) values (1, false) on conflict (id) do nothing;
alter table public.fe_live enable row level security;

create table if not exists public.fe_work (
  student_id uuid not null references public.students(id) on delete cascade,
  trimester text not null,
  tries int not null default 0,
  best int,
  scores jsonb not null default '[]',
  open_order jsonb,
  started_at timestamptz,
  posted_score int,
  posted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (student_id, trimester)
);
alter table public.fe_work enable row level security;

create or replace function public._fe_max() returns int language sql immutable as $$ select 3 $$;

create or replace function public._fe_ok(p_student_id uuid, p_pin_hash text, p_trimester text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s
                 where s.id = p_student_id and s.pin_hash = p_pin_hash and s.trimester = p_trimester
                   and ((select live from public.fe_live where id = 1) or s.class_code ilike 'TEST'));
$$;

create or replace function public.fe_status(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w public.fe_work;
begin
  if not exists (select 1 from public.students s where s.id = p_student_id and s.pin_hash = p_pin_hash and s.trimester = p_trimester) then
    raise exception 'Sign in again on the Quest page'; end if;
  if not public._fe_ok(p_student_id, p_pin_hash, p_trimester) then
    return jsonb_build_object('open', false); end if;
  select * into w from public.fe_work where student_id = p_student_id and trimester = p_trimester;
  return jsonb_build_object('open', true, 'live', (select live from public.fe_live where id = 1),
    'tries', coalesce(w.tries, 0), 'max', public._fe_max(), 'best', w.best, 'scores', coalesce(w.scores, '[]'),
    'in_progress', w.open_order is not null, 'total', (select count(*) from public.fe_bank));
end $$;

create or replace function public.fe_start(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w public.fe_work; ord jsonb;
begin
  if not public._fe_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'The Final Exam is not open yet'; end if;
  insert into public.fe_work (student_id, trimester) values (p_student_id, p_trimester) on conflict do nothing;
  select * into w from public.fe_work where student_id = p_student_id and trimester = p_trimester for update;
  if w.open_order is not null then
    ord := w.open_order;
  else
    if w.tries >= public._fe_max() then raise exception 'You have used all 3 tries. Your best score counts.'; end if;
    select jsonb_agg(n order by random()) into ord from public.fe_bank;
    update public.fe_work set open_order = ord, started_at = now(), updated_at = now()
     where student_id = p_student_id and trimester = p_trimester;
  end if;
  return jsonb_build_object('try', w.tries + 1, 'max', public._fe_max(), 'resumed', w.open_order is not null,
    'questions', (select jsonb_agg(jsonb_build_object('n', b.n, 'q', b.q, 'c', b.c) order by o.i)
                    from jsonb_array_elements_text(ord) with ordinality o(n, i) join public.fe_bank b on b.n = o.n::int));
end $$;

-- p_answers: { "<question n>": "<choice text picked>" }
create or replace function public.fe_submit(p_student_id uuid, p_pin_hash text, p_trimester text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w public.fe_work; b public.fe_bank; ans text; right_n int := 0; total int := 0; score int; reveal boolean; misses jsonb := '[]';
begin
  if not public._fe_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'The Final Exam is not open yet'; end if;
  select * into w from public.fe_work where student_id = p_student_id and trimester = p_trimester for update;
  if w.open_order is null then raise exception 'Start the exam first'; end if;
  reveal := w.tries + 1 >= public._fe_max();
  for b in select fb.* from jsonb_array_elements_text(w.open_order) with ordinality o(n, i) join public.fe_bank fb on fb.n = o.n::int order by o.i loop
    total := total + 1;
    ans := p_answers ->> b.n::text;
    if ans is not null and left(md5(lower(btrim(ans))), 12) = b.h then right_n := right_n + 1;
    else
      misses := misses || jsonb_build_array(jsonb_build_object('n', b.n, 'q', b.q, 'picked', ans,
        'correct', case when reveal then (select x from jsonb_array_elements_text(b.c) x where left(md5(lower(btrim(x))), 12) = b.h limit 1) end));
    end if;
  end loop;
  score := round(100.0 * right_n / greatest(total, 1))::int;
  update public.fe_work set tries = tries + 1, best = greatest(coalesce(best, 0), score),
         scores = scores || jsonb_build_array(jsonb_build_object('score', score, 'at', now())),
         open_order = null, started_at = null, updated_at = now()
   where student_id = p_student_id and trimester = p_trimester returning * into w;
  return jsonb_build_object('score', score, 'right', right_n, 'total', total, 'best', w.best, 'tries', w.tries,
                            'max', public._fe_max(), 'reveal', reveal, 'misses', misses);
end $$;

-- ---------- teacher ----------
create or replace function public.fe_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return jsonb_build_object('live', (select live from public.fe_live where id = 1), 'total', (select count(*) from public.fe_bank),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'first', s.display_name, 'last', s.last_name, 'code', s.class_code,
              'tries', coalesce(w.tries, 0), 'best', w.best, 'scores', coalesce(w.scores, '[]'), 'in_progress', w.open_order is not null,
              'posted_score', w.posted_score, 'posted_at', w.posted_at)
             order by s.class_code, s.last_name, s.display_name), '[]'::jsonb)
             from public.students s left join public.fe_work w on w.student_id = s.id and w.trimester = p_trimester
            where s.trimester = p_trimester and s.class_code not ilike 'VISITOR%' and s.class_code !~* 'test'));   -- demo/TEST accounts not listed
end $$;

create or replace function public.fe_teacher_live(p_teacher_pass text, p_live boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  update public.fe_live set live = coalesce(p_live, false), changed_at = now() where id = 1;
  return jsonb_build_object('ok', true, 'live', coalesce(p_live, false));
end $$;

-- the grading run records what it posted to Schoology
create or replace function public.fe_teacher_posted(p_teacher_pass text, p_trimester text, p_student uuid, p_score int)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  update public.fe_work set posted_score = p_score, posted_at = now() where student_id = p_student and trimester = p_trimester;
  return jsonb_build_object('ok', found);
end $$;

-- give a student their tries back (e.g. a lost connection); scores already earned are kept
create or replace function public.fe_teacher_reset(p_teacher_pass text, p_trimester text, p_student uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  update public.fe_work set tries = 0, open_order = null, started_at = null, updated_at = now()
   where student_id = p_student and trimester = p_trimester;
  return jsonb_build_object('ok', found);
end $$;

revoke all on function public._fe_ok(uuid, text, text) from public, anon, authenticated;
revoke all on function public.fe_status(uuid, text, text) from public;
revoke all on function public.fe_start(uuid, text, text) from public;
revoke all on function public.fe_submit(uuid, text, text, jsonb) from public;
revoke all on function public.fe_teacher_list(text, text) from public;
revoke all on function public.fe_teacher_live(text, boolean) from public;
revoke all on function public.fe_teacher_posted(text, text, uuid, int) from public;
revoke all on function public.fe_teacher_reset(text, text, uuid) from public;
grant execute on function public.fe_status(uuid, text, text) to anon, authenticated;
grant execute on function public.fe_start(uuid, text, text) to anon, authenticated;
grant execute on function public.fe_submit(uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.fe_teacher_list(text, text) to anon, authenticated;
grant execute on function public.fe_teacher_live(text, boolean) to anon, authenticated;
grant execute on function public.fe_teacher_posted(text, text, uuid, int) to anon, authenticated;
grant execute on function public.fe_teacher_reset(text, text, uuid) to anon, authenticated;
