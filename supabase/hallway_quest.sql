-- ============================================================
-- Hallway Quest — restroom / drink / walk time as a quest. Safe to re-run. Added 2026-11-30.
--
-- Rules (Mr. Dopp, 2026-11-30):
-- • Each student has a 60-minute Hallway Quest bank for the trimester.
-- • Every minute out of class costs 1.5 bonus points; an untouched bank = 90 bonus points
--   (posted to a Schoology "Hallway Quest Bonus" assignment at the end of the trimester).
--   Each trip is charged in whole minutes, rounded up (a 3 min 10 s trip = 4 minutes).
-- • At most 2 students from the same class may be out at once; a third has to wait.
-- • Students start a quest on their own signed-in Chromebook (hallway_quest.html), leave the
--   Chromebook on Mr. Dopp's desk, and tap "I'm back" when they return.
-- • Bank empty: they can still go — logged, never blocked (bonus just stays at 0).
-- • Forgot to tap "I'm back": Mr. Dopp can close the trip from the dashboard; trips still open after
--   2 hours close themselves and are charged 20 minutes (flagged 'auto').
-- • hallway_trips has RLS on and no policies: only the functions below can touch it.
-- • Demo account: the show plays, nothing is saved.
-- ============================================================

create table if not exists public.hallway_trips (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students(id) on delete cascade,
  trimester   text not null,
  class_code  text,
  out_at      timestamptz not null default now(),
  back_at     timestamptz,
  closed_by   text            -- null = student tapped "I'm back"; 'teacher' or 'auto' otherwise
);
alter table public.hallway_trips add column if not exists started_by text;   -- null = student, 'teacher'
create index if not exists hallway_trips_student on public.hallway_trips (student_id, trimester);
create index if not exists hallway_trips_class on public.hallway_trips (class_code, trimester) where back_at is null;
alter table public.hallway_trips enable row level security;   -- no policies on purpose
revoke all on public.hallway_trips from anon, authenticated;

-- Whole minutes charged for one trip (open trips count up to now).
create or replace function public._hq_mins(p_out timestamptz, p_back timestamptz)
returns int language sql stable as $$
  select greatest(1, ceil(extract(epoch from (coalesce(p_back, now()) - p_out)) / 60.0))::int;
$$;

create or replace function public._hq_student_ok(p_student_id uuid, p_pin_hash text, p_trimester text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s
                  where s.id = p_student_id and s.pin_hash = p_pin_hash
                    and (s.trimester = p_trimester or s.permanent or s.is_demo));
$$;

-- 2026-12-10: teacher-started quests max out at 15 minutes — closed at 15 and charged 15.
create or replace function public._hq_autoclose(p_trimester text)
returns void language sql security definer set search_path = public as $$
  update public.hallway_trips set back_at = out_at + interval '15 minutes', closed_by = 'auto (15-min teacher max)'
   where trimester = p_trimester and back_at is null and started_by = 'teacher' and out_at < now() - interval '15 minutes';
  update public.hallway_trips set back_at = out_at + interval '20 minutes', closed_by = 'auto'
   where trimester = p_trimester and back_at is null and out_at < now() - interval '2 hours';
$$;

create or replace function public._hq_state(p_student_id uuid, p_trimester text)
returns jsonb language sql stable security definer set search_path = public as $$
  with t as (select * from public.hallway_trips where student_id = p_student_id and trimester = p_trimester),
       m as (select coalesce(sum(public._hq_mins(out_at, back_at)) filter (where back_at is not null), 0)::int done from t)
  select jsonb_build_object(
    'bank', 60, 'per_minute', 1.5, 'server_now', now(),
    'used', (select done from m),
    'left', greatest(60 - (select done from m), 0),
    'bonus', greatest(60 - (select done from m), 0) * 1.5,
    'open', (select jsonb_build_object('id', id, 'out_at', out_at) from t where back_at is null order by out_at desc limit 1),
    'trips', coalesce((select jsonb_agg(jsonb_build_object('out_at', out_at, 'back_at', back_at, 'closed_by', closed_by,
                                                           'mins', public._hq_mins(out_at, back_at)) order by out_at desc)
                         from (select * from t order by out_at desc limit 12) x), '[]'::jsonb));
$$;

