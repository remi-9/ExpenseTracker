-- Expedition conditions and the daily expedition.
-- Run this once in the Supabase SQL editor, after 0005_saved.sql.
-- It only adds two columns: nothing recorded is changed or removed. Until it is run
-- the app works as before, but a run's heat and daily date are not kept, so the
-- record shows no heat and the daily expedition can be played again the same day.

alter table public.expedition_runs
  add column heat  int not null default 0 check (heat >= 0),  -- what its conditions added up to
  add column daily date;                                      -- the day, if it was a daily expedition

create index expedition_runs_daily_idx on public.expedition_runs (user_id, daily) where daily is not null;
