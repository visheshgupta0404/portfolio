-- Undoes migrations/0013_content_dec.sql. Only needed when the site itself is rolled back: the old site does not have the two new pictures.
-- Run by hand:  npx wrangler d1 execute portfolio --remote --file scripts/undo-0013.sql
-- Like the migration, every line only touches text that is still exactly as the migration left it.
UPDATE profile SET open_to = 'Open to SDE internships and full-time roles · Delhi NCR or remote · can join immediately' WHERE id = 1 AND open_to = 'Open to SDE internships now · full-time from 2028 · Delhi NCR or remote';
UPDATE projects SET image = '/projects/fixonce.webp' WHERE slug = 'fixonce' AND image = '/projects/fixonce-fixed.webp';
UPDATE projects SET image = '/projects/retralytix.webp' WHERE slug = 'retralytix' AND image = '/projects/retralytix-fair.webp';
UPDATE projects SET body = replace(body, 'In our demo outage it made 3 wrong tries without memory. With memory, the first try worked.', 'In our demo outage, memory took it from 3 wrong tries to 1 right one.') WHERE slug = 'fixonce';
UPDATE projects SET details = replace(details, '- 1 try | to fix the demo outage with memory on' || char(10) || '- 3 wrong tries | with memory off, then it went to a senior', '- 3 → 1 | tries to fix the same outage, memory off vs on') WHERE slug = 'fixonce';
UPDATE projects SET details = replace(details, ' The screenshots are from that offline demo; the 5 of 5 runs used real Meko memory and Gemini.', '') WHERE slug = 'fixonce';
UPDATE projects SET body = replace(body, ' Used by 10+ friends.', '') WHERE slug = 'syncora';
UPDATE projects SET details = replace(details, '- 10+ | friends use it, with positive feedback' || char(10), '') WHERE slug = 'syncora';
UPDATE activities SET org = 'Social Media Club BMU' WHERE org = 'Social Media Club BMU · Jul 2025 – Jun 2026';
DELETE FROM skills WHERE name IN ('Flask', 'Gemini API');
