-- Arcade Puzzles (added 2026-12-09): solve counts per student per puzzle, and the
-- Puzzle Master achievement (solve 10 different puzzles). Safe to re-run.

create table if not exists public.puzzle_solves (
  student_id uuid not null references public.students(id) on delete cascade,
  trimester  text not null,
  puzzle     text not null,
  solves     int  not null default 0,
  best_secs  int,
  first_at   timestamptz not null default now(),
  last_at    timestamptz not null default now(),
  primary key (student_id, trimester, puzzle)
);
alter table public.puzzle_solves enable row level security;   -- no direct access; functions only

-- demo accounts never save (same backstop as every other student table)
drop trigger if exists demo_block on public.puzzle_solves;
create trigger demo_block before insert or update or delete on public.puzzle_solves
  for each row execute function public._demo_block_write('student_id');

-- Record one solved puzzle. p_secs = seconds from start to solve (null if unknown).
create or replace function public.puzzle_solve(p_student_id uuid, p_pin_hash text, p_trimester text,
                                               p_puzzle text, p_secs int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.puzzle_solves; n int;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if p_puzzle !~ '^[a-z]{3,12}$' then raise exception 'unknown puzzle'; end if;
  if p_secs is not null and (p_secs < 3 or p_secs > 86400) then p_secs := null; end if;
  select * into r from public.puzzle_solves where student_id = p_student_id and trimester = p_trimester and puzzle = p_puzzle;
  if r.student_id is not null and r.last_at > now() - interval '5 seconds' then raise exception 'too fast'; end if;
  insert into public.puzzle_solves (student_id, trimester, puzzle, solves, best_secs)
    values (p_student_id, p_trimester, p_puzzle, 1, p_secs)
  on conflict (student_id, trimester, puzzle) do update
    set solves = puzzle_solves.solves + 1, last_at = now(),
        best_secs = case when excluded.best_secs is null then puzzle_solves.best_secs
                         when puzzle_solves.best_secs is null then excluded.best_secs
                         else least(puzzle_solves.best_secs, excluded.best_secs) end;
  update public.students set last_seen = now() where id = p_student_id;
  select count(*) into n from public.puzzle_solves where student_id = p_student_id and trimester = p_trimester;
  select * into r from public.puzzle_solves where student_id = p_student_id and trimester = p_trimester and puzzle = p_puzzle;
  return jsonb_build_object('solves', coalesce(r.solves, 1), 'best_secs', r.best_secs, 'different', n);
end $$;

-- The signed-in student's own solves (for the checkmarks on the Puzzles page).
create or replace function public.puzzle_mine(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then return null; end if;
  return coalesce((select jsonb_object_agg(puzzle, jsonb_build_object('solves', solves, 'best_secs', best_secs))
                     from public.puzzle_solves where student_id = p_student_id and trimester = p_trimester), '{}'::jsonb);
end $$;

revoke all on function public.puzzle_solve(uuid, text, text, text, int) from public;
revoke all on function public.puzzle_mine(uuid, text, text) from public;
grant execute on function public.puzzle_solve(uuid, text, text, text, int) to anon, authenticated;
grant execute on function public.puzzle_mine(uuid, text, text) to anon, authenticated;

-- Badge data: adds puzzlesSolved (different puzzles solved this trimester).
create or replace function public.get_badge_data(p_trimester text, p_student_id uuid default null::uuid)
 returns table(id uuid, task_keys text[], day_dates date[], extra jsonb)
 language sql stable security definer set search_path to 'public'
as $function$
  with champs as (
    select a.student_id, count(*) n
    from arcade_scores a
    join arcade_games g on g.key = a.game
    join students s2 on s2.id = a.student_id
    where a.trimester = p_trimester and a.best > 0 and a.best <= g.max_score
      and s2.class_code !~* 'test' and s2.class_code !~* '^visitor'
      and a.best = (select max(b.best) from arcade_scores b join students s3 on s3.id = b.student_id
                    where b.trimester = p_trimester and b.game = a.game and b.best <= g.max_score
                      and s3.class_code !~* 'test' and s3.class_code !~* '^visitor')
    group by a.student_id
  )
  select s.id,
    coalesce((select array_agg(distinct qp.task_key) from quest_progress qp where qp.student_id = s.id), array[]::text[]),
    coalesce((select array_agg(distinct ad.day_date order by ad.day_date) from active_days ad
              where ad.student_id = s.id and public._real_day(ad.student_id, ad.day_date)), array[]::date[]),
    jsonb_build_object(
      'arcadeGames', (select count(distinct game) from arcade_scores a where a.student_id = s.id and a.trimester = p_trimester and coalesce(a.plays,0) > 0),
      'arcadeTops',  coalesce((select n from champs c where c.student_id = s.id), 0),
      'trailFinishes', (select count(*) from trail_runs t where t.student_id = s.id and t.trimester = p_trimester and t.status = 'done'),
      'upgrades', coalesce((select cardinality(p.owned) from student_pets p where p.student_id = s.id and p.trimester = p_trimester), 0),
      'mastered', (select count(distinct m.chapter) from mastery_attempts m where m.student_id = s.id and m.trimester = p_trimester and m.passed),
      'masteredCore', (select count(distinct m.chapter) from mastery_attempts m where m.student_id = s.id and m.trimester = p_trimester and m.passed and m.chapter between 1 and 16),
      'surveyVotes', (select count(*) from survey_votes v where v.student_id = s.id),
      'financeDone', exists(select 1 from finance_quest f where f.student_id = s.id and f.trimester = p_trimester and f.submitted_at is not null),
      'petFades', (select count(*) from pet_deaths d where d.student_id = s.id and d.trimester = p_trimester and d.died_at >= timestamptz '2026-11-19 00:00 America/Denver'),
      'puzzlesSolved', (select count(*) from puzzle_solves z where z.student_id = s.id and z.trimester = p_trimester)
    )
  from students s
  where s.trimester = p_trimester and (p_student_id is null or s.id = p_student_id);
$function$;
