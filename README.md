# Vishesh Gupta · Particle Story Portfolio

**Live:** https://portfolio.visheshg990.workers.dev · Launch steps: [LAUNCH.md](LAUNCH.md)

A scroll-driven story portfolio where one field of ~30,000 tiny particles illustrates every chapter:
my portrait, an exploded "how does it work" view, a skills network, and one shape per project
(✓ for FixOnce, a ticking checklist for Scholarship Keep, syncing rings for Syncora, a radar sweep for RoleRadar).

**Status:** Phase 1 of 7 (particle engine + story layout from local content).

## How it works
- **Three.js + custom GLSL.** Every shape is a list of target points. The GPU morphs between two shapes with
  per-particle stagger, cubic easing and a mid-flight scatter; the CPU only swaps the pair when you cross a section.
- **GPU motion modes** (`spin`, `pulse`, `sweep`, `tick`, `sync`, `flicker`, `explode`) animate shapes with no CPU cost.
- **Content-driven.** Sections, projects and shapes come from data (`public/content.json` now, Supabase later),
  so adding a project adds its section and its particle shape automatically.
- **Performance.** One draw call, pixel ratio capped at 2, fewer particles on phones, automatic low-power mode
  when frames are slow, and reduced-motion support.

## Security
Strict CSP and security headers (`public/_headers` + Worker), link and colour sanitising, text always rendered as text (never HTML),
no secrets in the client, Dependabot, and `npm audit` in CI. See [SECURITY.md](SECURITY.md).

## Run locally
```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm test         # shape generator + content safety tests
npm run build
```

## Stack (Phase 3+)
Cloudflare Worker serves the built site (`dist/`) and the API. Content lives in **D1** (`migrations/`), uploads in **KV**.
`public/content.json` is the fallback if the API is unreachable.

```
npm run dev          # site only (falls back to content.json)
npm run db:local     # create + seed the local D1
npm run preview      # full stack on http://127.0.0.1:8787
npm test             # unit + Worker security tests (local D1, no account needed)
```

## Private editor (Phase 4)
Open it on the site by **ringing the front doorbell 5 times**, with **5 quick taps on the "VG" logo**, **Ctrl + Shift + E**, or your private `EDITOR_PATH`.
There is no `/admin` and no visible link; the editor code loads only when opened.

- Two locks: a **browser that was set up before** (or a one-time link, or a passkey), then the owner's **password**. In any other browser even the right password is refused. Until both pass, every editor route answers 401.
- The password never leaves the browser: it is stretched there (PBKDF2-SHA256, 600,000 rounds) and only a SHA-256 hash of the result is stored. 10 tries per 15 minutes in total. Forgot it: `npm run new-password`.
- Remembered browsers: `__Host-` cookie, 180 days, replaced at every sign-in, only a hash stored; remove them in **Security**.
- First time, or a new browser: `npm run editor` (default browser) or `npm run editor:chrome`: `npm run editor` opens a one-time link (single use, 10 minutes, only its hash is stored). The password is still needed.
- Sessions: 8 h, `__Host-` cookie (HttpOnly, Secure, SameSite=Strict), only a SHA-256 hash stored.
- Every write: same-origin + custom header check, allow-list validation, database CHECK constraints, audit log.
- Uploads: PNG/JPEG/WebP/AVIF/PDF up to 5 MB, type detected from the file bytes, served sandboxed.

## Phase 5 extras
- **Live GitHub**: `/api/github` (cached 6 h in KV, last good copy if GitHub is down). Optional `GITHUB_TOKEN`
  secret (read-only, no scopes) gives exact weekly commits and a higher rate limit.
- **Contact form**: honeypot + time check + 3 messages/hour per visitor + 40/day total; messages land in the
  editor's **Inbox**. Optional: `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET` (bot check), `RESEND_API_KEY`
  (email alert; plain text, your reply-to set to the sender), `CONTACT_TO`.
- **Project story pages**: fill "Full story page" in the editor; opens at `#p/<slug>`.
- **Private analytics**: daily counts only, no cookies, no stored IPs (one-day random salt), DNT/GPC respected. See **Stats**.
- **GitHub import**: editor **GitHub** tab adds a repo as a hidden draft; tick it to publish.
- **Undo**: every content change in **Log** can be undone.
- **Ambient sound**: generated in the browser, off by default; the particles shimmer with it.

## Phase 6
- **Guess the Stack**: footer button or Ctrl+K → "Play". 5 rounds from your projects; best score saved in the visitor's browser only.
- **Terminal**: press ` (backtick) or the footer link. `help`, `ls`, `cat <project>`, `skills`, `contact`, `game`, Tab to complete.
- **SEO**: the Worker writes title, description, Open Graph / Twitter cards, canonical link and Person structured data
  from the database into the page. `/robots.txt` and `/sitemap.xml` are generated.
- **Backups**: every Monday 03:00 UTC (cron) all content is copied to KV and kept 12 weeks. Editor → **Health** → download or "Back up now".
- **Monitoring**: browser errors are reported to this site's own Worker (no third party) and shown in **Health**.
  `/api/health` checks the database: point a free uptime checker (e.g. UptimeRobot) at it after launch.
- **Accessibility**: skip link, focus follows in-page navigation, current chapter announced, high-contrast mode, reduced motion respected.
