-- Register Lunch Line Legends for the class arcade leaderboard. Safe to re-run.
insert into public.arcade_games (key, title, max_score, medals) values
  ('lunch_legends', 'Lunch Line Legends', 10000, '{1200,3000,5200,8000}')
on conflict (key) do update set title = excluded.title, max_score = excluded.max_score, medals = excluded.medals;
