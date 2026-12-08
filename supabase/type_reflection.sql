-- type_reflection.sql — "Meet Your Type" (added 2026-12-08). Page: meet_type.html. Teacher: proof_teacher.js (Proof Check).
-- Goes with 16 Personalities. A student picks their type and says what fits and what doesn't.
-- Required (2026-12-08) before a first 16 Personalities turn-in; optional for anyone who already turned in. Private to the student and Mr. Dopp. Only adds new things; changes nothing that exists.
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

-- Orion 2026-12-08: no first 16 Personalities turn-in until the two questions are saved. Anyone with a proof row
-- already (pending, returned, approved) is not affected. This is the live pf_submit plus that one check.
-- Undo: run it again without the "Meet Your Type" if-block.
create or replace function public.pf_submit(p_student_id uuid, p_pin_hash text, p_trimester text, p_item text, p_img text, p_note text, p_check jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $function$
declare it jsonb; v_test boolean; v_status text;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  it := public._pf_item(p_trimester, p_item);
  if it is null then raise exception 'Unknown item'; end if;
  select class_code = 'TEST' into v_test from public.students where id = p_student_id;
  if not coalesce(v_test, false) and (now() at time zone 'America/Denver')::date < (it->>'due')::date - 21 then
    raise exception 'This opens % (3 weeks before it''s due).', to_char((it->>'due')::date - 21, 'Mon DD');
  end if;
  if p_img is null or length(p_img) > 700000 then raise exception 'Picture is missing or too large'; end if;
  if p_img !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then raise exception 'Picture must be a JPEG'; end if;
  if p_check is not null and pg_column_size(p_check) > 4000 then p_check := null; end if;
  -- Orion 2026-11-30: screenshots with an automatic check (AO) can only be turned in once the check passes.
  if p_item in ('ao', 'csi', 'personalities') and coalesce(p_check->>'ok', 'false') <> 'true' then
    raise exception 'This screenshot must pass the check before you can turn it in. Fix it and upload again.';
  end if;
  select status into v_status from public.proofs where student_id = p_student_id and trimester = p_trimester and item = p_item;
  if v_status = 'approved' then raise exception 'Already approved. Ask Mr. Dopp if something needs to change.'; end if;
  -- Orion 2026-12-08: Meet Your Type questions come before a first 16 Personalities turn-in.
  if p_item = 'personalities' and v_status is null
     and not exists (select 1 from public.type_reflections where student_id = p_student_id and trimester = p_trimester)
     and not exists (select 1 from public.students where id = p_student_id and is_demo) then
    raise exception 'Answer the two Meet Your Type questions first. Refresh this page to find them.';
  end if;
  insert into public.proofs (student_id, trimester, item, img, note, status, submitted_at, precheck)
       values (p_student_id, p_trimester, p_item, p_img, left(nullif(btrim(p_note), ''), 500), 'pending', now(), p_check)
  on conflict (student_id, trimester, item) do update
     set img = excluded.img, note = excluded.note, status = 'pending', score = null, precheck = excluded.precheck,
         teacher_note = null, check_note = null, reviewed_by = null, reviewed_at = null, submitted_at = now();
  return public.pf_status(p_student_id, p_pin_hash, p_trimester);
end $function$;
