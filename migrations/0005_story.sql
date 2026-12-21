-- Apartment story content (P2). Additive only: new tables, nothing changed or removed.
CREATE TABLE timeline (
  id INTEGER PRIMARY KEY,
  year TEXT NOT NULL CHECK (length(year) BETWEEN 1 AND 12),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Quotes are only added with the person's permission; they show only when ticked visible.
CREATE TABLE testimonials (
  id INTEGER PRIMARY KEY,
  quote TEXT NOT NULL CHECK (length(quote) BETWEEN 1 AND 400),
  who TEXT NOT NULL CHECK (length(who) BETWEEN 1 AND 80),
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 0 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE certificates (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  issuer TEXT NOT NULL DEFAULT '' CHECK (length(issuer) <= 80),
  url TEXT NOT NULL DEFAULT '' CHECK (length(url) <= 300),
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- The "Game Over… Continue?" interlude. Hidden until written.
CREATE TABLE story (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  gameover_title TEXT NOT NULL DEFAULT 'Game Over… Continue?' CHECK (length(gameover_title) <= 120),
  gameover_body TEXT NOT NULL DEFAULT '' CHECK (length(gameover_body) <= 800),
  gameover_visible INTEGER NOT NULL DEFAULT 0 CHECK (gameover_visible IN (0, 1)),
  -- Education line for the Essentials page, e.g. "BML Munjal University · B.Tech CSE · 2024–2028".
  education TEXT NOT NULL DEFAULT '' CHECK (length(education) <= 300),
  -- "Currently building / learning" line, shown in the server closet.
  currently TEXT NOT NULL DEFAULT '' CHECK (length(currently) <= 160),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO story (id) VALUES (1);
CREATE INDEX timeline_sort ON timeline (visible, sort);
CREATE INDEX testimonials_sort ON testimonials (visible, sort);
CREATE INDEX certificates_sort ON certificates (visible, sort);
