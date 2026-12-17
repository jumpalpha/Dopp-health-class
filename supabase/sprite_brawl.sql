-- Register Sprite Brawl for the class arcade leaderboard. Safe to re-run.
insert into public.arcade_games (key, title, max_score, medals) values
  ('sprite_brawl', 'Sprite Brawl', 5000, '{500,1100,1700,2400}')
on conflict (key) do update set title = excluded.title, max_score = excluded.max_score, medals = excluded.medals;
