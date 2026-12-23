# "VISHESH GUPTA": the apartment portfolio (plan v4)

Status:
- **Phase 1 (one gaming room) is built** as `game.html`.
- **Apartment version (this section): draft, waiting for your approval.**
- The apartment replaces the single room in section 3. Everything else below (story, game UI, modes, sound, live data, secrets, security) stays the same; it just happens across rooms.

---

## 0. The apartment: "Vishesh's Place"

### 0.1 The idea
Visitors **walk into your apartment through the front door**. You're in your gaming room, gaming. You get up and give them a **tour of your home, where each room is a chapter of your life**. The tour loops round the whole apartment and ends back in the living room, at the big window, at sunrise.

### 0.2 Floor plan (top view)

Size: **21 m wide × 14.5 m deep.** 6 rooms of 7 × 6 m, plus a hallway 2.5 m wide. Ceilings 3.2 m (real-apartment height).

```
         x = -10.5            x = -3.5             x = 3.5            x = 10.5
 z=-7.25 ┌───────────────────┬───────────────────┬───────────────────┐
         │ 🎮 GAMING ROOM     │ 📚 STUDY           │ 👾 PROJECT LAB     │
         │                   ◄►                  ◄►                   │
         │ ② Prologue         │ ③ Act I  Origin    │ ⑤ Act III Bosses×4 │
         │   (you're gaming)  │ ④ Act II Skills    │ ⑥ Game Over        │
         ├──────door─────────┴───────door────────┴───────door────────┤ z=-1.25
         │ ═══════════ HALLWAY · timeline photo wall · journey line ══ │
         ├──────door─────────┬───────door────────┬───────door────────┤ z= 1.25
         │ 🛋 LIVING ROOM     │ 🖥 SERVER CLOSET   │ 🏆 TROPHY LOUNGE   │
         │ ① Enter            │ ⑧ Act V Live       │ ⑦ Act IV Co-op     │
         │ ⑨ Epilogue (window)│                    │                    │
 z= 7.25 └────FRONT DOOR─────┴───────────────────┴───────────────────┘
   ◄► = connecting door between neighbouring rooms
```

### 0.3 The tour route (one loop, no dead ends)

```
 ① Living room (front door opens) → hallway (timeline photos) → ② Gaming room
 → ◄► ③④ Study → ◄► ⑤⑥ Project lab → hallway → ⑦ Trophy lounge
 → hallway → ⑧ Server closet → hallway → ⑨ Living room big window (sunrise)
```

### 0.3b Where the visit starts: main entrance only

Every visit starts **outside the front door**. There is no "skip to the gaming room" option.
1. The door shows your name and "PRESS START".
2. The visitor scrolls, the door opens, and they walk into the living room (cat, sunset window).
3. "In here!" comes from down the hall.
4. The visitor goes along the hallway timeline into the gaming room for the Prologue.

The tour ends at the living-room window at sunrise. The mini-map and Recruiter mode remain available during the tour.

### 0.4 Room by room

| Room | Look and mood | Story part | Key objects | "Screen" in this room |
|---|---|---|---|---|
| **🛋 Living room** (entrance + finale) | Warm, cosy; big floor-to-ceiling window onto the city | ① **Welcome**: the front door opens, your name title appears. ⑨ **Epilogue**: "Player 2 wanted" at sunrise | Front door with a "VISHESH GUPTA" doormat, couch, coffee table with resume "save file", bean bag + **cat**, plants, coat rack, the big window | Wall TV shows **"PLAYER 2: PRESS START"** in the Epilogue |
| **🚪 Hallway** | Long, gallery lights over frames | **Timeline** (between acts): framed photos with dates, school → BMU 2024 → projects → now | Photo frames with dates, shoe rack, ceiling spotlights, room name signs over each door | none |
| **🎮 Gaming room** (built ✓, resized) | RGB, neon, purple | ② **Prologue**: you're gaming, you pause, spin your chair and wave | Battle station (3 monitors), gaming chair, glass PC, neon sign, console + **cartridge rack (chapter menu)**, arcade cabinet, mini fridge, clock, calendar | Main monitor: **game menu, "PRESS START"** |
| **📚 Study** | Warm wood, desk lamp, orange → cyan | ③ **Act I Origin**: childhood desk with the old calculator and ATM model. ④ **Act II Skills**: skill-tree wall lights up | Old kid's desk, **CRT monitor**, calculator, ATM, bookshelf (certificate "manuals"), diploma, skill-tree pegboard, whiteboard "current quest" | CRT shows the **8-bit flashback**; laptop shows the **RPG skill menu** |
| **👾 Project lab** | Dark, techy; each project's colour | ⑤ **Act III Boss fights**: one station per project. ⑥ **Game Over** glitch | **4 project stations** (desk + screen + game-cover poster each), a big wall screen, tools, cables, a whiteboard of architectures | Wall screen: **boss battle** (health bar drains), then **GAME OVER** glitch |
| **🏆 Trophy lounge** | Gold, spotlit, a bit fancy | ⑦ **Act IV Co-op / Leadership** | Glass trophy case, **polaroid wall**, club banners, armchairs, a round table | TV: **multiplayer lobby** (your teams as players) |
| **🖥 Server closet** | Dark, green blinking lights, cool air | ⑧ **Act V Live Server** | 2 server racks with blinking LEDs, cables, a monitor wall, a small fan | Monitor wall: **live GitHub dashboard** |

### 0.5 How the rooms feel separate (and connected)

| Layer | What it does |
|---|---|
| **Real rooms** | Different furniture, wall colour, floor (wood / carpet / tiles) and lighting per room |
| **Room colour** | Each room's RGB / lamp colour matches its act (kept from the A + B mix) |
| **Time of day** | Every window in the apartment shows the same sky: sunset at the start → night → sunrise at the end |
| **Room name signs** | A small sign over each door lights up as you arrive: "STUDY · ACT I" |
| **Title cards** | The same big act heading + subheading as now |
| **Doors** | Doors swing open as the guide reaches them |
| **Cartridge rack** | Stays in the gaming room as the **chapter menu**; the title card shows the act's cartridge |
| **Journey line** | One glowing line on the floor through every room and the hallway |

### 0.6 Camera and seeing inside rooms
- **Follow camera:** behind your shoulder while walking, with a wider shot when you stop.
- **"Dollhouse" walls:** any wall between the camera and you **fades out automatically**, so you never lose sight of the guide, even in small rooms.
- **Doorway moments:** the camera slows as you pass through each doorway, so you feel you're entering a new room.

### 0.7 Mini-map
A small top-view apartment map sits in the corner of the screen:
- a **"You are here"** dot;
- a ✓ on each visited room;
- **click a room to jump there**.

### 0.8 Speed (keeps it as fast as one room)
- **Only the current room, the hallway and the next room are drawn**; the rest are hidden.
- Shadows come only from the sun through the current room's windows.
- On phones, rooms switch with a quick fade instead of a walk.

