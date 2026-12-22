-- One-time sign-in links: made by `npm run editor` on the owner's computer, or in the editor for a phone.
-- Only a SHA-256 hash is stored. A link works once and expires after 10 minutes.
CREATE TABLE login_links (
  token_hash TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);
