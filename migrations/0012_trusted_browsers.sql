-- Browsers the owner has fully signed in on before. In these, the password alone opens the editor.
-- Everywhere else a one-time link or fingerprint is needed first. Only a SHA-256 hash of the cookie is stored.
CREATE TABLE trusted_browsers (
  id INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT '' CHECK (length(label) <= 60),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
