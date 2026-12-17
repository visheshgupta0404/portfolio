-- Phase 4: editor login.
-- One-time WebAuthn challenges (single use, 5 minute life).
CREATE TABLE challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'login')),
  expires_at TEXT NOT NULL
);
ALTER TABLE admin_credentials ADD COLUMN transports TEXT NOT NULL DEFAULT '[]';
CREATE INDEX challenges_expiry ON challenges (expires_at);
