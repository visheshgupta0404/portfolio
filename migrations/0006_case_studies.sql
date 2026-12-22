-- Case studies for the project stops. Only fills fields that are still empty, so nothing written in the editor is replaced.
UPDATE projects SET details = '## The problem
When a service breaks at 3 AM, the fix usually lives in someone''s head or an old chat thread. So the engineer on call starts from zero, and often repeats the steps that made things worse last time.

## What we built
An AI on-call teammate that remembers. It recalls what worked in past incidents (and what made them worse), suggests one fix, and waits for a human to approve it.

Built as a team of three with Vedansh Mathur and Vishal Verma.

## How it works
1. Triage: finds out what broke
2. Recall: looks up lessons from past incidents
3. Fixer: suggests a fix from an allowed list
4. Human: approves it, or hands it to a senior
5. Scribe: saves the lesson for next time

## The result
- 3 → 1 | tries to fix the same outage, memory off vs on
- 5 of 5 | runs fixed on the first try with memory on
- 35 | automated tests, run on every push

Measured on a repeatable demo outage, not on production traffic.

## Under the hood
![Memory off took 3 tries and went to a senior; memory on fixed it in 1 try](/projects/fixonce-memory.webp)

- Human in control: the AI can only pick from an allowed list of actions, and nothing runs without approval.
- Privacy: emails, IPs, secrets, card and phone numbers are masked in logs before any agent reads them.
- When the same incident keeps coming back, a fifth agent flags it and suggests a permanent fix.
- Works offline: without API keys, built-in rules and a stand-in memory run the full demo.' WHERE slug = 'fixonce' AND (details IS NULL OR details = '');
UPDATE projects SET image = '/projects/fixonce.webp' WHERE slug = 'fixonce' AND (image IS NULL OR image = '');
UPDATE projects SET details = '## The problem
Scholarship renewal rules hide inside long PDFs and blurry scans. Miss one condition, one document or one date, and a student can lose the scholarship.

## What I built
An app that turns those documents into a clear checklist in English and Hindi. Every step links to the exact line it came from, so nobody has to trust the AI blindly.

I built it solo for the Edvinci AI Hackathon 2026.

## How it works
1. Upload: a PDF, a scan or a photo
2. Read: OCR pulls out the text and flags words it isn''t sure about
3. Understand: AI turns rules into conditions, actions and dates
4. Verify: each step must match a real quote from the source
5. Act: a checklist, calendar dates and a printable plan

## The result
- 130+ | automated tests
- 2 | languages: English and Hindi
- Live | public app, submitted to the hackathon

It explains the rules. It never decides who is eligible, and the app says so.

## Under the hood
![A requirement shown next to the exact quote in the source PDF](/projects/scholarship-keep-source.webp)

- If a quote can''t be matched to the document, the answer is held back or marked "needs review".
- Upload a revised notice and it shows what changed, before and after, without silently replacing your plan.
- Simple view shows one action at a time, with read-aloud where the device has a voice for it.
- API keys stay on the server, in a Cloudflare Worker.' WHERE slug = 'scholarship-keep' AND (details IS NULL OR details = '');
UPDATE projects SET image = '/projects/scholarship-keep.webp' WHERE slug = 'scholarship-keep' AND (image IS NULL OR image = '');
UPDATE projects SET details = '## The problem
When friends move to different cities, it''s the ordinary evenings you miss. Counting "3, 2, 1, play" on a call never stays in sync for long.

## What I built
Private rooms where up to 6 people watch and listen to YouTube together, with a shared playlist and live chat. You join with a link, and it installs like an app on Android and iPhone.

A solo full-stack project.

## How it works
1. Room: a private invite link, up to 6 people
2. Shared state: play, pause and seek are saved once for everyone
3. Realtime: Supabase streams each change to every device
4. Compare: each device checks its player against the room
5. Correct: more than a second off, and it fixes itself

## The result
- 1 sec | drift allowed before a device corrects itself
- 60 | automated tests, including database permissions
- Live | installable app on Cloudflare Pages

## Under the hood
- The hard part was telling a real seek apart from normal drift, so the room never fights a user who jumped on purpose.
- Row-level security protects every table, and tests check those permissions on an in-memory Postgres.
- The YouTube search key stays on the server, with per-guest and daily limits.
- Sign-up is protected by Cloudflare Turnstile.' WHERE slug = 'syncora' AND (details IS NULL OR details = '');
UPDATE projects SET image = '/projects/syncora.webp' WHERE slug = 'syncora' AND (image IS NULL OR image = '');
UPDATE projects SET details = '## The problem
"What should I learn next?" Most students guess, or follow whatever is trending. I wanted an answer from real job ads in India, with proof.

## What I built
Pick one of 13 tech roles and add the skills you have. RoleRadar compares them with real job ads and shows what to learn next, with the exact job text behind every number.

## How it works
1. Collect: job ads from public APIs, with retries and a daily cache
2. Clean: validate, normalise and remove repeated ads
3. Extract: find skills, and skip lines like "no Java needed"
4. Compare: job demand against your own skills
5. Prove: every count links back to the job ad

## The result
- 400+ | India job ads collected
- 13 | tech roles covered
- 101 | automated tests on Python 3.11 to 3.14

A working local app. There is an ML classifier too, but it stays switched off until it is measured on human-labelled data.

## Under the hood
![Skill demand page with a bar for each skill (example data)](/projects/roleradar-demand.webp)

- Python and SQLite with version history, so the same ads can be imported again safely.
- Exports to DuckDB and Parquet for analysis, plus data-quality checks.
- Repeated ads are caught with TF-IDF similarity.
- CI also builds the Docker image and smoke-tests it.' WHERE slug = 'roleradar' AND (details IS NULL OR details = '');
UPDATE projects SET image = '/projects/roleradar.webp' WHERE slug = 'roleradar' AND (image IS NULL OR image = '');