### 0.8b Recruiter fast lane (skip the story, see the main things)

The story tour is for people who want the full experience. **Recruiters can skip it all with one click.**

**Where the button is:**

| Place | Button |
|---|---|
| **Front door screen** (first thing anyone sees) | Big **[🚪 Take the tour]** next to a clear **[⚡ Recruiter? Skip to the essentials]** |
| **Top bar, always visible during the tour** | **[⚡ Essentials]** |
| **Pause menu (Esc)** | "Recruiter mode" |
| Direct link | `/resume` (shareable on your resume, emails, LinkedIn) |

This doesn't bring back the "skip to gaming room" option. Everyone who takes the tour still starts at the front door. The fast lane leaves the 3D apartment entirely.

**What the Essentials page shows** (one clean, fast page with **no 3D**, ready in under 1 second, printable):

| Section | Content |
|---|---|
| **Header** | Name, role, "Open to SDE roles", location / remote, availability (immediate), **[Download resume PDF]**, Email, LinkedIn, GitHub |
| **30-second summary** | 3–4 lines about you |
| **Skills** | Grouped: Languages · Web · Databases · AI/ML · Tools, with a **filter** by skill |
| **Projects** | Each one: problem → approach → result (numbers) → stack → [Demo] [Code]; filter by tech |
| **Experience and leadership** | Roles, clubs, events |
| **Education** | BML Munjal University · B.Tech CSE · 2024–2028 · CGPA |
| **Achievements and certificates** | List with links |
| **Live GitHub** | Small contribution graph |
| **Contact** | The existing secure form plus direct links |
| **Back to the tour** | "Want the full story? **Enter the apartment →**" |

- Content comes from the **same editor**, so it is never out of date.
- It's the best page for SEO.

### 0.8c Add-ons (all added)

Priority: ⭐ = in version 1 · 👍 / 🎁 = version 2 (added after go-live).

| Area | Add-on | Priority |
|---|---|---|
| **Entrance** | Doorbell (click → it rings, "Coming!") | ⭐ |
| | Name plate "Vishesh Gupta · Flat 404 (Not Found)" | ⭐ |
| | Welcome mat "Welcome, Player 2" | 👍 |
| | Smart-lock keypad shows loading as "ACCESS GRANTED" | 👍 |
| | Shoe rack: "Please take your bugs off at the door" | 🎁 |
| **Living room** | Resume on the coffee table (open / download "save file") | ⭐ |
| | TV news ticker: latest commit, latest project, "open to SDE roles" | ⭐ |
| | Record player (play/stop music, vinyl spins) | 👍 |
| | Guestbook corkboard (visitor notes, approved by you first) | 👍 |
| | Personal photo frame | 🎁 |
| **Hallway** | Timeline frames light up as you pass; hover for the year's story | ⭐ |
| | Height-chart doorframe: "2020 first app · 2024 BMU · 2026 now" | ⭐ |
| | "You are here" floor sticker | 👍 |
| **Gaming room** | Playable PC: click the monitor → mini desktop with your **terminal** | ⭐ |
| | Headset glows when sound is on | 👍 |
| | Stream-overlay mode with compliment chat | 🎁 |
| **Study** | Certificate drawer (slides open, browse certificates) | ⭐ |
| | Open notebook with "how I learned" notes, page flip | 👍 |
| | Sticky-note wall of small learnings | 🎁 |
| | Desk lamp switch | 🎁 |
| **Project lab** | Live demo (screen recording / GIF) on each station | ⭐ |
| | Floating architecture hologram per project | 👍 |
| | Printed best-code snippet on the wall | 👍 |
| | "Bug jar": click → hardest bug I fixed | 🎁 |
| **Trophy lounge** | Testimonial letters (professors / teammates) | ⭐ |
| | Trophy close-up: click → rotates with its story | ⭐ |
| | Waving club banners | 👍 |
| **Server closet** | Uptime board: "Portfolio ONLINE", visitors today | 👍 |
| | Racks labelled with your tech stack | 👍 |
| | Rack LEDs blink your name in Morse | 🎁 |
| **Whole apartment** | Smart speaker guide: click → "Where are the projects?" (pre-written answers, no AI cost) | ⭐ |
| | Footstep sounds per floor type | 👍 |
| | Rain at night, clearing by sunrise | 👍 |
| | Light switches by each door | 🎁 |
| | 5 hidden keys unlock a **secret room** | 🎁 |
| | Day/night toggle in free-roam | 🎁 |
| | Visitor-trail heatmap on the mini-map (private, aggregate) | 🎁 |

