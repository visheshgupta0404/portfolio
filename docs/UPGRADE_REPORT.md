# Portfolio upgrade: report

Branch `fix/portfolio-upgrade`. Nothing here is live: no deploy, no remote database command, no change to live content.

## 1. Every numbered item

### Phase 1: bugs

| # | Item | Result |
|---|---|---|
| 1 | Terminal `open <project>` | **Fixed.** Closes the terminal and travels there, RetraLytix included. |
| 2 | Terminal `theme` | **Fixed.** Switches the room lights between bright and night, and says which. |
| 3 | Terminal cuts off the last link | **Fixed.** Scrolls after every kind of output. |
| 4 | Test counts as technologies | **Fixed.** Left out of the answers and of the wrong choices. |
| 5 | Correct answers punished | **Fixed.** Tags checked against the repos and the resume; a wrong choice is never something the project uses. |
| 6 | Home and End | **Fixed.** Front door and contact room. |
| 7 | Project buttons move | **Fixed.** The row stays in one place. |
| 8 | Hidden controls take focus | **Fixed** with `inert`. |
| 9 | Old game wording on the shelf | **Fixed.** Plain names. |
| 10 | Unreachable secrets | **Fixed.** The mini fridge moved into the shelf of the About room, in view but easy to miss; the cat sleeps above the tech wall. |
| 11 | Inter never loads | **Fixed.** 48 KB font on the site, preloaded, also used for text drawn in 3D. |
| 12 | Titles hard to read | **Fixed.** Soft dark gradient; the neon name stays clear of the menu. |
| 13 | Unknown addresses | **Fixed.** "Wrong apartment" page, still a 404. `/api` and missing assets unchanged. |
| 14 | `/favicon.ico` | **Fixed.** |
| 15 | Terminal input `id` and `name` | **Fixed.** |
| 16 | Summary header 8 px off | **Fixed.** |

### Phase 2: phones, accessibility, sharing

| # | Item | Result |
|---|---|---|
| 1 | 44 px touch targets | **Changed.** Measured in a real browser at four sizes. |
| 2 | Minimap | **Changed.** Larger, with full room names. |
| 3 | Four phone and tablet sizes | **Changed.** Sideways, the card sits beside the picture. |
| 4 | Dialogs | **Changed.** Focus stays in, Escape closes, focus goes back. |
| 5 | Link preview | **Changed.** 1200×630 JPEG of the real apartment, with size and description. Redraw it with `npm run share`. |
| 6 | Lost graphics context | **Changed.** Comes back at the same step; the second time it offers the one-page version. |
| 7 | Avatar file name and caching | **Changed.** Hashed name, cached for a year. |

### Phase 3: content

| # | Item | Result |
|---|---|---|
| 1 | Availability | **Changed** everywhere, the monitor included. |
| 2 | RetraLytix picture | **Changed.** Live dashboard with fair rates on. Small countries come first: that is the real data. |
| 3 | FixOnce picture | **Partly.** A cleaner real capture, but still of the offline demo, so its label stays visible. A run with real Meko and Gemini needs your keys. |
| 4 | FixOnce wording | **Changed.** One version: 3 wrong tries without memory, the first try worked with it. |
| 5 | Syncora users | **Changed.** "Used by 10+ friends", from the resume. |
| 6 | Skills | **Changed.** Flask and Gemini API added. |
| 7 | Social Media Club | **Changed.** Marked as past, last in the list. |
| 8 | Book a meeting | **Changed.** "Email me to set up a time" until there is a calendar link in the editor. |
| 9 | GitHub note | **Built, hidden** until you tick it. |
| 10 | Summary page pictures | **Changed.** |

### Phase 4: speed

