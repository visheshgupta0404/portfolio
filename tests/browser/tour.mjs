/**
 * Walks the real, built site in a real browser.
 *   npx vite build && npm run test:browser            everything
 *   npm run test:browser -- keys project-buttons      only these parts
 * Uses the installed Chrome. Another browser: set BROWSER_PATH to its program file, or BROWSER=firefox / webkit.
 */
import * as pw from 'playwright-core';
import { serve } from './server.mjs';

const engine = process.env.BROWSER ?? 'chromium', site = await serve();
const browser = await pw[engine].launch({
  ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : engine === 'chromium' ? { channel: 'chrome' } : {}),
  args: engine === 'chromium' ? ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] : [],
});
let failed = 0;
const ok = (yes, what, more = '') => { if (!yes) failed++; console.log(`${yes ? '  ok  ' : ' FAIL '} ${what}${yes || !more ? '' : `: ${typeof more === 'string' ? more : JSON.stringify(more)}`}`); };

/** Opens the site past the opening film. */
async function enter(width = 1366, height = 768, options = {}) {
  const phone = width < 700, context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, ...(engine === 'firefox' ? {} : { isMobile: phone }), ...options });
  const page = await context.newPage(), problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => problems.push(String(e).slice(0, 200)));
  await page.goto(site.url, { waitUntil: 'commit' });
  await page.locator('#a-boot-go').waitFor(); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('a-boot-go')?.click());
  await page.waitForFunction(() => window.__apt && !document.getElementById('a-boot'), null, { timeout: 45000 });
  const at = () => page.evaluate(() => { const A = window.__apt, x = A.player.x, p = A.rail.at(x); return p.kind === 'door' ? 'door' : `${A.acts[p.act].key}${p.kind === 'hold' ? '' : ' (walking)'}`; });
  /** Straight to a stop, once its room is ready. */
  const jump = async (key, step = 0) => {
    await page.waitForFunction((k) => { const A = window.__apt; A.rooms.first(A.acts.find((a) => a.key === k).room); return A.rooms.ready(A.acts.find((a) => a.key === k).room); }, key, { timeout: 30000 });
    await page.evaluate(([k, s]) => { const A = window.__apt, i = A.acts.findIndex((a) => a.key === k); A.player.pause(); A.player.jump(A.rail.stepX(i, s)); }, [key, step]);
  };
  const until = async (key, ms = 6000) => { const end = Date.now() + ms; let now = await at(); while (now !== key && Date.now() < end) { await page.waitForTimeout(80); now = await at(); } return now; };
  return { page, problems, at, jump, until, close: async () => { ok(!problems.length, 'no errors in the console', problems); await context.close(); } };
}
const parts = {};

parts.terminal = async () => {
  const t = await enter(), { page } = t, open = async () => { await page.evaluate(() => window.__apt.terminal()); await page.locator('#term-in').waitFor(); };
  const type = async (line) => { await page.locator('#term-in').fill(line); await page.keyboard.press('Enter'); };
  const projects = await page.evaluate(() => window.__apt.acts.filter((a) => a.project).map((a) => [a.project.slug, a.key]));
  for (const [slug, key] of projects) { await open(); await type(`open ${slug}`); const now = await t.until(key); ok(now === key, `terminal: open ${slug} goes to its stop`, now); await page.waitForTimeout(150); ok(await page.locator("dialog.term").count() === 0, `terminal: closes after open ${slug}`); }
  await open(); ok(await page.locator('#term-in').getAttribute('name') === 'command', 'terminal: the field has an id and a name');
  const light = () => page.evaluate(() => window.__apt.scene.environmentIntensity), before = await light();
  await type('theme'); await page.waitForTimeout(900); const bright = await light(); ok(bright > before + 0.1, 'terminal: theme turns the lights on', [before, bright]);
  await type('theme'); await page.waitForTimeout(900); ok(await light() < before + 0.05, 'terminal: theme turns them off again');
  for (const line of ['help', 'whoami', 'ls', 'cat fixonce', 'skills', 'echo hello', 'sudo x', 'nonsense', 'open nothing', 'open', 'github', 'contact']) {
    await type(line);
    ok(await page.evaluate(() => { const o = document.querySelector('.term-out'); return o.scrollHeight - o.scrollTop - o.clientHeight < 3; }), `terminal: the last line of "${line}" is in view`);
  }
  await type('clear'); ok(await page.evaluate(() => document.querySelector('.term-out').textContent === ''), 'terminal: clear');
  await type('exit'); ok(await page.locator('dialog.term').count() === 0, 'terminal: exit');
  await open(); await type('game'); ok(await page.locator('dialog.game').count() === 1, 'terminal: game opens the game');
  await t.close();
};

