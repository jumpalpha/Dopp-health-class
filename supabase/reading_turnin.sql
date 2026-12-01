-- STATUS: APPLIED 2026-12-01 (Claude, via Supabase). Safe to re-run.
-- Reading Check turn-in (Orion, 2026-12-01): "00c - Reading Check", 5 pts, Schoology Classwork.
-- • Points are for COMPLETING it and turning in the certificate. Reading level and speed never count.
-- • A student can turn in only after finishing at least one Reading Check this trimester.
-- • The certificate shows name + date only (never level or speed), so it stays private.
-- • Grading Time posts 5 to Schoology for every turned-in row with posted_at null, then sets posted_score/posted_at.
-- • Demo account: turn-in works on screen, nothing saved.

create table if not exists public.reading_turnins (
  student_id    uuid not null references public.students(id) on delete cascade,
  trimester     text not null,
  turned_in_at  timestamptz not null default now(),
  posted_score  int,
  posted_at     timestamptz,
  primary key (student_id, trimester)
);
alter table public.reading_turnins enable row level security;   -- no policies on purpose
revoke all on public.reading_turnins from anon, authenticated;

create or replace function public.reading_turn_in(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare demo boolean; t timestamptz;
begin
  if not public._rc_student_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select coalesce(s.is_demo, false) into demo from public.students s where s.id = p_student_id;
  if demo then return jsonb_build_object('ok', true, 'saved', false, 'turned_in_at', now()); end if;
  if not exists (select 1 from public.reading_checks where student_id = p_student_id and trimester = p_trimester) then
    raise exception 'finish the Reading Check first';
  end if;
  insert into public.reading_turnins (student_id, trimester) values (p_student_id, p_trimester)
    on conflict (student_id, trimester) do nothing;
  select turned_in_at into t from public.reading_turnins where student_id = p_student_id and trimester = p_trimester;
  return jsonb_build_object('ok', true, 'saved', true, 'turned_in_at', t);
end $$;

create or replace function public.reading_status(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.reading_checks; n int; f timestamptz; ti timestamptz;
begin
  if not public._rc_student_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select * into r from public.reading_checks
   where student_id = p_student_id and trimester = p_trimester order by taken_at desc limit 1;
  select count(*), min(taken_at) into n, f from public.reading_checks where student_id = p_student_id and trimester = p_trimester;
  select turned_in_at into ti from public.reading_turnins where student_id = p_student_id and trimester = p_trimester;
  return jsonb_build_object(
    'attempts', n,
    'can_take', true,
    'first_done_at', f,
    'turned_in_at', ti,
    'latest', case when r.id is null then null else jsonb_build_object(
      'level', r.level, 'sre_net', r.sre_net, 'taken_at', r.taken_at, 'form', r.details->>'form') end);
end $$;

create or replace function public.reading_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', btrim(coalesce(s.display_name, '') || ' ' || coalesce(s.last_name, '')),
        'class_code', s.class_code,
        'attempts', (select count(*) from public.reading_checks c where c.student_id = s.id and c.trimester = p_trimester),
        'turned_in_at', (select t.turned_in_at from public.reading_turnins t where t.student_id = s.id and t.trimester = p_trimester),
        'posted_at', (select t.posted_at from public.reading_turnins t where t.student_id = s.id and t.trimester = p_trimester),
        'latest', (select jsonb_build_object('level', c.level, 'maze_pct', c.maze_pct, 'sre_net', c.sre_net, 'sre_acc', c.sre_acc,
                          'minutes', c.minutes, 'flags', c.flags, 'taken_at', c.taken_at, 'retake_ok', c.retake_ok, 'details', c.details)
                     from public.reading_checks c where c.student_id = s.id and c.trimester = p_trimester
                    order by c.taken_at desc limit 1),
        'history', (select coalesce(jsonb_agg(jsonb_build_object('level', c.level, 'sre_net', c.sre_net, 'sre_acc', c.sre_acc, 'maze_pct', c.maze_pct,
                            'minutes', c.minutes, 'flags', c.flags, 'taken_at', c.taken_at) order by c.taken_at), '[]'::jsonb)
                      from public.reading_checks c where c.student_id = s.id and c.trimester = p_trimester))
      order by s.class_code, lower(s.last_name), lower(s.display_name))
    from public.students s
   where s.trimester = p_trimester and not s.is_demo
     and not coalesce(public._is_visitor(s.class_code), false)), '[]'::jsonb);
end $$;

grant execute on function public.reading_turn_in(uuid, text, text) to anon, authenticated;
grant execute on function public.reading_status(uuid, text, text) to anon, authenticated;
grant execute on function public.reading_teacher_list(text, text) to anon, authenticated;