| # | Item | Result |
|---|---|---|
| 1 | Find where the time goes | **Done.** Mostly painting pictures, compiling graphics programs and waiting for the graphics card. |
| 2 | Open the door early | **Changed.** Entrance, hallway and About room first, the rest in small pieces. |
| 3 | Jump to an unfinished room | **Changed.** A short wait at its door, never a frozen picture. |
| 4 | Hallway prepared before the door opens | **Changed.** |
| 5 | Smaller avatar | **Changed.** 2,006 → 613 KB with own packing (within 0.03 mm on the face). Meshopt gave 1,029 to 1,421 KB, needs a new dependency, and its WebAssembly would need a weaker CSP. |
| 6 | Returning visitors, Skip | **Changed.** Film skipped on the second visit; Skip answers at once. |
| 7 | Weaker phones | **Changed.** Extras go first, then resolution, and only if it helps. |
| 8 | Shorter scroll | **Changed.** About 29% less; reading steps keep their length. |

### Phases 5, 6 and 7

| # | Item | Result |
|---|---|---|
| 5.1 | Show what can be clicked | **Built.** One soft pulse, with words on touch screens. |
| 5.2 | Doorbell | **Built.** Glows, "or ring the bell", he answers and opens the door. |
| 5.3 | Secrets and visitor pass | **Built.** The picture is made in the browser; no name or personal data. |
| 5.4 | Monitor menu | **Built.** Story, Speedrun and a 45-second Recruiter route. |
| 5.5 | Skills lead to projects | **Built.** |
| 5.6 | Tech stack once | **Changed.** Wall shows the tools, card shows where they were used. |
| 5.7 | Window and clock | **Changed.** The About window follows the visitor's time of day. |
| 5.8 | Light switches | **Built.** |
| 6.1–6.7 | Avatar | **Changed.** New smile and face shapes, quick eye movements, catchlight, knitted sweater, rim light, foot shadows, exact pointing, six gestures. |
| 6.8 | Voice | **Built, off** until there are recordings (`docs/VOICE.md`). |
| 7 | The 3 AM outage | **Built.** "Break the server" at FixOnce. Labelled as a simulation; triage, recall, suggestion, approval, lesson; about 19 s, then 8 s once it remembers. Skip, touch, keyboard and a calm version. The error rates between the tries are made up for the graph. |

### Found while testing

- On a slow or busy device the page gave up on the live content after 2 seconds and showed the built-in copy, without the resume PDF. It now waits up to 8 seconds; an error still falls back at once.
- Typing `game` in the terminal skipped the rules, because the same key press also pushed "Start". Fixed.

## 2. Before and after numbers

Measured on 25 December on the same laptop (Intel UHD graphics, 1536×730), old and new version one after the other, new version as in this branch. **The laptop was busy with other programs** (an animated wallpaper and a leftover Chrome), so both columns are slower than on a quiet machine. Each number is one run.

| Seconds until the door can be used | Before | After | Target | Met? |
|---|---|---|---|---|
| Desktop, first visit with the film | 21.0 / 20.9 | 7.0 / 10.8 | 5 | No |
| Desktop, second visit | 16.7 / 17.3 | 5.1 / 4.6 | 3 | No |
| Simulated phone, first visit | 42.2 | 18.5 | 9 | No |
| Simulated phone, second visit | 34.7 | 21.9 | | |
| Reduced motion, first / second (earlier build) | 17.0 / 13.9 | 8.3 / 4.3 | | |

An earlier build, measured on the phone with less going on beside it: 28.0 / 29.5 before, 14.9 / 15.4 after.

Why the loading targets are missed: what is left is mostly the graphics card preparing its programs and pictures while it also plays the film and serves the other programs. Before this work the old version needed 15.8 s and 12.1 s on this laptop in a quiet moment, so a quiet machine should be faster in the right column too, but I have no such measurement. Going much lower means dropping the film or simpler rooms, and I did neither.

| | Before | After |
|---|---|---|
| Download, first visit, desktop | 3.44 MB | 0.93 MB |
| Download, first visit, phone | 2.81 MB | 0.62 MB |
| Avatar file | 2,006 KB | 613 KB |
| Page blocked while loading, desktop | 10.6 / 10.1 s | 3.2 / 5.3 s |
| Page blocked while loading, phone | 33.3 s | 11.5 s |

