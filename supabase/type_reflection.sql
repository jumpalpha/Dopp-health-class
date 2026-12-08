-- type_reflection.sql — "Meet Your Type" (added 2026-12-08). Page: meet_type.html. Teacher: proof_teacher.js (Proof Check).
-- Goes with 16 Personalities. A student picks their type and says what fits and what doesn't.
-- Optional, no points, private to the student and Mr. Dopp. Only adds new things; changes nothing that exists.
-- Undo: drop function public.ty_get(uuid,text,text), public.ty_save(uuid,text,text,text,text,text), public.ty_teacher_list(text,text);
--       drop table public.type_reflections;

create table if not exists public.type_reflections (
  student_id  uuid not null references public.students(id) on delete cascade,
  trimester   text not null,
  ptype       text not null,
  fits        text not null,
  misses      text not null,
  updated_at  timestamptz not null default now(),
  primary key (student_id, trimester)
);
alter table public.type_reflections enable row level security;   -- no policies: only the functions below touch it
revoke all on table public.type_reflections from public, anon, authenticated;

create or replace function public.ty_get(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  return (select jsonb_build_object('ptype', ptype, 'fits', fits, 'misses', misses, 'updated_at', updated_at)
            from public.type_reflections where student_id = p_student_id and trimester = p_trimester);
end $$;

create or replace function public.ty_save(p_student_id uuid, p_pin_hash text, p_trimester text, p_type text, p_fits text, p_misses text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f text := left(btrim(coalesce(p_fits, '')), 600); m text := left(btrim(coalesce(p_misses, '')), 600);
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if coalesce(p_type, '') !~ '^[IE][NS][TF][JP]$' then raise exception 'Pick your type first.'; end if;
  if length(f) < 20 or length(m) < 20 then raise exception 'Write a sentence for each question.'; end if;
  insert into public.type_reflections (student_id, trimester, ptype, fits, misses) values (p_student_id, p_trimester, p_type, f, m)
  on conflict (student_id, trimester) do update set ptype = excluded.ptype, fits = excluded.fits, misses = excluded.misses, updated_at = now();
  return public.ty_get(p_student_id, p_pin_hash, p_trimester);
end $$;

create or replace function public.ty_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('student_id', s.id, 'first', s.display_name, 'last', s.last_name, 'class_code', s.class_code,
      'ptype', r.ptype, 'fits', r.fits, 'misses', r.misses, 'updated_at', r.updated_at) order by s.class_code, lower(s.last_name), lower(s.display_name))
    from public.type_reflections r join public.students s on s.id = r.student_id
    where r.trimester = p_trimester and not coalesce(s.is_demo, false)), '[]'::jsonb);
end $$;

revoke all on function public.ty_get(uuid, text, text) from public;
revoke all on function public.ty_save(uuid, text, text, text, text, text) from public;
revoke all on function public.ty_teacher_list(text, text) from public;
grant execute on function public.ty_get(uuid, text, text) to anon, authenticated;
grant execute on function public.ty_save(uuid, text, text, text, text, text) to anon, authenticated;
grant execute on function public.ty_teacher_list(text, text) to anon, authenticated;
