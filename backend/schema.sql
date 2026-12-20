-- Run this once on your D1 database (see the commands in the instructions).

CREATE TABLE IF NOT EXISTS runs (
  id         TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,            -- ms timestamp, used to delete old runs
  version    INTEGER NOT NULL DEFAULT 0,  -- protects against two requests editing one run at once
  submitted  INTEGER NOT NULL DEFAULT 0,  -- 1 once the run was posted to the leaderboard
  state      TEXT NOT NULL                -- JSON: answers, attempts, timings
);
CREATE INDEX IF NOT EXISTS idx_runs_created ON runs(created_at);

CREATE TABLE IF NOT EXISTS leaderboard (
  id             TEXT PRIMARY KEY,
  player_name    TEXT NOT NULL,
  region         TEXT NOT NULL,
  total_score    INTEGER NOT NULL,
  total_time_sec INTEGER NOT NULL,
  total_rank     TEXT NOT NULL,
  rank_value     INTEGER NOT NULL,        -- S+ = 7 ... F = 1, so SQL can sort by rank
  games          TEXT NOT NULL,           -- JSON: rank per game
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_sort   ON leaderboard(rank_value DESC, total_time_sec ASC, total_score DESC);
CREATE INDEX IF NOT EXISTS idx_lb_region ON leaderboard(region);