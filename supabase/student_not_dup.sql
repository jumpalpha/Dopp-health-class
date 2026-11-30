-- STATUS: APPLIED 2026-11-30 (Claude, via Supabase).
-- "Not the same person" for the Teacher Dashboard's Duplicate accounts card (2026-11-30)
-- Paste-safe. Rollback: re-run supabase/student_merge.sql's teacher_dup_candidates, then
--   drop function public.teacher_mark_not_dup(text, uuid, uuid); drop table public.student_not_dup;

create table if not exists public.student_not_dup (
  a_id uuid not null,
  b_id uuid not null,
  marked_at timestamptz not null default now(),
  primary key (a_id, b_id),
  check (a_id < b_id)
);
alter table public.student_not_dup enable row level security;   -- no public access

create or replace function public.teacher_mark_not_dup(p_teacher_pass text, p_a uuid, p_b uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'Wrong teacher passphrase'; end if;
  if p_a is null or p_b is null or p_a = p_b then raise exception 'Pick two different accounts'; end if;
  insert into public.student_not_dup (a_id, b_id) values (least(p_a, p_b), greatest(p_a, p_b)) on conflict do nothing;
  return true;
end $$;
grant execute on function public.teacher_mark_not_dup(text, uuid, uuid) to anon, authenticated;

-- same as student_merge.sql, but skips pairs marked "not the same person"
create or replace function public.teacher_dup_candidates(p_teacher_pass text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t text;
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'Wrong teacher passphrase'; end if;
  select trimester into t from public.site_term where id = 1;
  return coalesce((
    with s as (
      select st.*, coalesce((select sum(x.xp) from public.xp_events x where x.student_id = st.id and x.trimester = t), 0) as xp,
             (select count(*) from public.active_days d where d.student_id = st.id) as days,
             (select count(*) from public.arcade_scores a where a.student_id = st.id and a.trimester = t) as games,
             (select p.name from public.student_pets p where p.student_id = st.id) as pet
      from public.students st where st.trimester = t and st.class_code !~* 'test'
    ), j as (
      select s1 as a, s2 as b from s s1 join s s2
        on s1.class_code = s2.class_code and s1.id < s2.id
       and (lower(btrim(s1.display_name)) = lower(btrim(s2.display_name))
            or lower(btrim(s1.last_name)) = lower(btrim(s2.display_name))
            or lower(btrim(s2.last_name)) = lower(btrim(s1.display_name)))
       and not exists (select 1 from public.student_not_dup n where n.a_id = s1.id and n.b_id = s2.id)
    )
    select jsonb_agg(jsonb_build_object(
      'period', public._arcade_group((a).class_code),
      'accounts', jsonb_build_array(
        jsonb_build_object('id', (a).id, 'display', (a).display_name, 'last', (a).last_name, 'created', (a).created_at, 'seen', coalesce((a).last_seen, (a).created_at), 'xp', (a).xp, 'days', (a).days, 'games', (a).games, 'pet', (a).pet,
                           'first_as_last', lower(btrim((a).last_name)) = lower(btrim((a).display_name))),
        jsonb_build_object('id', (b).id, 'display', (b).display_name, 'last', (b).last_name, 'created', (b).created_at, 'seen', coalesce((b).last_seen, (b).created_at), 'xp', (b).xp, 'days', (b).days, 'games', (b).games, 'pet', (b).pet,
                           'first_as_last', lower(btrim((b).last_name)) = lower(btrim((b).display_name))))
    ) order by public._arcade_group((a).class_code), lower((a).display_name))
    from j
  ), '[]'::jsonb);
end $$;
grant execute on function public.teacher_dup_candidates(text) to anon, authenticated;
