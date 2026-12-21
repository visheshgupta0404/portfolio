# Autopilot prompt: build the whole apartment portfolio without stopping

Paste everything below the line into a Claude Code session opened in the `portfolio` repo folder (github.com/visheshgupta0404/portfolio).

---

You are building my 3D apartment portfolio from start to finish. **I have approved the full plan in `docs/WORKSHOP_PLAN.md` (v4: section 0, then sections 1–19).** You have my standing permission to work through every phase without asking me. Do not stop for approval between phases. Only stop for the hard limits listed under "Rules" below.

## Order of work
1. P1a: Apartment shell
2. P1b: Furnish the rooms
3. P1c: Tour through the apartment
4. P2: Story and content, plus new editor fields
5. P3: Game UI and modes, including the **Recruiter fast lane / Essentials page at `/resume`** (section 0.8b)
6. P4: Wow moments
7. P5: Interaction, sound, secrets, plus all ⭐ add-ons from section 0.8c
8. P6: Live features (visitor counter, leaderboard, "Currently" status; Spotify only if credentials exist, otherwise skip and note it)
9. P7: Avatar. If `public/models/` has no scan or Mixamo files, keep the stand-in figure, build the loader so dropping files in later just works, and note it.
10. P8: Phone, accessibility, SEO
11. P9: Go live. The apartment becomes `/`, the old particle site moves to `/classic`, and `/resume` is the Essentials page.

Reuse what exists:
- `src/game/` (the Phase 1 gaming room: acts, screens, textures, room)
- `src/workshop/guide.ts` and `audio.ts`
- the existing editor, Worker and security setup

## Loop for EVERY phase (no permission needed)
1. Re-read that phase's section of the plan and list its tasks.
2. Build it.
3. **Check it yourself:**
   - `npx tsc --noEmit -p .` (no errors)
   - `npx vitest run` (all pass; add tests for new logic: timeline maths, act data, Worker endpoints, validation)
   - `npx vite build` (succeeds)
   - Run the dev server and open the page in the browser:
     - read the console for errors;
     - scroll the whole tour;
     - screenshot every room and act;
     - measure fps (target ≥ 30 desktop on this laptop; ≥ 45 is the goal).
4. **Find issues and fix them:** visual bugs, overlaps, wrong text, slow frames, broken clicks, console errors, accessibility problems. Re-run step 3 until it is clean.
5. Do a quick security self-review of the phase:
   - no secrets in code;
   - inputs validated;
   - CSP still `style-src 'self'` with no inline styles in HTML;
   - no new outside scripts;
   - rate limits on new endpoints.
6. Commit on `main` with a clear message (ending with the Co-Authored-By line) and push.
7. Tick the phase off in `docs/WORKSHOP_PLAN.md` with one line on what was built and anything left open. Then **go straight to the next phase.**

## Content you don't have yet
Testimonials, demo recordings, certificates, timeline dates, photos, the "Game Over" story, character stats, the avatar scan, Spotify credentials:
- **Never invent facts** about me.
- Use clear placeholders like `[confirm: …]` that are editable in the editor, or hide that item until content exists.
- Keep going, and list every placeholder in the final report.

## Rules (hard limits: these override "don't ask")
- **Security first:**
  - keep the hidden editor (no `/admin`), passkeys, `__Host-` cookies, CSRF checks, security headers and CSP;
  - never weaken any of them.
- **Never** print, log or commit secret values. Never commit `.dev.vars`. Never change existing Worker secrets.
- **Never** delete production data (D1 tables, KV files). Database migrations may only add things.
- **Deploy only in P9**, after every check passes. Before deploying, run the full check list again. After deploying:
  - test the live site (headers, editor entry, contact form, `/resume`, `/classic`, GitHub data);
  - if anything is broken, roll back to the previous version.
- If something truly needs me, skip it, note it, and continue with everything else. Examples:
  - a login or 2FA;
  - a payment;
  - a file only I can provide;
  - a choice that changes what the public sees beyond this plan.
- Keep commits small enough to review (one or more per phase).

## When everything is done
1. Send me a push notification with a sound.
2. Give a short final report with:
   - each phase and what it built;
   - the live links;
   - fps and Lighthouse scores;
   - **everything waiting on me** (placeholders to fill, files to upload, the scan, secrets to set).
