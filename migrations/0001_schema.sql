-- Portfolio content schema for Cloudflare D1 (SQLite).
-- Security model:
--   * The database is never exposed directly. Only the Worker can reach it.
--   * Public API (/api/content) returns visible rows only, read-only.
--   * Writes go through /api/admin/*, which requires a passkey session (Phase 4).
--   * CHECK constraints below are a second line of defence behind the Worker's validation.

CREATE TABLE profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  headline TEXT NOT NULL DEFAULT '' CHECK (length(headline) <= 120),
  tagline TEXT NOT NULL DEFAULT '' CHECK (length(tagline) <= 400),
  location TEXT NOT NULL DEFAULT '' CHECK (length(location) <= 80),
  email TEXT NOT NULL CHECK (email LIKE '%_@_%._%' AND length(email) <= 200),
  github TEXT NOT NULL DEFAULT '' CHECK (github = '' OR github LIKE 'https://%'),
  linkedin TEXT NOT NULL DEFAULT '' CHECK (linkedin = '' OR linkedin LIKE 'https://%'),
  leetcode TEXT NOT NULL DEFAULT '' CHECK (leetcode = '' OR leetcode LIKE 'https://%'),
  photo TEXT NOT NULL DEFAULT '' CHECK (photo = '' OR photo LIKE 'https://%' OR (photo LIKE '/%' AND photo NOT LIKE '//%')),
  resume TEXT NOT NULL DEFAULT '' CHECK (resume = '' OR resume LIKE 'https://%' OR (resume LIKE '/%' AND resume NOT LIKE '//%')),
  open_to TEXT NOT NULL DEFAULT '' CHECK (length(open_to) <= 200),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE chapters (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 40 AND slug NOT GLOB '*[^a-z0-9-]*'),
  place TEXT NOT NULL DEFAULT 'before' CHECK (place IN ('before', 'end')),
  eyebrow TEXT NOT NULL DEFAULT '' CHECK (length(eyebrow) <= 60),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  meta TEXT CHECK (meta IS NULL OR length(meta) <= 200),
  body TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(body) AND json_type(body) = 'array' AND json_array_length(body) <= 8),
  shape TEXT NOT NULL DEFAULT 'sphere' CHECK (length(shape) BETWEEN 1 AND 80),
  color TEXT NOT NULL DEFAULT '#7cc4ff' CHECK (length(color) = 7 AND substr(color, 1, 1) = '#' AND substr(color, 2) NOT GLOB '*[^0-9a-fA-F]*'),
  show_skills INTEGER NOT NULL DEFAULT 0 CHECK (show_skills IN (0, 1)),
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE projects (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 40 AND slug NOT GLOB '*[^a-z0-9-]*'),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
  subtitle TEXT NOT NULL DEFAULT '' CHECK (length(subtitle) <= 120),
  hook TEXT NOT NULL DEFAULT '' CHECK (length(hook) <= 300),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 2000),
  tech TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tech) AND json_type(tech) = 'array' AND json_array_length(tech) <= 16),
  github TEXT NOT NULL DEFAULT '' CHECK (github = '' OR github LIKE 'https://%'),
  live TEXT NOT NULL DEFAULT '' CHECK (live = '' OR live LIKE 'https://%'),
  shape TEXT NOT NULL DEFAULT 'sphere' CHECK (length(shape) BETWEEN 1 AND 80),
  color TEXT NOT NULL DEFAULT '#7cc4ff' CHECK (length(color) = 7 AND substr(color, 1, 1) = '#' AND substr(color, 2) NOT GLOB '*[^0-9a-fA-F]*'),
  sort INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE skills (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE CHECK (length(name) BETWEEN 1 AND 30),
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Fixed side sections ("On GitHub right now", "Beyond code").
CREATE TABLE blocks (
  key TEXT PRIMARY KEY CHECK (key IN ('github', 'beyond')),
  title TEXT NOT NULL CHECK (length(title) <= 120),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 600),
  shape TEXT NOT NULL CHECK (length(shape) BETWEEN 1 AND 80),
  color TEXT NOT NULL DEFAULT '#7cc4ff' CHECK (length(color) = 7 AND substr(color, 1, 1) = '#' AND substr(color, 2) NOT GLOB '*[^0-9a-fA-F]*'),
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE activities (
  id INTEGER PRIMARY KEY,
  role TEXT NOT NULL CHECK (length(role) BETWEEN 1 AND 80),
  org TEXT NOT NULL CHECK (length(org) BETWEEN 1 AND 120),
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  accent TEXT NOT NULL DEFAULT '#7cc4ff' CHECK (length(accent) = 7 AND substr(accent, 1, 1) = '#' AND substr(accent, 2) NOT GLOB '*[^0-9a-fA-F]*'),
  particles INTEGER NOT NULL DEFAULT 30000 CHECK (particles BETWEEN 4000 AND 60000),
  particle_size REAL NOT NULL DEFAULT 1.5 CHECK (particle_size BETWEEN 0.6 AND 4),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- private tables (never returned by the public API) ----------
-- The editor's passkeys and backup code secret (Phase 4).
CREATE TABLE admin_credentials (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('passkey', 'totp')),
  public_key TEXT,
  counter INTEGER NOT NULL DEFAULT 0,
  label TEXT NOT NULL DEFAULT '' CHECK (length(label) <= 60),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT
);

-- Sessions store only a SHA-256 hash of the cookie token.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  table_name TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('insert', 'update', 'delete', 'login', 'login_failed', 'upload')),
  row_id TEXT,
  old_row TEXT,
  new_row TEXT
);

CREATE TABLE messages (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  email TEXT NOT NULL CHECK (length(email) <= 200),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  ip_hash TEXT
);

-- Rate limiting for login and contact (key = purpose + hashed IP).
CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);

CREATE INDEX chapters_sort ON chapters (visible, sort);
CREATE INDEX projects_sort ON projects (visible, sort);
CREATE INDEX skills_sort ON skills (visible, sort);
CREATE INDEX activities_sort ON activities (visible, sort);
CREATE INDEX sessions_expiry ON sessions (expires_at);
