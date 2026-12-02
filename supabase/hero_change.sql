-- ============================================================
-- hero_change.sql — students change their own Quest hero (2026-12-02). Safe to re-run. Additive only.
--   * The hero is students.avatar (one of the 8 emoji drawn by hero_art.js).
--   * Student must be signed in (id + PIN hash + trimester), same check as verify_student_pin,
--     including its wrong-PIN counter (_rl_*). Wrong PINs return an error object instead of raising,
--     so the failure count is not rolled back.
--   * No teacher approval and no limit on how often (it's just a picture).
-- ============================================================

create or replace function public.set_student_avatar(p_student_id uuid, p_pin_hash text, p_trimester text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  k  text := 'stu:' || coalesce(p_student_id::text, '');
  av text := btrim(replace(coalesce(p_avatar, ''), U&'\FE0F', ''));
begin
  if av not in ('⚔', '🛡', '🏹', '🧙', '🦸', '🧝', '🦊', '🐉') then
    return jsonb_build_object('ok', false, 'error', 'Pick one of the 8 heroes.');
  end if;
  if public._rl_blocked(k) then
    return jsonb_build_object('ok', false, 'error', 'Too many wrong PINs — wait a few minutes and try again.');
  end if;
  update public.students set avatar = av
   where id = p_student_id and pin_hash = p_pin_hash and trimester = p_trimester;
  if found then
    perform public._rl_clear(k);
    return jsonb_build_object('ok', true, 'avatar', av);
  end if;
  if exists (select 1 from public.students where id = p_student_id and trimester = p_trimester) then
    perform public._rl_fail(k);
  end if;
  return jsonb_build_object('ok', false, 'error', 'Login expired — sign in again.');
end $$;

revoke all on function public.set_student_avatar(uuid, text, text, text) from public;
grant execute on function public.set_student_avatar(uuid, text, text, text) to anon, authenticated;