create or replace function public.hq_status(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._hq_student_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  perform public._hq_autoclose(p_trimester);
  return public._hq_state(p_student_id, p_trimester)
      || (select jsonb_build_object('name', s.display_name, 'demo', coalesce(s.is_demo, false)) from public.students s where s.id = p_student_id);
end $$;

-- Start a quest. Pressing twice never starts two trips (an open trip is returned).
-- A third student from the same class gets {ok:false, full:true, out:[first names]}.
create or replace function public.hq_start(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare demo boolean; code text; st jsonb; busy jsonb;
begin
  if not public._hq_student_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  perform public._hq_autoclose(p_trimester);
  select coalesce(s.is_demo, false), s.class_code into demo, code from public.students s where s.id = p_student_id;
  st := public._hq_state(p_student_id, p_trimester);
  if st->'open' <> 'null'::jsonb then return st || jsonb_build_object('ok', true, 'already_out', true); end if;
  perform pg_advisory_xact_lock(hashtext('hq:' || coalesce(code, '') || ':' || p_trimester));
  select jsonb_agg(s.display_name order by h.out_at) into busy
    from public.hallway_trips h join public.students s on s.id = h.student_id
   where h.class_code = code and h.trimester = p_trimester and h.back_at is null and h.student_id <> p_student_id;
  if jsonb_array_length(coalesce(busy, '[]'::jsonb)) >= 2 then
    return st || jsonb_build_object('ok', false, 'full', true, 'out', busy);
  end if;
  if demo then
    return st || jsonb_build_object('ok', true, 'saved', false, 'open', jsonb_build_object('id', null, 'out_at', now()));
  end if;
  insert into public.hallway_trips (student_id, trimester, class_code) values (p_student_id, p_trimester, code);
  return public._hq_state(p_student_id, p_trimester) || jsonb_build_object('ok', true, 'saved', true);
end $$;

create or replace function public.hq_back(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._hq_student_ok(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  -- 2026-11-30: "I'm back" is locked for the first 60 seconds of a trip (stops tapping it on the way out).
  if exists (select 1 from public.hallway_trips where student_id = p_student_id and trimester = p_trimester
              and back_at is null and out_at > now() - interval '60 seconds') then
    raise exception 'too soon: I''m back unlocks 60 seconds after you leave';
  end if;
  update public.hallway_trips set back_at = now()
   where student_id = p_student_id and trimester = p_trimester and back_at is null;
  return public._hq_state(p_student_id, p_trimester) || jsonb_build_object('ok', true);
end $$;

-- Teacher: every signed-up student for the trimester (zero trips included) with minutes used,
-- minutes left, bonus points, trips, and anyone out right now.
create or replace function public.hq_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  perform public._hq_autoclose(p_trimester);
  return jsonb_build_object('server_now', now(), 'students', coalesce((select jsonb_agg(r order by r->>'class_code', lower(r->>'last'), lower(r->>'first')) from (
    select jsonb_build_object(
      'id', s.id, 'first', s.display_name, 'last', s.last_name, 'class_code', s.class_code,
      'used', coalesce(sum(public._hq_mins(t.out_at, t.back_at)) filter (where t.back_at is not null), 0),
      'left', greatest(60 - coalesce(sum(public._hq_mins(t.out_at, t.back_at)) filter (where t.back_at is not null), 0), 0),
      'bonus', greatest(60 - coalesce(sum(public._hq_mins(t.out_at, t.back_at)) filter (where t.back_at is not null), 0), 0) * 1.5,
      'open', (select jsonb_build_object('id', o.id, 'out_at', o.out_at) from public.hallway_trips o
                where o.student_id = s.id and o.trimester = p_trimester and o.back_at is null order by o.out_at desc limit 1),
      'trips', coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'out_at', t.out_at, 'back_at', t.back_at, 'closed_by', t.closed_by, 'started_by', t.started_by,
                                                     'mins', public._hq_mins(t.out_at, t.back_at)) order by t.out_at desc)
                        filter (where t.id is not null), '[]'::jsonb)) as r
      from public.students s
      left join public.hallway_trips t on t.student_id = s.id and t.trimester = p_trimester
     where s.trimester = p_trimester and not coalesce(s.is_demo, false) and s.class_code not like 'VISITOR%' and s.class_code <> 'TEST'
     group by s.id) q), '[]'::jsonb));
end $$;

-- Teacher fixes: 'back' closes an open trip now (student forgot to tap),
-- 'refund' deletes a trip (started by mistake) so its minutes come back.
create or replace function public.hq_teacher_fix(p_teacher_pass text, p_trip_id uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  if p_action = 'back' then
    update public.hallway_trips set back_at = now(), closed_by = 'teacher' where id = p_trip_id and back_at is null;
  elsif p_action = 'refund' then
    delete from public.hallway_trips where id = p_trip_id;
  else raise exception 'bad action'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Teacher start (2026-12-10): Mr. Dopp starts a quest for a student from the dashboard
-- (no Chromebook needed). Same rules as hq_start: never two open trips, max 2 out per class.
create or replace function public.hq_teacher_start(p_teacher_pass text, p_student_id uuid, p_trimester text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare code text; busy jsonb;
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  perform public._hq_autoclose(p_trimester);
  select s.class_code into code from public.students s where s.id = p_student_id;
  if code is null then raise exception 'student not found'; end if;
  if exists (select 1 from public.hallway_trips where student_id = p_student_id and trimester = p_trimester and back_at is null) then
    return jsonb_build_object('ok', true, 'already_out', true);
  end if;
  perform pg_advisory_xact_lock(hashtext('hq:' || coalesce(code, '') || ':' || p_trimester));
  select jsonb_agg(s.display_name order by h.out_at) into busy
    from public.hallway_trips h join public.students s on s.id = h.student_id
   where h.class_code = code and h.trimester = p_trimester and h.back_at is null;
  if jsonb_array_length(coalesce(busy, '[]'::jsonb)) >= 2 then
    return jsonb_build_object('ok', false, 'full', true, 'out', busy);
  end if;
  insert into public.hallway_trips (student_id, trimester, class_code, started_by) values (p_student_id, p_trimester, code, 'teacher');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.hq_teacher_start(text, uuid, text) to anon, authenticated;

grant execute on function public.hq_status(uuid, text, text) to anon, authenticated;
grant execute on function public.hq_start(uuid, text, text) to anon, authenticated;
grant execute on function public.hq_back(uuid, text, text) to anon, authenticated;
grant execute on function public.hq_teacher_list(text, text) to anon, authenticated;
grant execute on function public.hq_teacher_fix(text, uuid, text) to anon, authenticated;
revoke execute on function public._hq_student_ok(uuid, text, text) from public, anon, authenticated;
revoke execute on function public._hq_autoclose(text) from public, anon, authenticated;
revoke execute on function public._hq_state(uuid, text) from public, anon, authenticated;