| Desktop | Frames per second, before | After | Graphics-card time per frame, before | After |
|---|---|---|---|---|
| Door, right after opening | 3 | 34 | | |
| Door | 38 | 43 | 13.3 ms | 11.0 ms |
| Walking in | 28 | 34 | | |
| About | 23 | 26 | 25.8 ms | 18.1 ms |
| Tech stack | 25 | 33 | 19.0 ms | 14.8 ms |
| Projects | 31 | 40 | 15.7 ms | 10.8 ms |
| Leadership | 29 | 29 | 18.2 ms | 18.1 ms |
| GitHub | 29 | 34 | 17.2 ms | 15.5 ms |
| Contact | 23 | 26 | 20.3 ms | 15.4 ms |

**55 fps on desktop was not reached here.** The graphics card was shared with the other programs. Its time per frame is measured in the least disturbed moments: 55 fps needs less than 18.2 ms, which every room now stays under, About and Leadership only just. Whether that gives 55 fps on a quiet laptop still has to be seen.

**40 fps on the simulated phone was not reached either:** 6–13 fps after, 2–4 before, in rooms where both were measured. The simulation slows the processor four times and still draws on the busy laptop card, so only a real phone can show the true number.

## 3. Pictures: before on the left, after on the right

| Room | |
|---|---|
| Door | ![](upgrade/door.jpg) |
| About | ![](upgrade/about.jpg) |
| Tech stack | ![](upgrade/skills.jpg) |
| Experience | ![](upgrade/experience.jpg) |
| FixOnce | ![](upgrade/fixonce.jpg) |
| Scholarship Keep | ![](upgrade/scholarship.jpg) |
| Syncora | ![](upgrade/syncora.jpg) |
| QuestOS | ![](upgrade/questos.jpg) |
| RoleRadar | ![](upgrade/roleradar.jpg) |
| Leadership | ![](upgrade/leadership.jpg) |
| GitHub | ![](upgrade/github.jpg) |
| Contact (resume blurred here) | ![](upgrade/contact.jpg) |

The 3 AM outage: ready, first suggestion, the senior's fix, solved.

![](upgrade/outage.jpg)

Avatar, before above and after below:

![](upgrade/avatar-face.jpg)
![](upgrade/avatar-body.jpg)

Phone: ![](upgrade/phone-door.jpg) ![](upgrade/phone-about.jpg) ![](upgrade/phone-skills.jpg) ![](upgrade/phone-experience.jpg) ![](upgrade/phone-fixonce.jpg) ![](upgrade/phone-leadership.jpg) ![](upgrade/phone-github.jpg)

## 4. Content edits and unapplied migrations

- `migrations/0013_content_dec.sql`: the content changes below. It only replaces text that is still the old text.
- `migrations/0014_meeting_and_note.sql`: three new, empty columns for the calendar link and the GitHub note.

The same edits by hand in the editor, instead of 0013:

| Where | Edit |
|---|---|
| Profile, open to | Open to SDE internships now · full-time from 2028 · Delhi NCR or remote |
| FixOnce, picture | `/projects/fixonce-fixed.webp` |
| FixOnce, text | In our demo outage it made 3 wrong tries without memory. With memory, the first try worked. |
| FixOnce, details | Replace the "3 → 1" line with `- 1 try \| to fix the demo outage with memory on` and `- 3 wrong tries \| with memory off, then it went to a senior` |
| FixOnce, "Works offline" line | Add: The screenshots are from that offline demo; the 5 of 5 runs used real Meko memory and Gemini. |
| RetraLytix, picture | `/projects/retralytix-fair.webp` |
| Syncora, text | Add at the end: Used by 10+ friends. |
| Syncora, details | Add `- 10+ \| friends use it, with positive feedback` |
| Skills | Add Flask after FastAPI, and Gemini API after Supabase |
| Activities | Social Media Club BMU · Jul 2025 – Jun 2026, moved to the end |

