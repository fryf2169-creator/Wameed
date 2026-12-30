-- WAMEED S85: Cloudflare D1 Database Schema
-- Covers: #1 Cloud Accounts & Progress Sync, #3 Real Leaderboard, #4 Web Push Subscriptions

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  avatar TEXT DEFAULT '',
  xp INTEGER DEFAULT 0,
  streak INTEGER DEFAULT 0,
  gems INTEGER DEFAULT 20,
  hearts INTEGER DEFAULT 5,
  weekly_xp INTEGER DEFAULT 0,
  week_key TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_xp ON users(xp DESC);
CREATE INDEX IF NOT EXISTS idx_users_weekly_xp ON users(week_key, weekly_xp DESC);

CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  tz TEXT DEFAULT 'Africa/Cairo',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);