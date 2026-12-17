# Vishesh Gupta · Particle Story Portfolio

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
Strict CSP and security headers (`vercel.json`), link and colour sanitising, text always rendered as text (never HTML),
no secrets in the client, Dependabot, and `npm audit` in CI. See [SECURITY.md](SECURITY.md).

## Run locally
```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm test         # shape generator + content safety tests
npm run build
```
