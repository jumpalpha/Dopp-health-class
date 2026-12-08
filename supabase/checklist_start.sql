-- checklist_start.sql (Orion, 2026-12-07). APPLIED LIVE 2026-12-07 as migration "checklist_start". Safe to re-run.
-- "Start of class" items now count toward the Checklist % (and so the 300-point Schoology Checklist Progress):
-- welcome letter, Reading Check, CSI proof, AO proof, 16 Personalities, 25 Things. From T2 on (T1 returns null).
-- _cl_bundle gets one new key, 'start'. Turned-in status only: never reading level or speed.

create table if not exists public.welcome_letter_reads (
  student_id uuid not null references public.students(id) on delete cascade,
  trimester  text not null,
  read_at    timestamptz not null default now(),
  primary key (student_id, trimester)
);
alter table public.welcome_letter_reads enable row level security;   -- no policies on purpose
revoke all on public.welcome_letter_reads from anon, authenticated;

-- start.html calls this once the student reached the end of the letter with 15+ seconds on screen. Demo: nothing saved.
create or replace function public.welcome_letter_read(p_student_id uuid, p_pin_hash text, p_trimester text, p_sec int)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._rc_student_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if coalesce(p_sec, 0) < 15 then raise exception 'not read long enough'; end if;
  if not exists (select 1 from public.students where id = p_student_id and is_demo) then
    insert into public.welcome_letter_reads (student_id, trimester) values (p_student_id, p_trimester) on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.welcome_letter_read(uuid, text, text, int) from public;
grant execute on function public.welcome_letter_read(uuid, text, text, int) to anon, authenticated;

create or replace function public._cl_start(p_student uuid, p_trimester text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when p_trimester = '2026-T1' then null else jsonb_build_object(
    'letter', (select read_at from public.welcome_letter_reads where student_id = p_student and trimester = p_trimester),
    'reading', jsonb_build_object(
      'done', exists (select 1 from public.reading_checks where student_id = p_student and trimester = p_trimester),
      'turned_in', (select turned_in_at from public.reading_turnins where student_id = p_student and trimester = p_trimester)),
    'proofs', (select coalesce(jsonb_object_agg(i->>'key', jsonb_build_object('due', i->>'due', 'pts', (i->>'pts')::int, 'status', p.status, 'score', p.score)), '{}')
                 from jsonb_array_elements(public._pf_items(p_trimester)) i
                 left join public.proofs p on p.student_id = p_student and p.trimester = p_trimester and p.item = i->>'key'
                where i->>'key' in ('csi', 'ao', 'personalities', 'imagemaker')),   -- imagemaker added 2026-12-08
    'things', case when public._tt_due(p_trimester) is null then null
                   else public._tt_score(p_student, p_trimester) || jsonb_build_object('due', public._tt_due(p_trimester)) end) end;
$$;
revoke all on function public._cl_start(uuid, text) from public, anon, authenticated;

do $do$
declare def text; new text;
begin
  def := pg_get_functiondef('public._cl_bundle(uuid, text)'::regprocedure);
  if def like '%_cl_start%' then return; end if;
  new := regexp_replace(def, 'return jsonb_build_object\(\s*''reads''', E'return jsonb_build_object(\n    ''start'', public._cl_start(p_student, p_trimester),   -- 2026-12-07: start-of-class items\n    ''reads''');
  if new = def then raise exception '_cl_bundle not patched'; end if;
  execute new;
end $do$;
