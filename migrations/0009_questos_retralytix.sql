-- QuestOS (project) and RetraLytix (work experience). Additive: nothing written in the editor is replaced.
ALTER TABLE projects ADD COLUMN experience INTEGER NOT NULL DEFAULT 0 CHECK (experience IN (0, 1));
UPDATE projects SET sort = sort + 1 WHERE sort > (SELECT sort FROM projects WHERE slug = 'syncora') AND NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'questos');
INSERT INTO projects (slug, title, subtitle, hook, body, tech, github, live, shape, color, sort, visible) VALUES ('questos', 'QuestOS', 'Play the game. Clear the chaos.', 'Cleaning up an inbox and old files is boring, so it never gets done.', 'A web app that finds old promotional emails and duplicate files, shows a clean-up plan, and changes Gmail only after you approve, with one-click undo.', '["Next.js", "React", "TypeScript", "Supabase", "Gmail API", "34 tests"]', 'https://github.com/visheshgupta0404/QuestOS', 'https://questos-eight-chi.vercel.app', 'cube', '#ff9f6b', (SELECT coalesce(max(sort), 2) + 1 FROM projects WHERE slug = 'syncora'), 1)
  ON CONFLICT (slug) DO NOTHING;
UPDATE projects SET details = '## The problem
Old promotional emails and duplicate files pile up, because cleaning them is boring. And letting an app loose on your inbox is scary: what if it removes something you need?

## What I built
A web app that turns clean-up into 60-second quests. It finds old promotions and duplicate files, shows the exact plan, and changes Gmail only after you approve.

A solo full-stack project.

## How it works
1. Scan: finds old promotions or exact duplicate files
2. Play: archive, label or keep, in a 60-second game
3. Approve: you see the exact plan first
4. Verify: each change is read back to confirm it happened
5. Undo: one click restores what QuestOS changed

## The result
- 34 | unit tests, plus browser tests, on every push
- 1 click | to undo a clean-up
- Live | public demo with sample emails

Real Gmail works in a local setup. Opening it to everyone needs Google''s review first.

## Under the hood
![The QuestOS dashboard with its two quests](/projects/questos-dashboard.webp)

- Deleting mail is not possible by design. QuestOS can only archive or label.
- The AI only receives anonymous counts, never email content, senders or file names.
- Google sign-in uses OAuth. Tokens stay in an encrypted cookie, and every database query is limited to the signed-in user.
- Files are compared in your browser and never uploaded.' WHERE slug = 'questos' AND (details IS NULL OR details = '');
UPDATE projects SET image = '/projects/questos.webp' WHERE slug = 'questos' AND (image IS NULL OR image = '');
INSERT INTO projects (slug, title, subtitle, hook, body, tech, github, live, shape, color, sort, visible) VALUES ('retralytix', 'RetraLytix', 'Practice School II, BMU · May – Jul 2026', 'Research papers get withdrawn every year, but raw counts make it hard to compare countries, journals and publishers fairly.', 'Worked in a student team on a web portal that lets researchers explore 66,000+ withdrawn (retracted) papers from 174 countries. I added fair retraction rates per 1,000 published papers, and made repeat dashboard requests about three times faster.', '["React", "Flask", "PostgreSQL", "OpenAlex API"]', '', 'https://retralytix.vercel.app', 'globe', '#5aa9ff', (SELECT coalesce(max(sort), 0) + 1 FROM projects), 1)
  ON CONFLICT (slug) DO NOTHING;
UPDATE projects SET details = '## My role
Student developer on RetraLytix, a university project at BML Munjal University. I worked in a student team, with Dr. Kiran Sharma as mentor.

Practice School II, May to July 2026.

## What it does
A web portal where researchers explore withdrawn (retracted) papers by country, journal, publisher and institution.

- 66,000+ | withdrawn papers
- 174 | countries

## What I did
1. Fair rates: retractions per 1,000 published papers, using publication counts from OpenAlex, so large and small countries compare fairly
2. Longer caching: results are kept for 30 minutes instead of 5
3. Preloading: common data is ready before anyone asks for it

## The result
- 0.3 s | repeat dashboard requests, down from 1.0 s
- Live | open for anyone to explore

## A closer look
![Retractions over time on the RetraLytix dashboard](/projects/retralytix-time.webp)

- The data comes from Retraction Watch and OpenAlex.
- Built with React, Flask and PostgreSQL.' WHERE slug = 'retralytix' AND (details IS NULL OR details = '');
UPDATE projects SET image = '/projects/retralytix.webp' WHERE slug = 'retralytix' AND (image IS NULL OR image = '');
UPDATE projects SET experience = 1 WHERE slug = 'retralytix';

-- Education line on the one-page summary (only if it is still empty)
UPDATE story SET education = 'B.Tech in Computer Science and Engineering · BML Munjal University · 2024 – 2028 · CGPA 8.56' WHERE id = 1 AND education = '';
-- The same test count as the résumé
UPDATE projects SET tech = replace(tech, '130+ tests', '100+ tests'), details = replace(details, '- 130+ | automated tests', '- 100+ | automated tests') WHERE slug = 'scholarship-keep';