parts.keys = async () => {
  const t = await enter(), { page } = t, last = await page.evaluate(() => window.__apt.acts.at(-1).key);
  await page.keyboard.press('End'); let now = await t.until(last); ok(now === last, 'End goes to the contact room', now);
  await page.waitForTimeout(900); ok(await t.at() === last, 'and stays there');
  await page.keyboard.press('Home'); now = await t.until('door'); ok(now === 'door', 'Home goes to the front door', now);
  await page.waitForTimeout(900); ok(await t.at() === 'door', 'and stays there');
  await page.keyboard.press('ArrowRight'); ok(await t.until('prologue') === 'prologue', 'the right arrow walks in');
  await page.waitForTimeout(600);
  const hidden = await page.evaluate(() => ['#g-intro', '#a-map'].map((s) => document.querySelector(s).inert)); ok(hidden[0] && hidden[1], 'at a stop the front-door buttons and the hidden map cannot be focused', hidden);
  const seen = new Set(); for (let i = 0; i < 24; i++) { await page.keyboard.press('Tab'); seen.add(await page.evaluate(() => { const e = document.activeElement; return e.closest('#g-intro,#a-map') ? 'HIDDEN' : e.id || e.className || e.tagName; })); }
  ok(!seen.has('HIDDEN'), 'Tab never lands on something invisible', [...seen]);
  await t.jump('skills'); await page.waitForTimeout(400); await page.keyboard.press('PageDown'); await page.waitForTimeout(1800); ok(!(await t.at()).includes('walking'), 'PageDown never strands you in a corridor', await t.at());
  await t.close();
};

