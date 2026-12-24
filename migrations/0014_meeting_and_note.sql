-- A real calendar link, and an optional line under the GitHub graph. Additive: both start empty, the note also hidden.
ALTER TABLE story ADD COLUMN meeting_url TEXT NOT NULL DEFAULT '' CHECK (length(meeting_url) <= 300);
ALTER TABLE story ADD COLUMN github_note TEXT NOT NULL DEFAULT '' CHECK (length(github_note) <= 200);
ALTER TABLE story ADD COLUMN github_note_visible INTEGER NOT NULL DEFAULT 0 CHECK (github_note_visible IN (0, 1));
INSERT INTO story (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
