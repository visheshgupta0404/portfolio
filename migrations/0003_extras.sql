-- Phase 5: project deep-dive pages, contact inbox state, private analytics.
ALTER TABLE projects ADD COLUMN details TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 6000);
ALTER TABLE projects ADD COLUMN image TEXT NOT NULL DEFAULT '' CHECK (image = '' OR (image LIKE '/%' AND image NOT LIKE '//%'));
ALTER TABLE messages ADD COLUMN handled INTEGER NOT NULL DEFAULT 0 CHECK (handled IN (0, 1));

-- Aggregated daily counts only. No IPs, no cookies, no per-person history.
CREATE TABLE stats (
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('view', 'event', 'visitor')),
  name TEXT NOT NULL CHECK (length(name) <= 60),
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, name)
);
-- Today's salted visitor hashes (to count unique visitors); deleted after a day.
CREATE TABLE visitors (
  day TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (day, hash)
);
CREATE TABLE salts (
  day TEXT PRIMARY KEY,
  salt TEXT NOT NULL
);