**Things you'll need to give me for these:**
- testimonial quotes (with the person's OK);
- project demo recordings;
- certificates;
- timeline dates;
- personal photos (optional).

### 0.9 Apartment build phases (these replace the old P1; every later phase stays)

| # | Phase | What gets built | How you check | Done when |
|---|---|---|---|---|
| **P1a** | **Apartment shell** | Walls, floors, ceilings, all doors and windows, hallway, room lighting, dollhouse wall-fade, mini-map, draw-only-nearby-rooms | Fly-through screenshots of every room plus the local link | Every room and door is in place; ≥ 30 fps on your laptop |
| **P1b** | **Furnish the rooms** | Move the built gaming-room items into the right rooms; build the new rooms' furniture (living room, study, project lab, trophy lounge, server closet, hallway timeline) | Screenshot of each room | Every object in section 0.4 is present |
| **P1c** | **Tour through the apartment** | Route through the doors, camera, door animations, room signs, title cards, per-room screens, sky through every window | Scroll the full loop | Every act happens in its room; the loop ends at the living-room window |

**Total phases now: 11.** P1a, P1b and P1c, then the same P2–P9 as before (story content, game UI and modes, wow moments, interaction/sound/secrets, live features, your avatar, phone/SEO, go live).

### 0.9b Progress (autopilot)
- [x] **P1a + P1b + P1c done** (`apt.html`, `src/apt/`): 6 rooms + hallway with door/window openings, swinging doors, sky dome + city through every window; every room furnished (rooms per 0.4); front-door walk-in → hallway → gaming room; guide walks room to room through doors; dollhouse wall fade; draw-only-nearby rooms; mini-map with jump + visited ticks; room signs; hallway timeline frames light up; height chart; doorbell; name plate; doormat; TV news ticker; resume on coffee table; smart speaker; trophy close-up; PC opens the terminal; arcade plays Guess the Stack. 34–48 fps on the dev server. Tests for routing + timeline.
  - Open: Game Over story (placeholder), testimonials (hidden until added), certificates (drawer says "being sorted").
- [x] **P2 done**: editor "Story" tab (Game Over story + show tick, hallway timeline, testimonials, certificates). Migration `0005_story.sql` (new tables only). The Game Over act appears only once written and ticked; testimonials start hidden; the study wall shows real certificates only; the drawer lists them. Worker tests added.
  - Waiting on you: write the Game Over story, timeline years, testimonials (with permission), certificates.
- [x] **P3 done**: `/resume` Essentials page (Worker-rendered from the database, no 3D, printable, skill filter, strict CSP, all text escaped, in the sitemap). Education line in the editor's Story tab. In the tour: pause menu (Esc / ☰), quest log (Q), Speedrun mode (plays itself; any scroll or key hands control back).
  - Later (v2): New Game+ commentary, credits roll, player name. Speedrun's auto-advance still needs one uninterrupted watch-through (P8 check).
- [x] **P4 done**: LEVEL UP burst on each new level; 8-bit pixel flashback as the origin story opens. Already in from P1: skill tree lighting, trophy glow, live TV dashboard, Game Over glitch, sunrise epilogue, polaroids. Both new moments are off for reduced motion.
  - Later (v2): monitor fly-in, PC Build (part → tech).
- [x] **P5 done**: secrets with a "SECRET FOUND" toast (cat ×5 backflip, fridge lines, Konami → 8-bit mode); the quest log counts secrets; the certificate drawer lists certificates (from P2). Fixed: the server was silently dropping the tour's click events (allow-list), and the apartment now counts page views.
  - Waiting on you: lore notes and any funny lines you want (drafts are in the code; edit freely). Later (v2): music per act, footsteps, voice clips, live demo recordings on the lab stations.
- [x] **P6 done**: public visitor counter `/api/visitors` (all-time sum of the existing daily-hashed unique counts; no personal data; rate limited 30/min per visitor), shown on the epilogue card as "You're visitor #N". "Currently building / learning" line in the editor's Story tab, shown as a tag in the server closet.
  - Skipped: Spotify (needs your Spotify developer app + secrets). Later (v2): arcade leaderboard (needs signed game sessions so scores can't be faked).
- [x] **P7 done**: avatar loader. Drop a rigged `public/models/avatar.glb` (Mixamo or Ready Player Me bones, under 8 MB) and the tour swaps the stand-in for it: lazy-loaded, scaled to 1.75 m, same poses (sit, stand, walk, wave, point). No file → stand-in stays.
  - Waiting on you: the avatar file itself. When it arrives, the arm angle constant may need one tuning check.
- [x] **P8 done**: automatic quality (high/medium/low from the frame rate; phones start at medium; low turns off bloom and shadows), a full text version of every act for screen readers and search engines, a no-JavaScript note and a "3D couldn't start" screen (both point to /resume), page description. Phone check at 375×812: HUD, map, story card and bubble fit; the ⚡ Essentials button now stays on phones as an icon. Keyboard: Space/←/→ stops, Esc menu, Q quest log, map rooms are focusable.

- [x] **Polish pass done** (your queued request, before go-live):
  - Motion: every smoothing step (camera, scroll, guide turn, lights, doors, trophies, cartridges) is time-based, so it feels the same at 30, 60 or 144 fps.
  - UI: smoother easing everywhere; intro rises in; the story card reveals line by line on each stop; bubble pops from its tail; title card gets a vignette so it always reads; springy toasts; menu opens smoothly; hover/focus states on all buttons; visible keyboard focus ring.
  - Bugs fixed: lab spotlight blew the active poster out to a white glare (sat ~1 m away at up to 50); the speech bubble covered the poster being presented (now anchored beside the head); bubble no longer rewrites its style every frame.
  - Checked: all 10 stops with no console errors; Speedrun plays start to finish on its own.
- [x] **Speed (2026-12-22)**: opens about 3x faster. Only the front door is prepared before the curtain lifts; rooms are painted (`src/game/paint.ts`) and sent to the graphics card in small pieces while you read the title. Rooms are drawn only while you are inside or a door to them is open. Never turn `shadowMap.enabled` off at runtime and keep `PCFShadowMap`: both make every program rebuild.
- [x] **Final pass (2026-12-22)**: QuestOS and RetraLytix (work experience) added; clicking a project, step or room goes straight there; real brand logos on the tech wall, contact room, panels and `/resume`; Leadership room has one readable board; walls block clicks; phone framing for every board. Editing: ring the front doorbell 5 times → **Update** screen (resume, links, projects), one-command setup `npm run setup-editor`. Migration 0009.
- [x] **P9 done (live 2026-12-22)**: the apartment is the homepage; the particle site is at `/classic` (noindex); `/resume` is the Essentials page. Migration 0005 applied to production (new tables only). Live checks passed: all routes, 5/5 security headers, CSP (no violations), `/admin` 404, contact rejects cross-site posts, editor sign-in opens (Ctrl+Shift+E / 5 taps on VG / private path), GitHub data, visitor counter. Rollback version if ever needed: `a0b57a77-2e41-435b-9da0-b2de60e1ef0c`.
- [x] **Room names, plates and real data done (2026-12-22)**: rooms are now About me, Study, Project, Leadership, GitHub and Contact room (names above are the old ones; code ids unchanged). Name plates are fixed to the door leaves and swing with them. The GitHub room draws the real day-by-day contribution graph, read by the Worker from the public profile page (no token, cached 1 h, falls back to the last good copy). The study is one tech-stack wall: a key per skill, lit by project. The former living room is the Contact room: resume on the wall, download, links, meeting email. The bottom bar is gone; a Pause button shows only while the tour plays. The resume PDF lives in KV (`vishesh-gupta-sde-resume.pdf` + `.webp` preview), never in the repo; migrations `0007` and `0008` point the profile at it.

### 0.10 Decisions for you
1. Is the **floor plan and route** OK, or do you want to swap any rooms?
2. Add the **balcony** (credits roll and city view) now, or later?
3. Keep the **cartridge rack as the chapter menu** in the gaming room? (Recommended: yes.)

Contents:
1. The concept
2. The visitor's journey from start to finish
3. The room: zones, objects, positions
4. The storyline: Prologue, five acts, Epilogue
5. How every act is presented (the five-beat pattern)
6. Game UI (HUD, menus, pop-ups)
7. Modes: Story, Speedrun, Recruiter, Free-roam, New Game+
8. Interaction and controls
9. Sound
10. Live and dynamic data
11. Hidden secrets and easter eggs
12. Content: what you edit in the editor
13. Security and privacy for the new features
14. Phone, accessibility, SEO, performance
15. Code structure
16. Build phases (with checks)
17. What I need from you
18. Risks and fallbacks
19. Decisions before Phase 1

---

## 1. The concept

**In one line:** visitors enter your **gaming room at sunset**. You're playing a game; you pause, spin round in your chair, and give them a **room tour that is really your life story**, told like a **game campaign** with levels, boss fights and achievements. The story ends at **sunrise**, with you offering them a second controller ("Player 2 wanted").

**Design rules:**

| Rule | Meaning |
|---|---|
| **Gaming on the outside, professional inside** | The look is playful; the content (problems, results, code) is serious and real |
| **Every object means something** | Nothing is decoration only; each item ties to a part of your story |
| **Always know where you are** | Every act has a big heading and a subheading, the XP bar, the level badge and the mini-map |
| **Never trap a recruiter** | Recruiter mode is one click away at all times |
| **Time = growth** | Lighting moves from sunset → night → 2 AM → sunrise across the acts |
| **Editable** | All text, photos and lines come from your private editor |
| **Security first** | The same hidden editor, passkeys and security headers, with no outside scripts |

---

## 2. The visitor's journey, start to finish

```
 BOOT SCREEN ──► TITLE SCREEN ──► CHOOSE MODE ──┬─► STORY MODE (full tour, ~4–6 min)
 (2–3 s)          "Press Start"   + player name  ├─► SPEEDRUN (60-second auto tour)
                                                  └─► RECRUITER MODE (plain resume page)

 STORY MODE:
 Prologue ► Act I ► Act II ► Act III (4 boss fights) ► "Game Over" lesson ► Act IV ► Act V ► Epilogue
                       │ side quests (optional) in between │
 ──► SCORE SCREEN ──► CREDITS ──► FREE-ROAM (explore the room) ──► NEW GAME+ (replay with extra commentary)
```

---

## 3. The room

Size: **14 m wide × 10 m deep, walls 4.2 m high.** The front side is open, and the camera looks in from there.

### 3.1 Top-view map

```
 ┌──────────────────────────────────── BACK WALL ──────────────────────────────────────┐
 │ [NEON SIGN "VISHESH GUPTA"]   [GAME-COVER POSTERS ×4]    [TROPHY CASE]  [POLAROID WALL] │
 │ [RGB CLOCK] [CALENDAR]                                                               │
 │ ┌──────── BATTLE STATION ─────────┐   ┌─ WHITEBOARD ─┐      [ARCADE CABINET]          │
 │ │ 3 monitors · RGB keyboard · mic │   │ current quest │      "Guess the Stack"         │
 │ │ glass PC tower · headset stand  │   └──────────────┘      + leaderboard              │
 │ │ lava lamp · energy drink can    │                                                   │
 │ └─────────────────────────────────┘                                                   │
 │        (gaming chair) ★START                                        [MINI FRIDGE]     │
 L                                                                                      R
 │ [SHELF OF ORIGINS]               ░░░░ RGB-lit rug ░░░░                  ┌──────────┐  │
 │  calculator · ATM model                                                 │ CONSOLE  │  │
 │  "manual" books (certificates)                                          │ CORNER   │  │
 │  figure collection                                    [BEAN BAG + CAT]  │ TV + GH  │  │
 │                                                                         └──────────┘  │
 │ [SKILL TREE PEGBOARD (glowing)]   [DIPLOMA FRAME]           ┌───── WINDOW ─────┐      │
 │                                                             │ city: sunset →    │      │
 │                                                             │ night → sunrise   │      │
 └────────────────────────── open side: camera looks in from here ──────────────────────┘
```

### 3.2 Zones

| Zone | Where | Acts that use it |
|---|---|---|
| **Battle station** | Back-left | Prologue, Act III (monitor fly-in), the "Currently" screen |
| **Shelf of origins** | Left wall, front | Act I, side quest (certificates) |
| **Skill tree wall** | Left wall, back | Act II |
| **Game-cover posters** | Back wall, centre | Act III (one boss per poster) |
| **Trophy case + polaroid wall** | Back-right | Act IV |
| **Console corner** | Right wall | Act V |
| **Arcade cabinet** | Back-right, floor | Side quest, free-roam |
| **Window** | Right wall, front | Epilogue |

### 3.3 Every object

| # | Object | Look | Story meaning | Click / hover |
|---|---|---|---|---|
| 1 | **Battle station desk** | Black desk with an RGB strip underneath | Where everything happens | none |
| 2 | **3 monitors** | Left: code · Middle: game ("PAUSED") · Right: "Currently: …" | Daily life and current work | Middle → Act III fly-in; Right → "Currently" status |
| 3 | **RGB keyboard and mouse** | Keys glow in waves | Coding | Typing sound |
| 4 | **Glass PC tower** | RGB fans; visible parts | **Your tech stack as PC parts** | Opens the "PC Build" panel (CPU = Python, GPU = AI/ML, RAM = Databases, SSD = Git/DevOps, PSU = Coffee ☕) |
| 5 | **Headset on a stand** | Black with a glowing ring | Music | Toggles sound on/off |
| 6 | **Microphone** | Boom arm | Talks / communication | Plays a voice clip (if provided) |
| 7 | **Gaming chair** | Black and accent colour | Start point | Click → back to the Prologue |
| 8 | **Lava lamp** | Slowly moving blobs | Mood | Changes colour |
| 9 | **Energy drink can** | On the desk | 3 AM debugging | Easter egg line |
| 10 | **Neon sign "VISHESH GUPTA"** | Flickers on at the start | Your brand | Konami-code hint |
| 11 | **RGB wall clock** | Digital | Real visitor time | none |
| 12 | **Wall calendar** | Paper with marks | **Timeline of your life** | Opens the timeline (school → BMU 2024 → projects → now) |
| 13 | **Game-cover posters ×4** | Each project as a game box cover in its colour | Projects | Jumps to that boss fight |
| 14 | **Whiteboard** | Marker sketch | **Current quest**: what you're learning now | Shows the "Current quest" card |
| 15 | **Shelf of origins** | Wood and LED | Beginning | none |
| 16 | **Old calculator** | Grey with an LCD | First app | → Act I |
| 17 | **ATM model** | Small blue box | ATM simulator | → Act I |
| 18 | **"Manual" books** | Spines = certificates and courses | Learning | Opens a certificate viewer |
| 19 | **Figure collection** | Small figures | Personality | Fun fact |
| 20 | **Skill tree pegboard** | Glowing nodes and lines | Skills | → Act II; hovering a node shows how you learned it |
| 21 | **Diploma frame** | Gold frame | BMU · B.Tech CSE · CGPA 8.56 | Education card |
| 22 | **Trophy case** | Glass with lit shelves | Achievements and roles | → Act IV |
| 23 | **Polaroid wall** | Real event photos | Memories | Photo viewer |
| 24 | **Arcade cabinet** | Retro cabinet with your logo | **Guess the Stack game** | Plays the game plus the leaderboard |
| 25 | **Console corner TV** | Big TV, console, controllers | **Live GitHub** | → Act V |
| 26 | **Bean bag** | Big and soft | Relax | none |
| 27 | **Cat** | Sleeps, then follows you between acts | Companion | Random fun fact about you |
| 28 | **Mini fridge** | Glowing inside | Easter egg | Opens: "Fuel for 3 AM debugging 🥤" |
| 29 | **Window + city** | Sunset → night → sunrise | Time = growth | → Epilogue |
| 30 | **Retro visitor counter** | 7-segment display on the arcade | "Player #1,284" | none |
| 31 | **Lore notes ×5** | Small glowing paper notes hidden around the room | Secret stories | Collectible (3/5 found) |
| 32 | **Glowing journey line** | On the floor, draws itself as you scroll; takes each act's colour | The path | none |
| 33 | **Retro console + cartridge rack** | Console beside the battle station; wall rack with one labelled cartridge per act | **Chapter menu**: each cartridge = one act | Click a cartridge → jump to that act |

### 3.4 Lighting by act (time of day)

| Act | Time | Sky | Room light | Accent RGB colour |
|---|---|---|---|---|
| Prologue | 6 PM sunset | Orange-pink | Warm sunlight on the floor | Purple |
| Act I | 7 PM dusk | Purple | Desk lamp turns on | Warm amber |
| Act II | 9 PM | Deep blue | Skill tree glow | Cyan |
| Act III | 11 PM–1 AM | Dark, city lights | Monitor glow | **Each project's colour** |
| "Game Over" | 1:30 AM | Dark | Red warning flicker, then calm | Red → white |
| Act IV | Midnight warmth | Dark | Fairy lights and trophy spots | Gold |
| Act V | 2 AM | Darkest | TV glow only | Green (GitHub) |
| Epilogue | 6 AM sunrise | Gold | **The whole room turns golden** | White-gold |

---

## 4. The storyline

Each act lists its **heading** (big title), **subheading** (what it explains), **scene**, **speech lines**, **story panel content**, **unique visual** and **reward**.

### PROLOGUE: "Press Start"
- **Heading:** PLAYER ONE HAS ENTERED THE ROOM
- **Subheading:** Who I am, and what this journey will show you
- **Scene:** Sunset. You're in the chair playing a game, with keyboard sounds. You notice the visitor, the middle monitor shows **PAUSED**, you take the headset off, spin the chair and wave.
- **Says:** "Oh hey{, NAME}! Didn't see you there. Want the tour? It's kind of my whole story."
- **Panel:** **Character stats card** (RPG style)
  - Name: Vishesh Gupta · Class: Software Engineer · Guild: BML Munjal University · Level: B.Tech CSE (2024–2028)
  - Stats bars: Problem-solving · Building · Teamwork · Leadership · Curiosity (values are yours to set)
- **Unique visual:** The neon sign flickers on; the XP bar appears.
- **Reward:** none (the tour starts).

### ACT I: "Origin Story" (Level 1)
- **Heading:** LEVEL 1: THE CURIOUS KID
- **Subheading:** Where my curiosity about how things work began
- **Scene:** Dusk; the desk lamp turns on. You walk to the shelf and pick up the old calculator.
- **Says:** "This is where it started…"
- **Unique visual:** A **pixel-art flashback** plays on the wall like a retro cutscene: a bored vacation → the first calculator → ATM simulator → quiz app → weather dashboard.
- **Panel:** Chapter "How does this actually work?" (your existing text).
- **Reward:** 🏆 **First Build**: wrote my first working app.

### ACT II: "Training Arc" (Levels 2–3)
- **Heading:** LEVEL 2: GRINDING THE FUNDAMENTALS
- **Subheading:** The skills I trained, one unlock at a time
- **Scene:** Night. You touch the pegboard.
- **Says:** "Every good character needs a training arc. This was mine."
- **Unique visual:** **Skill tree nodes light up one by one**, connected by lines. Branches: Languages → Web → Databases → AI/ML → Tools.
- **Panel:** Fundamentals chapter plus skill tags.
- **Side quest (optional):** "Read the Manuals": the certificate books.
- **Reward:** 🏆 **Skill Tree Unlocked**, then LEVEL UP → 3.

### ACT III: "Boss Fights" (Levels 4–7, one per project)
- **Heading (example):** BOSS FIGHT 1: FIXONCE
- **Subheading:** A real problem I faced, and how I beat it
- **Scene:** The RGB lights switch to the project's colour. You point at the game-cover poster, sit at the battle station, and the **camera flies into the middle monitor**.
- **Unique visual:** A **boss battle card** with a **boss health bar that drains as you scroll**:
  - 👾 **The Boss (problem):** "At 3 AM, the engineer on call rediscovers yesterday's fix."
  - 🧠 **Strategy (approach):** how you built it
  - 💎 **Loot (result):** the outcome, with real numbers
  - 🛠 **Gear (stack):** Python · FastAPI · Gemini · CI
  - Buttons: **[▶ Watch replay]** (demo) · **[⌥ View source]** (GitHub)
- **Dialogue choice:** **[Tell me more]**: a deeper technical story (architecture, hardest bug) · **[Next boss]**
- **Reward:** 🏆 **Boss Defeated: FixOnce**. The same happens for Scholarship Keep, Syncora and RoleRadar.

### INTERLUDE: "Game Over" (a lesson from failure)
- **Heading:** GAME OVER… CONTINUE?
- **Subheading:** Something that failed, and what it taught me
- **Scene:** The screen flickers red and shows "GAME OVER", then "CONTINUE? ▶ YES".
- **Says:** "Not every run is a win. This one taught me the most."
- **Panel:** An honest short story of a failure and the lesson (**you write this**).
- **Reward:** 🏆 **Respawned**.

### ACT IV: "Multiplayer Mode" (Level 8)
- **Heading:** LEVEL 8: CO-OP, LEADING TEAMS
- **Subheading:** What I do beyond code: leadership, events, campus life
- **Scene:** Midnight with fairy lights. You open the glass trophy case.
- **Says:** "Solo is fun. Teams are where real things ship."
- **Unique visual:** **Each trophy glows in turn** (Hult Prize BMU, EIS 4.0 I2E, Social Media Club, Student Events & Engagement Team), and its polaroid photo lights up beside it.
- **Panel:** Beyond-code roles plus a photo viewer.
- **Reward:** 🏆 **Team Player**.

### ACT V: "Still Online" (Level 9)
- **Heading:** LEVEL 9: LIVE SERVER
- **Subheading:** What I'm building right now, live from GitHub
- **Scene:** 2 AM. You sit on the bean bag (the cat moves), pick up the controller, and the TV turns on.
- **Unique visual:** A **player profile screen** with a live contribution graph, streak, repos, latest commit, and "Currently building / learning".
- **Says:** "This part updates itself. I'm still playing."
- **Reward:** 🏆 **Live Server**.

### EPILOGUE: "Player 2 Wanted"
- **Heading:** NEXT LEVEL: YOUR TEAM?
- **Subheading:** I'm open to SDE roles. Here's how to reach me.
- **Scene:** **Sunrise.** The room turns golden. You open the window, turn round and hold out a second controller.
- **Says:** "That's my story so far. Want to play the next level together?"
- **Panel:** "PRESS START TO CONTACT" blinking, plus a **character-select-style contact screen**:
  - **[✉ Email] [in LinkedIn] [⌥ GitHub] [💾 Download save file (resume PDF)]**
  - **[Send a message]** (the existing secure form)
- **Reward:** 🏆 **Tour Complete 100%**

### After the tour
1. **Score screen:** Achievements 10/10 · Lore found 3/5 · Side quests 1/2 · Time 4:12 · "Player #1,284".
2. **Credits roll:** "Designed & built by Vishesh Gupta · Three.js · Cloudflare · Thanks for playing".
3. **Free-roam:** drag to look around and click anything.
4. **New Game+:** replay with director's-commentary lines and the deeper "Tell me more" stories turned on.

### Side quests (optional stops, shown as "!" markers)

| Side quest | Where | What |
|---|---|---|
| **Read the Manuals** | Book shelf | Certificates and courses viewer |
| **Arcade Challenge** | Arcade cabinet | Play Guess the Stack and get on the leaderboard |
| **Timeline** | Wall calendar | Full dated life timeline |
| **PC Build** | Glass PC tower | Tech stack as PC parts |

---

## 5. How every act is presented (the five-beat pattern)

| Beat | Scroll share | What happens |
|---|---|---|
| **① Title card** | 10% | The screen dims and "ACT II · TRAINING ARC" slams in with the subheading, then fades |
| **② Transition** | 15% | Lighting and time of day change; the camera flies to the zone |
| **③ Walk and action** | 25% | The character walks the glowing line and does the act's action |
| **④ Story panel** | 40% | Panel and speech bubble; the unique visual plays |
| **⑤ Reward** | 10% | Achievement toast, the XP bar fills, LEVEL UP |

**Title card (beat ①):**
```
┌──────────────────────────────────────────────────────────────┐
│ XP ████████░░░░░░░░░░░░  LVL 2/9           ♪  ⏸  ≡ Quests  ⌂ │
│                                                              │
│                        ─── ACT II ───                         │
│                  T R A I N I N G   A R C                      │
│          "The skills I trained, one unlock at a time"         │
└──────────────────────────────────────────────────────────────┘
```

**Story panel (beat ④):**
```
┌──────────────────────────────────────────────────────────────┐
│ XP ███████████░░░░░░░░░  LVL 2/9           ♪  ⏸  ≡ Quests  ⌂ │
│                         ┌────────────────────┐      ┌───────┐ │
│                         │"Every good character│      │ mini  │ │
│                         │ needs a training arc"│      │ map ● │ │
│                         └─────────▽──────────┘      └───────┘ │
│  ┌──────────────────────┐       🧍 you   ◉ skill tree          │
│  │ LEVEL 2              │                 lighting up         │
│  │ GRINDING THE         │                                     │
│  │ FUNDAMENTALS         │        ┌──────────────────────────┐ │
│  │ The skills I trained │        │ 🏆 ACHIEVEMENT UNLOCKED   │ │
│  │ [DSA][Python][Java]… │        │    Skill Tree Unlocked    │ │
│  │ [Tell me more] [Next]│        └──────────────────────────┘ │
│  └──────────────────────┘                                     │
│                [Recruiter mode]          Scroll ↓ / Space      │
└──────────────────────────────────────────────────────────────┘
```

### 5.1 How each act feels separate: the "Cinematic + Gamer" mix (chosen)

It's one room. Each act is set apart by **5 simple layers**:

| Layer | From | What it does |
|---|---|---|
| **Colour theme** | A | RGB strips, lamps and the story card take the act's colour |
| **Spotlight zone** | A | The room dims to about 25%, and only the act's zone is lit like a stage |
| **Time of day** | A | The window sky moves from sunset to sunrise across the acts |
| **Game cartridge** | B | Each act has its own cartridge. At the start of the act, a close-up shows it sliding into the console beside the battle station (1–2 s), then it boots |
| **Monitor screen style** | B | The 3 monitors and the TV switch to the act's screen style |

**Order inside an act** (it fits the five-beat pattern):
1. Cartridge clicks in, the screen boots and the title card appears.
2. The room dims, the act's spotlight turns on, and the colour and sky shift.
3. You walk to the lit zone.
4. The story panel opens, styled in the act's colour.
5. Achievement unlocked; the cartridge pops out and goes back on the rack.

| Act | Cartridge label | Colour | Time / sky | Spotlight on | Monitor / TV screen style |
|---|---|---|---|---|---|
| **Prologue** | *VISHESH GUPTA: Start* | 🟣 Purple | 6 PM sunset | Battle station | Game menu ("PRESS START") |
| **Act I: Origin** | *Level 1: The Curious Kid* | 🟠 Warm orange | 7 PM dusk | Shelf of origins | **8-bit pixel game** (flashback plays here) |
| **Act II: Skills** | *Level 2: Training Arc* | 🔵 Cyan | 9 PM | Skill tree wall | **Skill-tree / RPG menu** |
| **Act III: Projects** | *Boss Fight: {project}* (one cartridge per project) | **The project's own colour** | 11 PM–1 AM | Game-cover poster + battle station | **Code editor** that turns into a **boss battle screen** |
| **Game Over** | *glitched cartridge* | 🔴 Red → white | 1:30 AM | Whole room flickers | **Glitch / "GAME OVER – CONTINUE?"** |
| **Act IV: Leadership** | *Level 8: Co-op* | 🟡 Gold | Midnight | Trophy case + polaroids | **Multiplayer lobby** (team names as players) |
| **Act V: Live** | *Level 9: Live Server* | 🟢 Green | 2 AM | Console corner | **Live dashboard** (GitHub) |
| **Epilogue** | *Player 2: Insert Coin* | ⚪ Sunrise gold-white | 6 AM sunrise | Window, then the whole room lights up | **"PLAYER 2 – PRESS START"** contact screen |

**Cartridge rack:** a wall shelf beside the battle station holds all the cartridges. Played ones get a ✓ glow, and clicking any cartridge jumps to that act. This doubles as a **visual chapter menu**.

---

## 6. Game UI (HUD and menus)

| Element | Where | Behaviour |
|---|---|---|
| **Boot screen** | Full screen | Text boot: "VISHESH GUPTA v2.0 · loading skills.dll ✓ projects.exe ✓", shown while the files load |
| **Title screen** | Full screen | Game-style logo plus a blinking "Press any key to start" |
| **Mode select** | Centre | Story / Speedrun / Recruiter, plus an optional "Enter player name" |
| **Loading tips** | Bottom of the boot and title screens | Random tips |
| **XP bar** | Top | Overall progress |
| **Level badge** | Top-left | "LVL 3/9" |
| **Quest log** | Opens from the right | Acts and side quests with ✓ marks; click to jump |
| **Mini-map** | Top-right | Room outline, your dot, "!" markers for side quests |
| **Achievement toast** | Bottom-right | Icon, name and a "ding" |
| **Level-up flash** | Centre | Short "LEVEL UP" burst |
| **Speech bubble** | Above your head | Typewriter text |
| **Story panel** | Left (bottom on phones) | Heading, subheading, details, buttons |
| **Hover label** | At the cursor | Object name |
| **Pause menu (Esc)** | Centre | Resume · Quest log · Settings (sound, music, quality, motion) · Recruiter mode · Restart |
| **Recruiter button** | Always visible | Goes straight to the resume page |
| **Score screen, credits** | Full screen | At the end |

---

## 7. Modes

| Mode | What it does | Length |
|---|---|---|
| **Story Mode** | The full tour with everything | 4–6 min |
| **Speedrun** | Auto-plays the main acts with short lines; the visitor just watches | ~60 s |
| **Recruiter Mode** | A clean, fast, printable page: summary, skills, projects (problem / approach / result), experience, education, contact, resume download. **No 3D.** | 10 s scan |
| **Free-roam** | After the tour: look around and click objects | Any |
| **New Game+** | Replay with commentary and the deep "Tell me more" stories turned on | 6–8 min |

---

## 8. Interaction and controls

| Input | Action |
|---|---|
| Scroll / swipe | Move through the story |
| **Space / →** | Next beat · **←** previous |
| **W A S D** | Move between stops (game feel) |
| **Esc** | Pause menu |
| **Q** | Quest log · **M** mute |
| Click an object | Explains it or jumps to its act |
| Click yourself (the character) | Funny reaction line ("Still debugging, one sec…") |
| Click the cat | Fun fact |
| Drag (free-roam) | Look around |
| Ctrl+K | Existing command palette |
| Konami code ↑↑↓↓←→←→BA | Secret 8-bit room mode |
| VG logo ×5 / Ctrl+Shift+E | Hidden editor entry (unchanged) |

---

## 9. Sound (all off until the visitor turns it on)

| Sound | When |
|---|---|
| **Music per act** | Prologue calm lo-fi → Act I nostalgic chiptune → Act II upbeat training beat → Act III intense boss music → Game Over sad 8-bit → Act IV warm → Act V night lo-fi → Epilogue hopeful sunrise theme |
| **Sound effects** | Keyboard typing, footsteps, chair spin, achievement ding, level-up jingle, pause blip, menu clicks, arcade sounds, fridge open, cat purr |
| **Your voice clips** (optional) | "Hey!", "Welcome to my room", "Let's build something": recorded by you |

All sound is generated in the browser or comes from small files hosted on your own site. Nothing is loaded from outside.

---

## 10. Live and dynamic data

| Feature | Source | Where shown |
|---|---|---|
| **GitHub stats** | Your existing `/api/github` | Console TV (Act V) |
| **"Currently" status** | New editor field | Right monitor and the TV |
| **Visitor counter** | New: Worker + database, one count per visitor per day | Arcade counter, score screen |
| **Arcade leaderboard** | New: Worker + database | Arcade cabinet |
| **Now playing (Spotify)** | New: Spotify API through the Worker (your token kept as a secret) | Small display by the headset |
| **Real-time day/night** (optional setting) | The visitor's clock | Free-roam lighting |
| **Live clock** | The visitor's clock | RGB clock |

---

## 11. Hidden secrets and easter eggs

| Secret | How to find it | Reward |
|---|---|---|
| **5 lore notes** | Hidden around the room (under the desk, behind the plant, inside the fridge…) | Short fun stories about you; "Lore Master" achievement |
| **Konami code** | Keyboard | The room turns into **8-bit pixel style** |
| **Cat** | Click 5 times | The cat does a trick and gives a secret achievement |
| **Energy drink / fridge** | Click | Funny line |
| **Neon sign** | Click 3 times | Flickers and shows a hint |

---

## 12. Content you will edit in the editor

**Existing fields (already in the editor):**
- profile, photo, chapters, skills, projects, beyond-code roles, GitHub block, contact, resume.

**New fields (added in Phase 2):**

| Field | Used for |
|---|---|
| Act headings and subheadings | Every title card |
| Speech lines per act, and funny click lines | Bubbles |
| Character stats (names and values) | Prologue stats card |
| Per project: problem, approach, result (numbers), demo link, the "Tell me more" deep story | Boss fight cards |
| "Game Over" failure story | Interlude |
| Timeline entries (date and event) | Wall calendar |
| Certificates (title, issuer, date, image) | Manuals shelf |
| Event photos with captions | Polaroid wall |
| PC Build mapping (part → tech) | Glass PC tower |
| "Currently building / learning" | Monitor and TV |
| 5 lore notes, cat fun facts, loading tips | Secrets and tips |
| Voice clips (optional upload) | Sound |
| Credits text | Credits roll |

---

## 13. Security and privacy (new features)

| Feature | Protection |
|---|---|
| **Player name** | Stays **only in the visitor's browser** (localStorage). It is never sent to the server, and it's shown as plain text so no code can be injected. |
| **Leaderboard** | Names limited to 12 characters with a letters/numbers whitelist and a bad-word filter. Scores are checked on the server (a signed game session, so fake scores are rejected). Rate limited per IP. You can remove entries in the editor. |
| **Visitor counter** | No personal data stored: only a hashed, daily-rotating ID, the same privacy model as the current analytics. |
| **Spotify** | Your token is a Worker secret and never reaches the browser. Only song name and artist are sent out, and the result is cached. |
| **Uploads (photos, certificates, voice)** | Editor only, behind a passkey. Type and size checked; served from your own site. |
| **Everything else** | Same security headers, CSP (no outside scripts), CSRF checks, hidden editor (no `/admin`), passkeys. |

---

## 14. Phone, accessibility, SEO, performance

| Item | Plan |
|---|---|
| **Quality levels** | High / Medium / Low, picked automatically from the frame rate; changeable in settings |
| **Phone** | Low quality, tap to continue, panel at the bottom, simpler camera shots |
| **Keyboard** | The whole tour works without a mouse |
| **Reduced motion** | Fades instead of camera flights; no flicker |
| **Screen readers** | A full text version of every act, built into the page |
| **SEO** | The text version plus Recruiter mode page are readable by Google |
| **Targets** | First screen in under 3 s · desktop at least 45 fps · phone at least 30 fps · avatar under 8 MB · Lighthouse accessibility ≥ 90 |

---

## 15. Code structure

| File | Job |
|---|---|
| `index.html` | Boot screen, title screen and HUD markup |
| `src/game/main.ts` | Start-up, render loop |
| `src/game/room/*.ts` | Room zones (battle station, shelf, skill tree, posters, trophies, console, arcade, window) |
| `src/game/textures.ts` | Textures drawn in code |
| `src/game/lighting.ts` | Time-of-day system (sunset → sunrise) |
| `src/game/story.ts` | **All acts as data**: beats, scroll ranges, camera shots, lines. Unit-tested. |
| `src/game/camera.ts` | Camera shots and fly-ins |
| `src/game/character.ts` | Stand-in now, your avatar plus animations later |
| `src/game/hud/*.ts` | Boot, title, mode select, XP, quest log, mini-map, toasts, pause, score, credits |
| `src/game/fx/*.ts` | Pixel flashback, skill tree, boss card, level-up, 8-bit mode |
| `src/game/interact.ts` | Hover, click, keyboard |
| `src/game/audio.ts` | Music per act, sound effects, voice |
| `src/game/secrets.ts` | Lore notes, Konami code, cat |
| `src/game/quality.ts` | Quality levels |
| `src/recruiter/*` | Recruiter mode page |
| `worker/` | New endpoints: `/api/visit`, `/api/leaderboard`, `/api/nowplaying` + validation + database migration |
| `src/editor/*` | New editor fields from section 12 |

---

## 16. Build phases (you approve each one)

| # | Phase | What gets built | How you check | Done when |
|---|---|---|---|---|
| **P1** | **Gaming room** | All zones and objects from section 3, time-of-day lighting, quality levels | Screenshots of each zone plus a local link | Every object in place; ≥ 45 fps |
| **P2** | **Story engine and content** | Five-beat system, all acts, title cards, story panels, boss cards, Game Over, side quests, new editor fields | Scroll the full story | Every act shows the right heading, panel and reward |
| **P3** | **Game UI and modes** | Boot, title, mode select, XP, quest log, mini-map, toasts, pause menu, score, credits, Speedrun, Free-roam, New Game+, **Recruiter mode page** | Try every screen and mode | Checklist all ✓ |
| **P4** | **Wow moments** | Pixel flashback, skill tree lighting, monitor fly-in, trophy glow, live TV profile, sunrise, PC Build, polaroids | Watch each moment | All 8 play smoothly |
| **P5** | **Interaction, sound, secrets** | Clicks, keyboard, music per act, sound effects, voice, lore notes, Konami 8-bit mode, cat, fridge | Checklist | Everything works |
| **P6** | **Live features** | Visitor counter, arcade game and leaderboard, Spotify now playing, "Currently" status, plus their security (section 13) | Try each; security tests | Tests pass; abuse is blocked |
| **P7** | **Your avatar** | Scanned 3D you with animations: gaming, headset off, chair spin, walk, wave, point, pick up, sit on the bean bag, offer the controller | Watch 3D you do the tour | Looks like you; natural movement |
| **P8** | **Phone, accessibility, SEO** | Section 14 | Test on your phone, keyboard-only, Lighthouse | Targets met |
| **P9** | **Go live** | Becomes the homepage; old particle site moves to `/classic`; deploy and test live | Open the live link | All live checks pass |

---

## 17. What I need from you

| Item | Needed by |
|---|---|
| Approve this plan | Before P1 |
| Project details: problem, approach, **real result numbers**, demo links | P2 |
| A failure story for "Game Over" | P2 |
| Your character stat values; dates for the timeline | P2 |
| Event photos, certificates (images or PDFs) | P4 |
| Lore notes, cat facts, funny lines (or I draft them and you approve) | P5 |
| Spotify developer app (I'll guide you) | P6 |
| 3D scan plus Mixamo animations (guide at the end) | P7 |
| Optional: 3 short voice clips | P5 |

**Avatar guide (for P7):**
1. **Scan:** use KIRI Engine, Polycam or RealityScan.
   - Stand in an A-pose, in soft light, wearing matte clothes, for about 2 minutes.
   - A friend does 3 loops around you plus a head loop.
   - Export as OBJ or FBX.
2. **Mixamo:** upload the scan and place the markers, then download FBX files at 30 fps (the first *with skin*, the rest without):
   - Sitting/Typing
   - Sitting Idle
   - Stand Up
   - Walking (In Place)
   - Waving
   - Pointing
   - Talking
   - Picking Up
   - Sit on Ground
   - Victory/Cheer

---

## 18. Risks and fallbacks

| Risk | Fallback |
|---|---|
| Too many features make it slow | Quality levels; heavy effects only on High; Recruiter mode always fast |
| Scan quality is poor | A photo-to-avatar tool, or I fix the hands and hair |
| Leaderboard spam | Server-checked scores, rate limits, name filter, removal from the editor |
| Spotify token expires | Shows "Offline" quietly; the token refreshes in the Worker |
| Visitors find it too long | Speedrun, the quest log to jump, and Recruiter mode |
| Content not ready | Placeholders marked "[confirm: …]"; nothing invented |

---

## 19. Decisions before Phase 1

1. Approve this whole plan, or tell me what to change.
2. Should the old particle site stay at `/classic`? (Recommended: yes.)
3. Funny lines, lore notes and cat facts: should I draft them for you to approve, or will you write them?

**Polish 2 (live, version cf987372-bdc6-40a9-935a-3cfdb05fb0e1):** ✅ boot screen · static meshes merged per room + identical materials shared (435 → 335 draw calls, ~29 → 35 fps on Intel UHD) · camera turn capped ~150°/s (worst jump 27° → <10° per frame) · live screen textures skip mipmaps · textures uploaded at boot · avatar checked at build time (no 404). Shader warm-up tried and dropped (broke materials on Intel/ANGLE). Rollback: 8356c95a-b873-418e-958c-2c6c5e82aad2.

**Home tour rebuild:** ✅ one uncut camera shot worked out in advance (`src/apt/rail.ts`: peak 2.1 m/s, 66°/s, tested for walls and doors) · video-style player with chapters, play/pause, next/back, reading-time pauses (`player.ts`) · stop scrolling mid-corridor and it walks on to the next stop · host waits at each stop and changes rooms out of sight · explanation panel with steps (`card.ts`) · project case studies with real screenshots, editable in the editor (`data/casestudy.ts`, migration 0006 fills empty fields only) · route rehearsed behind the boot screen (first-look stalls 2 s → none) · shadows redraw only when something moves (49–53 fps on Intel UHD).

**Shorter and sharper tour:** ✅ about 5 min instead of 7 (About me 44 s → 24 s) · wall pictures fill the free part of the window (`src/apt/fit.ts`, tested at nine window sizes) and are drawn as real images while the camera rests (`src/apt/sharp.ts`) · resume opens full size from a 2000 px picture · calendar marks today · 12-hour clock · the name is VISHESH GUPTA everywhere.
- [x] **New entrance (2026-12-23)**: the front door is now at the left end of the hallway. You walk in, see the whole hallway, turn left into About me, and the door closes behind you. The contact room only opens to the hallway.
