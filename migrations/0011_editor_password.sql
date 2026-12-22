-- The owner's editor password: a second lock after the fingerprint or one-time link.
-- The password itself never reaches the server: the browser stretches it (PBKDF2-SHA256, 600,000 rounds)
-- and only a SHA-256 hash of that result is stored.
CREATE TABLE editor_password (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  salt TEXT NOT NULL CHECK (length(salt) = 22),
  proof_hash TEXT NOT NULL CHECK (length(proof_hash) = 64),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Every session starts locked until the password is given (existing sessions become locked too).
ALTER TABLE sessions ADD COLUMN locked INTEGER NOT NULL DEFAULT 1;
