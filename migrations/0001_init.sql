-- Quip initial schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,              -- null until login ships
  premium INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  goal TEXT NOT NULL,
  contexts TEXT NOT NULL DEFAULT '[]',     -- JSON array
  self_rating INTEGER NOT NULL DEFAULT 3,
  pain_points TEXT NOT NULL DEFAULT '[]',  -- JSON array
  daily_goal INTEGER NOT NULL DEFAULT 3,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  xp_total INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  last_goal_date TEXT,                     -- YYYY-MM-DD in user's timezone
  freezes_left INTEGER NOT NULL DEFAULT 1,
  freeze_week TEXT                          -- ISO week the freeze counter belongs to
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  game TEXT NOT NULL,
  prompt TEXT NOT NULL,
  transcript TEXT,
  duration_s REAL,
  metrics_json TEXT,
  scores_json TEXT,
  overall INTEGER,
  xp INTEGER,
  status TEXT NOT NULL DEFAULT 'started',  -- started | done
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rounds_user ON rounds(user_id, created_at);

CREATE TABLE IF NOT EXISTS daily_usage (
  user_id TEXT NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,                       -- YYYY-MM-DD in user's timezone
  rounds_started INTEGER NOT NULL DEFAULT 0,
  rounds_completed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  provider TEXT NOT NULL,                   -- stripe (later)
  provider_sub_id TEXT,
  plan TEXT,                                -- monthly | yearly
  status TEXT,
  renews_at TEXT
);