parts['project-buttons'] = async () => {
  for (const [w, h] of [[1280, 551], [1366, 768], [1920, 1080]]) {
    const t = await enter(w, h), keys = await t.page.evaluate(() => window.__apt.acts.filter((a) => a.project).map((a) => a.key)), spots = [];
    for (const k of keys) { await t.jump(k); await t.page.waitForTimeout(750); spots.push(await t.page.evaluate(() => [...document.querySelectorAll('.c-switch button')].map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)}`; }).join(' '))); }
    ok(new Set(spots).size === 1 && spots[0].length > 0, `project buttons stay in place at ${w}×${h}`, spots); await t.close();
  }
};

parts.secrets = async () => {
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const t = await enter(w, h);
    /** Where a thing can be clicked: on the whole screen, or close to a place where it was. */
    const find = (key, near) => t.page.evaluate(([key, near]) => {
      const [x0, y0, x1, y1] = near ? [near[0] - 70, near[1] - 70, near[0] + 70, near[1] + 70] : [6, 50, innerWidth, innerHeight], hits = [];
      for (let y = Math.max(50, y0); y < Math.min(innerHeight, y1); y += 12) for (let x = Math.max(6, x0); x < Math.min(innerWidth, x1); x += 12) if (!document.elementFromPoint(x, y)?.closest('button,a,.g-card') && window.__apt.at(x, y) === key) hits.push([x, y]);
      return { n: hits.length, spot: hits[hits.length >> 1] };
    }, [key, near]);
    for (const [stop, key, name] of [['prologue', 'fridge', 'Fridge Raider'], ['skills', 'cat', 'Cat Whisperer']]) {
      await t.jump(stop); await t.page.waitForTimeout(1100); const f = await find(key); ok(f.n >= 2, `${key} can be clicked at ${w}×${h}`, f);
      if (f.spot) { for (let i = 0, s = f.spot; i < 5; i++) { s = (await find(key, s)).spot ?? (await find(key)).spot ?? s; await t.page.mouse.click(...s); await t.page.waitForTimeout(250); }   ok(await t.page.evaluate((n) => window.__apt.secrets.has(n), name), `five clicks on the ${key}: secret found`); }
    }
    await t.close();
  }
};

parts.font = async () => {
  const t = await enter(); ok(await t.page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Inter') && f.status === 'loaded')), 'the Inter font is loaded from this site');
  const labels = await t.page.evaluate(() => window.__apt.labels.filter((l) => /boss|campaign|co-op|insert coin|glitched|player 2|level \d/i.test(l))); ok(!labels.length, 'plain names on the bookshelf', labels);
  await t.close();
};

/** Every window over the page: focus goes in, stays in, Escape closes it and focus goes back to where it was. */
parts.dialogs = async () => {
  const t = await enter(), { page } = t, inside = () => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1), e = document.activeElement; return !!d && (d.contains(e) || e === document.body); });
  const check = async (name, opener, selector) => {
    await page.locator(selector).waitFor({ timeout: 5000 }); await page.waitForTimeout(150);
    ok(await page.evaluate((s) => document.querySelector(s).contains(document.activeElement), selector), `${name}: focus moves into it`);
    ok(await page.evaluate((s) => { const d = document.querySelector(s); return !!(d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby'))?.textContent); }, selector), `${name}: it has a name`);
    let kept = true; for (const k of ['Tab', 'Shift+Tab']) for (let i = 0; i < 14; i++) { await page.keyboard.press(k); kept &&= await inside(); } ok(kept, `${name}: Tab stays inside`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(120); ok(await page.locator(selector).count() === 0, `${name}: Escape closes it`);
    if (opener) ok(await page.evaluate((o) => !!document.activeElement?.closest(o), opener), `${name}: focus goes back`, await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 90)));
  };
  const press = async (selector) => { await page.locator(selector).first().waitFor(); await page.locator(selector).first().focus(); await page.keyboard.press('Enter'); };
  await press('#a-menu'); await check('menu', '#a-menu', 'dialog.a-panel');
  await press('#a-menu'); await page.locator('dialog.a-panel button', { hasText: 'All stops' }).focus(); await page.keyboard.press('Enter'); await check('all stops', '#a-menu', 'dialog.a-panel');
  await t.jump('project:0'); await page.waitForTimeout(700); await press('.g-card .c-foot button'); await check('case study', '.g-card', 'dialog.a-case');
  await press('.g-card .c-foot button'); await page.locator('dialog.a-case .c-zoom').first().focus(); await page.keyboard.press('Enter'); await check('picture over the case study', 'dialog.a-case', 'dialog.a-pic'); await page.keyboard.press('Escape');
  await t.jump('player2'); await page.waitForTimeout(700); if (await page.locator('.g-card button.c-btn.primary').count()) { await press('.g-card button.c-btn.primary'); await check('resume picture', '.g-card', 'dialog.a-pic'); }   // the seed content has no resume file
  await page.locator('#a-menu').focus(); await page.evaluate(() => window.__apt.terminal()); await check('terminal', '#a-menu', 'dialog.term');
  await page.evaluate(() => window.__apt.terminal()); await page.locator('#term-in').fill('game'); await page.keyboard.press('Enter'); await check('quiz', null, 'dialog.game');
  await t.close();
};

/** With a finger: everything that can be tapped has at least 44 × 44 px that belong to it. */
parts.taps = async () => {
  for (const [w, h] of [[390, 844], [360, 800], [844, 390], [768, 1024]]) {
    const t = await enter(w, h, { hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }) }), small = new Set();
    const measure = async (where) => { for (const s of await t.page.evaluate(() => {
      const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document, out = [];
      for (const e of top.querySelectorAll('button,a[href],input,[role=button]')) {
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, mine = (px, py) => { const q = document.elementFromPoint(px, py); return !!q && (q === e || e.contains(q) || q.contains(e) && !!q.closest('label')); };
        const box = e.closest('dialog,.c-pane')?.getBoundingClientRect();
        if (!r.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight || !mine(x, y) || (box && (r.top < box.top + 2 || r.bottom > box.bottom - 2))) continue;   // not on the screen, something lies over it, or half scrolled away
        if (e.matches('.c-p a, .c-ul a')) continue;   // a link inside a sentence
        const far = (dx, dy) => { let n = 0; while (n < 30 && mine(x + dx * (n + 1), y + dy * (n + 1))) n++; return n; }, edge = (v, max) => Math.max(0, Math.min(22, v, max - v));
        const wide = far(-1, 0) + far(1, 0) + 1, high = far(0, -1) + far(0, 1) + 1;
        if (wide < edge(x, innerWidth) + 21 || high < edge(y, innerHeight) + 21) out.push(`${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 26)} ${wide}×${high}`);
      }
      return out;
    })) small.add(`${where}: ${s}`); };
    await t.page.waitForTimeout(300); await measure('front door');
    for (const k of ['prologue', 'project:0', 'live', 'player2']) { await t.jump(k); await t.page.waitForTimeout(700); await measure(k); }
    await t.page.evaluate(() => document.getElementById('a-menu').click()); await t.page.waitForTimeout(200); await measure('menu'); await t.page.keyboard.press('Escape');
    await t.page.evaluate(() => window.__apt.terminal()); await t.page.waitForTimeout(200); await measure('terminal'); await t.page.locator('#term-in').fill('game'); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(200); await measure('quiz');
    await t.page.locator('dialog.game .btn').click(); await t.page.waitForTimeout(200); await measure('quiz round');
    ok(!small.size, `everything can be hit with a finger at ${w}×${h}`, [...small]); await t.close();
  }
};

/** The graphics card drops out: the page comes back to the same step by itself; when it happens again at once, it says so and offers the one-page version. */
parts.lost = async () => {
  const t = await enter(), { page } = t; await t.jump('skills', 1); await page.waitForTimeout(600);
  await page.evaluate(() => { window.before = true; window.__apt.renderer.forceContextLoss(); });
  await page.waitForFunction(() => !window.before && window.__apt && !document.getElementById('a-boot'), null, { timeout: 45000 });
  const now = await t.until('skills', 25000); ok(now === 'skills', 'after a lost picture you are back in the same room', now); await page.waitForTimeout(600);
  ok(await page.evaluate(() => window.__apt.rail.stepAt(window.__apt.player.x)) === 1, 'and at the same step');
  await page.evaluate(() => window.__apt.renderer.forceContextLoss()); await page.locator('.a-fail').waitFor({ timeout: 6000 });
  ok(await page.locator('.a-fail a[href="/resume"]').isVisible(), 'the second time: a message with the way to the one-page version');
  await t.close();
};

const ask = process.argv.slice(2), run = ask.length ? ask : Object.keys(parts);
for (const name of run) { if (!parts[name]) { ok(false, `no part called ${name}`); continue; } console.log(`\n${name}`); try { await parts[name](); } catch (e) { ok(false, `${name} stopped`, String(e).slice(0, 300)); } }
console.log(failed ? `\n${failed} failed` : '\nall good'); await browser.close(); site.close(); process.exit(failed ? 1 : 0);
