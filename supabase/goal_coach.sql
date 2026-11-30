-- goal_coach.sql — Goal Writing Coach (added 2026-11-30, T2 on). Page: goal_coach.html. Teacher: gc_teacher.js.
-- One Main Goal, 3 Supporting Goals, and 3 more under each Supporting Goal (13 goals). The coach teaches
-- S.M.A.R.T. as students write and checks each goal (Specific, Measurable, Achievable, Relevant, Time-bound).
-- Grading (Orion): Main Goal 50%, the 3 Supporting Goals 30%, the 9 under them 20%; partial credit by SMART
-- parts met. Schoology "09 - Goal Writing", 100 pts, id 8664748496, due Dec 18 (opens 21 days before).
-- The page's checker gives an estimate (est); Grading Time reads the goals and makes the final call.

create table if not exists public.goal_work (
  student_id    uuid not null references public.students(id) on delete cascade,
  trimester     text not null,
  data          jsonb not null default '{}'::jsonb,   -- { goals: { main, s1, s2, s3, s1a..s3c: { text, how, why } } }
  est           jsonb,                                -- the page's SMART check: { score, parts: {...} }
  status        text not null default 'draft',        -- draft | submitted
  submitted_at  timestamptz,
  updated_at    timestamptz not null default now(),
  posted_score  int, posted_at timestamptz,
  primary key (student_id, trimester)
);
alter table public.goal_work enable row level security;

create or replace function public._gc_due(p_trimester text) returns date language sql immutable as $$
  select case when p_trimester = '2026-T2' then date '2026-12-18' else null end;
$$;

create or replace function public.gc_get(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare g public.goal_work;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select * into g from public.goal_work where student_id = p_student_id and trimester = p_trimester;
  return jsonb_build_object('due', public._gc_due(p_trimester), 'opens', public._gc_due(p_trimester) - 21,
    'data', coalesce(g.data, '{}'::jsonb), 'est', g.est, 'status', coalesce(g.status, 'draft'),
    'submitted_at', g.submitted_at, 'posted_score', g.posted_score,
    'test', exists (select 1 from public.students where id = p_student_id and class_code = 'TEST'));
end $$;

create or replace function public.gc_save(p_student_id uuid, p_pin_hash text, p_trimester text, p_data jsonb, p_est jsonb, p_submit boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d date := public._gc_due(p_trimester);
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if d is null then raise exception 'Goal Writing isn''t part of this trimester.'; end if;
  if (now() at time zone 'America/Denver')::date < d - 21
     and not exists (select 1 from public.students where id = p_student_id and class_code = 'TEST') then
    raise exception 'Goal Writing opens % (3 weeks before it''s due).', to_char(d - 21, 'Mon DD');
  end if;
  if jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 40000 then raise exception 'Save is too large'; end if;
  if p_est is not null and pg_column_size(p_est) > 4000 then p_est := null; end if;
  insert into public.goal_work (student_id, trimester, data, est, status, submitted_at, updated_at)
       values (p_student_id, p_trimester, p_data, p_est, case when p_submit then 'submitted' else 'draft' end, case when p_submit then now() end, now())
  on conflict (student_id, trimester) do update
     set data = excluded.data, est = excluded.est, updated_at = now(),
         status = case when p_submit then 'submitted' else public.goal_work.status end,
         submitted_at = case when p_submit then now() else public.goal_work.submitted_at end;
  return public.gc_get(p_student_id, p_pin_hash, p_trimester);
end $$;

create or replace function public.gc_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'first', s.display_name, 'last', s.last_name, 'class_code', s.class_code,
      'status', coalesce(g.status, 'none'), 'est', g.est, 'data', g.data, 'updated_at', g.updated_at, 'submitted_at', g.submitted_at,
      'posted_score', g.posted_score) order by s.class_code, lower(s.last_name), lower(s.display_name))
    from public.students s left join public.goal_work g on g.student_id = s.id and g.trimester = p_trimester
    where s.trimester = p_trimester and not coalesce(s.is_demo, false) and s.class_code <> 'TEST' and s.class_code not ilike 'VISITOR%'), '[]'::jsonb);
end $$;

revoke all on function public._gc_due(text) from public;
revoke all on function public.gc_get(uuid, text, text) from public;
revoke all on function public.gc_save(uuid, text, text, jsonb, jsonb, boolean) from public;
revoke all on function public.gc_teacher_list(text, text) from public;
grant execute on function public.gc_get(uuid, text, text) to anon, authenticated;
grant execute on function public.gc_save(uuid, text, text, jsonb, jsonb, boolean) to anon, authenticated;
grant execute on function public.gc_teacher_list(text, text) to anon, authenticated;