## 5. Next ideas, best first

| | Idea | Impact | Effort | Why |
|---|---|---|---|---|
| 1 | Real event photos in the leadership room | High | Low | Proof, and it only needs your photos. |
| 2 | RetraLytix globe: raw counts to fair rates | High | Medium | Shows the feature you built, with real data. |
| 3 | RoleRadar: pick a role, missing skills light up | High | Medium | Recruiters understand it at once, and the tech wall is already there. |
| 4 | Syncora: two TVs drift apart and snap into sync | Medium | Low | Short, clear and funny. |
| 5 | Scholarship Keep: crumpled page becomes a checklist | Medium | Medium | Good story, but the paper animation takes work. |
| 6 | QuestOS: swipe flying emails into bins | Medium | Medium | Fun on phones, close to a game that already exists here. |
| 7 | GitHub contributions as a 3D city | Medium | High | Pretty, says little more than the graph, and costs speed. |
| 8 | Guestbook wall with moderation | Low | High | Needs storage, spam protection and your time. |

## 6. Needs Vishesh

- A calendar booking link (editor, Story, "Calendar link for meetings")
- Real event photos for the leadership room
- Voice recordings, if you want a voice (`docs/VOICE.md`)
- The reason for the May to August GitHub gap
- An updated resume PDF: add TypeScript and Flask, and decide about RoleRadar
- A FixOnce run with real Meko and Gemini keys, if the "Offline stand-in" label should go
- A test on a real iPhone and a real Android phone
- An OK to download Firefox and WebKit test browsers

## 7. Deploy and undo

Deploy, from this branch after merging. **Site first, then the migrations:** 0013 points to pictures that only the new site has.

```
npm ci
npm run build
npx wrangler deploy
npx wrangler d1 migrations apply portfolio --remote
```

Do not save the Story form in the editor between the last two commands: it needs the new columns.

Undo. The first command brings back the site that is live today, the second its texts and pictures:

```
npx wrangler rollback 9fa65740-6806-47f9-8617-fcb9780bfe61
npx wrangler d1 execute portfolio --remote --file scripts/undo-0013.sql
```

The three new columns from 0014 can stay; the old site ignores them. The undo script was tested on a local copy of the database, not on the real one. It also removes Flask and Gemini API from the skills.

Before deploying, check that this id is still the live version: `npx wrangler deployments list`.

## 8. What was tested, and what was not

| Check | Result |
|---|---|
| Type checks, production build, `npm audit --omit=dev` | Pass, 0 vulnerabilities |
| Unit tests | 307 pass (196 before) |
| Browser test in Chromium (`npm run test:browser`) | Pass: every stop and step at 1366×768, 1280×551, 390×844, 844×390 and 768×1024; all six case studies; every terminal command; full games; doorbell, autoplay, Home, End, Page Up, arrows; dialogs; visible focus; sound and tab switching; no 3D, no JavaScript, slow connection; lost graphics |
| Console errors | None in the browser test |
| Lighthouse, desktop and phone | 100 accessibility, 100 best practices, 100 SEO |
| Hidden editor entry | Every way opens the sign-in box; not signed in |
| Links | Resume PDF, all repos and all live demos answer. LinkedIn and LeetCode refuse automatic checks, so please click those two. |
| Pictures of every room, by eye | Laptop and phone portrait: no overlap or clipping found |

Not tested:

- **Firefox and WebKit.** They are not installed on this laptop. I only checked that the code uses nothing they lack. With them installed, `BROWSER=firefox npm run test:browser` runs the same test.
- **Real phones and screen readers.**
- **The new version on Cloudflare.** It ran on a local test server with the same security headers and saved copies of the live answers. The Worker code has its own unit tests.
- The autoplay tour was followed from the door through its first stops, not to the end.

New development dependency: `playwright-core`, for the browser test only. No new runtime dependency.
