/**
 * Makes public/share.jpg, the picture people see when the link is shared (1200 × 630).
 *   npx vite build && npm run share
 * It is a photo of the real apartment with the name and role from public/content.json on it: run it again when those change.
 */
import { chromium } from 'playwright-core';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { serve } from '../../tests/browser/server.mjs';

const W = 1200, H = 630, out = process.argv[2] ?? 'public/share.jpg';
const { profile } = JSON.parse(readFileSync(new URL('../../public/content.json', import.meta.url), 'utf8'));
/** Where the camera stands and what it looks at, in metres; `x`: how far the picture moves to the right to leave room for the words. */
const SHOT = { cam: [-7.0, 1.5, -1.75], look: [-7.0, 1.6, -7.1], fov: 45, x: 0.215, host: [-5.98, -5.0] };

const site = await serve();
const browser = await chromium.launch({ ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' }), args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, bypassCSP: true, reducedMotion: 'reduce' })).newPage();
await page.clock.setFixedTime(new Date(2026, 0, 15, 20, 30));   // the windows show the time of day: always the evening here
await page.goto(site.url); await page.waitForFunction(() => window.__apt && !document.getElementById('a-boot'), null, { timeout: 90000 });
await page.waitForFunction(() => { window.__apt.rooms.work(150, true); return !window.__apt.rooms.left; }, null, { timeout: 90000 });   // everything now, not in free moments
await page.evaluate((S) => {
  const A = window.__apt, yaw = Math.atan2(S.look[0] - S.cam[0], S.look[2] - S.cam[2]), pitch = Math.atan2(S.look[1] - S.cam[1], Math.hypot(S.look[0] - S.cam[0], S.look[2] - S.cam[2]));
  A.acts[0].at = S.host;
  A.rail.sample = (_x, o) => Object.assign(o, { x: S.cam[0], y: S.cam[1], z: S.cam[2], yaw, pitch, stage: 1 });
  A.camera.fov = S.fov; const set = A.camera.setViewOffset.bind(A.camera); A.camera.setViewOffset = (w, h) => set(w, h, -S.x * w, 0, w, h);
}, SHOT);
await page.waitForTimeout(800); await page.evaluate(() => { const A = window.__apt; A.player.jump(A.rail.stepX(0, 0)); });   // now that the camera stands still he waves with the hand that is in the picture
await page.addStyleTag({ content: `
  body > *:not(canvas):not(.share), .a-near { display: none !important; }
  .share { position: fixed; inset: 0; z-index: 99; display: flex; flex-direction: column; justify-content: center; padding: 0 0 0 64px; color: #f4f6fb; font-family: Inter, sans-serif; background: linear-gradient(90deg, #06050e 45.5%, rgba(6,5,14,.74) 49%, rgba(6,5,14,.24) 55%, rgba(6,5,14,0) 62%); }
  .share i { font: italic 800 34px Inter, sans-serif; letter-spacing: .08em; color: #ff4fd8; text-shadow: 0 0 22px rgba(255,79,216,.55); }
  .share b { margin: 14px 0 20px; font-size: 104px; line-height: .96; letter-spacing: -.035em; font-weight: 750; }
  .share span { font-size: 30px; font-weight: 600; color: #cdb8ff; } .share em { margin-top: 30px; align-self: flex-start; padding: 15px 26px; border-radius: 16px; background: #8b5cf6; color: #0b0716; font: 700 27px Inter, sans-serif; }` });
await page.evaluate((p) => {
  const d = document.createElement('div'); d.className = 'share';
  const put = (tag, text) => { const e = document.createElement(tag); e.textContent = text; d.append(e); return e; };
  put('i', 'PORTFOLIO'); const b = put('b', ''); p.name.split(' ').forEach((w, i) => { if (i) b.append(document.createElement('br')); b.append(w); });
  put('span', p.headline.split(' · ').slice(0, 2).join(' · ')); put('em', '▶ Walk through my 3D apartment'); document.body.append(d);
}, profile);
await page.waitForTimeout(2500);
for (const quality of [88, 82, 76, 70]) { writeFileSync(out, await page.screenshot({ type: 'jpeg', quality, scale: 'css' })); if (statSync(out).size < 290_000) break; }
console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`); await browser.close(); site.close();
