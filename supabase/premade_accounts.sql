-- ============================================================
-- Pre-made student accounts (Mr. Dopp, 2026-11-30). Safe to re-run.
--
-- • Mr. Dopp's T2 roster (PowerSchool names, exactly as listed) is loaded as accounts ahead of time,
--   one per student, in class code 2627T2P# for their period. Students change names later only
--   through the existing "Change my name" request (teacher approves).
-- • A pre-made account has pin_hash = 'NEEDS_PIN' (never matches a real PIN hash, so nobody can sign
--   in with it). The first time a student taps their name on the Quest page, they create their own
--   4-digit PIN (student_first_pin). After that it is a normal account; Mr. Dopp can still reset PINs.
-- • Two students in one class may now share a last name as long as their first names differ
--   (4(A) has two Joneses and two Petersons). Old rule: one last name per class.
-- ============================================================

drop index if exists public.students_class_name_trimester;
create unique index if not exists students_class_name_trimester
  on public.students (class_code, lower(last_name), lower(display_name), trimester);

-- Does this account still need its first PIN? (Only says yes/no; reveals nothing else.)
create or replace function public.student_needs_pin(p_student_id uuid, p_trimester text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s
                  where s.id = p_student_id and s.trimester = p_trimester and s.pin_hash = 'NEEDS_PIN');
$$;

-- First sign-in: set the student's own PIN. Works only while the account still needs one.
create or replace function public.student_first_pin(p_student_id uuid, p_pin_hash text, p_trimester text)
returns table(id uuid, display_name text, avatar text, class_code text)
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_pin_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'Bad PIN'; end if;
  update public.students s set pin_hash = p_pin_hash, last_seen = now()
   where s.id = p_student_id and s.trimester = p_trimester and s.pin_hash = 'NEEDS_PIN';
  if not found then raise exception 'This account already has a PIN. Ask Mr. Dopp if you forgot it.'; end if;
  insert into public.active_days (student_id, day_date)
  values (p_student_id, (now() at time zone 'America/Denver')::date)
  on conflict (student_id, day_date) do nothing;
  return query select s.id, s.display_name, s.avatar, s.class_code from public.students s where s.id = p_student_id;
end $$;

grant execute on function public.student_needs_pin(uuid, text) to anon, authenticated;
grant execute on function public.student_first_pin(uuid, text, text) to anon, authenticated;

-- The roster itself was loaded once on 2026-11-30 (138 students, periods 1, 2, 4, 5, 6) with:
--   insert into public.students (class_code, last_name, display_name, pin_hash, trimester, last_seen)
--   values ('2627T2P1', 'Belnap', 'Kyle', 'NEEDS_PIN', '2026-T2', null), ...
--   on conflict do nothing;
