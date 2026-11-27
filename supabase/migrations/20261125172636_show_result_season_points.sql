alter table public.saddle_show_results
  add column season text not null default '' check (char_length(season) <= 60),
  add column points numeric(9, 2),
  add constraint saddle_show_points_require_season check (
    points is null or (points between 0 and 1000000 and season ~ '[^[:space:]]')
  );
