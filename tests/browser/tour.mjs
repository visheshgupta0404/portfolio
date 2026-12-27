/**
 * Walks the real, built site in a real browser.
 *   npx vite build && npm run test:browser            everything
 *   npm run test:browser -- keys project-buttons      only these parts
 * Uses the installed Chrome. Another browser: set BROWSER_PATH to its program file, or BROWSER=firefox / webkit.
 */
import { readFileSync } from 'node:fs';
import * as pw from 'playwright-core';
import { serve } from './server.mjs';

const engine = process.env.BROWSER ?? 'chromium', site = await serve();
const browser = await pw[engine].launch({
  ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : engine === 'chromium' ? { channel: 'chrome' } : {}),
  args: engine === 'chromium' ? ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] : [],
});
/** On a very busy computer: SLOW=4 waits four times as long before it calls something broken. */
const SLOW = Number(process.env.SLOW) || 1;
let failed = 0;
const ok = (yes, what, more = '') => { if (!yes) failed++; console.log(`${yes ? '  ok  ' : ' FAIL '} ${what}${yes || !more ? '' : `: ${typeof more === 'string' ? more : JSON.stringify(more)}`}`); };

/** Opens the site past the opening film. */
async function enter(width = 1366, height = 768, options = {}) {
  const phone = width < 700, context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, ...(engine === 'firefox' ? {} : { isMobile: phone }), ...options });
  const page = await context.newPage(), problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => problems.push(String(e).slice(0, 200)));
  await page.goto(site.url, { waitUntil: 'commit' });
  await page.locator('#a-boot-go').waitFor({ state: 'attached' }); await page.waitForTimeout(300);   // people who ask for less movement get no film, and nothing to skip
  await page.evaluate(() => document.getElementById('a-boot-go')?.click());
  await page.waitForFunction(() => window.__apt && !document.getElementById('a-boot'), null, { timeout: 45000 * SLOW });
  const at = () => page.evaluate(() => { const A = window.__apt, x = A.player.x, p = A.rail.at(x); return p.kind === 'door' ? 'door' : `${A.acts[p.act].key}${p.kind === 'hold' ? '' : ' (walking)'}`; });
  /** Straight to a stop, once its room is ready. */
  const jump = async (key, step = 0) => {
    await page.waitForFunction((k) => { const A = window.__apt; A.rooms.first(A.acts.find((a) => a.key === k).room); return A.rooms.ready(A.acts.find((a) => a.key === k).room); }, key, { timeout: 30000 * SLOW });
    await page.evaluate(([k, s]) => { const A = window.__apt, i = A.acts.findIndex((a) => a.key === k); A.player.pause(); A.player.jump(A.rail.stepX(i, s)); }, [key, step]);
  };
  const until = async (key, ms = 6000) => { const end = Date.now() + ms * SLOW; let now = await at(); while (now !== key && Date.now() < end) { await page.waitForTimeout(80); now = await at(); } return now; };
  return { page, context, problems, at, jump, until, close: async () => { ok(!problems.length, 'no errors in the console', problems); await context.close(); } };
}
/** Where a thing in the room can be clicked: in the middle of all the places that hit it. */
const find = (page, key) => page.evaluate((key) => {
  const hits = []; for (let y = 50; y < innerHeight; y += 9) for (let x = 6; x < innerWidth; x += 9) if (!document.elementFromPoint(x, y)?.closest('button,a,dialog,.g-card,.a-map') && window.__apt.at(x, y) === key) hits.push([x, y]);
  if (!hits.length) return null; const mid = [0, 1].map((i) => hits.reduce((n, q) => n + q[i], 0) / hits.length), far = (q) => Math.hypot(q[0] - mid[0], q[1] - mid[1]);
  return hits.sort((a, b) => far(a) - far(b))[0];
}, key);
const words = (page) => page.evaluate(() => [...document.querySelectorAll('dialog[open]')].at(-1)?.textContent ?? '');
const parts = {};

/** He answers the door and leads the way; five rings are the owner's. */
parts.bell = async () => {
  for (const [w, h, options] of [[1366, 768], [390, 844], [1366, 768, { reducedMotion: 'reduce' }]]) {
    const t = await enter(w, h, options), { page } = t, how = `${w}×${h}${options ? ', calm' : ''}`, seen = [], end = Date.now() + 16000 * SLOW;
    await page.locator('#a-bell').click();
    while (Date.now() < end && await t.at() !== 'prologue') { const now = await page.evaluate(() => { const b = document.getElementById('g-bubble'); return [window.__apt.greeting.open ? 'open' : 'shut', b.classList.contains('on') ? b.textContent : ''].join(' '); }); if (seen.at(-1) !== now) seen.push(now); await page.waitForTimeout(60); }
    ok(seen.some((s) => s.startsWith('shut Coming!')) && seen.some((s) => s.startsWith('open Hey!')), `the bell: he answers, opens the door, says hello (${how})`, seen);
    ok(await t.at() === 'prologue', `the bell: and leads you to the About me room (${how})`, await t.at()); await t.close();
  }
  const t = await enter(), { page } = t; const spot = await find(page, 'doorbell'); ok(!!spot, 'the bell on the wall can be clicked');
  for (let i = 0; i < 5; i++) { await page.mouse.click(...spot); await page.waitForTimeout(350); }
  await page.locator('.ed-login').waitFor({ timeout: 6000 * SLOW }); ok(/password/i.test(await page.locator('.ed-login').textContent()), 'five rings open the owner’s sign-in, and it asks for the password');
  await page.waitForTimeout(4500); ok(await t.at() === 'door', 'and the tour does not start behind it', await t.at()); await page.keyboard.press('Escape');
  for (const [how, go] of [['Ctrl+Shift+E', () => page.keyboard.press('Control+Shift+E')], ['five taps on VG', async () => { for (let i = 0; i < 5; i++) await page.locator('.brand').click(); }]]) { await go(); await page.locator('.ed-login').waitFor({ timeout: 6000 * SLOW }); ok(true, `${how} opens it too`); await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  await t.close();
};

/** Every stop and step at five window sizes; all case studies; a full game. */
parts.visit = async () => {
  for (const [w, h, options] of [[1366, 768], [1280, 551], [390, 844], [844, 390, { hasTouch: true }], [768, 1024, { hasTouch: true }]]) {
    const t = await enter(w, h, options), { page } = t, stops = await page.evaluate(() => window.__apt.acts.map((a) => [a.key, a.steps.length])), bad = []; let n = 0;
    for (const [key, steps] of stops) for (let s = 0; s < steps; s++) {
      await t.jump(key, s); await page.waitForTimeout(s ? 420 : 700); n++;
      const wrong = await page.evaluate((s) => {
        const card = document.getElementById('g-card'), r = card.getBoundingClientRect(), pane = card.querySelectorAll('.c-pane')[s], out = [];
        if (!card.classList.contains('on') || card.inert) out.push('no panel'); if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 40 || r.bottom > innerHeight + 0.5) out.push('panel leaves the window');
        if (!pane?.classList.contains('on') || pane.textContent.trim().length < 12) out.push('no text'); else if (pane.scrollWidth > pane.clientWidth + 1) out.push('text wider than the panel'); else if (pane.clientHeight < 60 && pane.scrollHeight > pane.clientHeight + 2) out.push(`only ${pane.clientHeight} px for the text`);
        for (const b of card.querySelectorAll('button,a')) { const q = b.getBoundingClientRect(); if (q.width && getComputedStyle(b).visibility === 'visible' && !b.closest('.c-pane') && (q.left < r.left - 1 || q.right > r.right + 1 || q.bottom > r.bottom + 1)) out.push(`cut off: ${b.textContent.slice(0, 20)}`); }
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways'); return out;
      }, s); if (wrong.length) bad.push(`${key} ${s + 1}: ${wrong.join(', ')}`);
    }
    ok(!bad.length, `all ${n} steps of ${stops.length} stops at ${w}×${h}`, bad);
    if (w === 1366 || w === 390) {
      const cases = await page.evaluate(() => window.__apt.acts.filter((a) => a.project).map((a) => [a.key, a.title])); let good = 0;
      for (const [key, title] of cases) {
        await t.jump(key); await page.waitForTimeout(500); await page.locator('.g-card .c-foot button', { hasText: 'Full case study' }).click(); const d = page.locator('dialog.a-case'); await d.waitFor({ timeout: 4000 * SLOW });
        const q = await d.evaluate(async (e) => ({ title: e.querySelector('h2').textContent, parts: e.querySelectorAll('section h3').length, wide: e.scrollWidth <= e.clientWidth + 1, pics: (await Promise.all([...e.querySelectorAll('img')].map((i) => { i.loading = 'eager'; return i.decode().then(() => true, () => false); }))).every(Boolean) }));
        if (q.title === title && q.parts >= 2 && q.wide && q.pics) good++; else ok(false, `case study of ${title}`, q); await page.keyboard.press('Escape'); await d.waitFor({ state: 'detached' });
      }
      ok(good === cases.length && good >= 5, `all ${good} case studies open, with their pictures (${w}×${h})`);
      await page.evaluate(() => window.__apt.terminal()); await page.locator('#term-in').fill('game'); await page.keyboard.press('Enter'); await page.locator('dialog.game .btn', { hasText: 'Start' }).click(); let rounds = 0;
      for (; rounds < 12 && !/Game over/.test(await words(page)); rounds++) { await page.locator('.game-chip').nth(rounds % 4).click(); await page.locator('dialog.game .btn', { hasText: 'Check' }).click(); await page.locator('.game-result .btn').click(); }
      ok(/\d+ points/.test(await words(page)) && rounds === 5, `a full game of ${rounds} rounds ends with a score (${w}×${h})`); await page.locator('dialog.game .btn', { hasText: 'Play again' }).click(); ok(/Round 1/.test(await words(page)), 'and starts again');
    }
    await t.close();
  }
};
/** The start screen on the monitor is real. */
parts.modes = async () => {
  const t = await enter(), { page } = t; await t.jump('prologue'); await page.waitForTimeout(1200);
  const button = (text) => page.locator('dialog[open] .a-panel-list button', { hasText: text }), spot = await find(page, 'desk'); ok(!!spot, 'the monitor can be clicked');
  await page.evaluate(([x, y]) => { for (let py = y; py > 60; py -= 4) if (window.__apt.at(x, py) !== 'desk') { window.top0 = py + 8; break; } }, spot);
  await page.mouse.click(spot[0], await page.evaluate(() => window.top0)); await page.waitForTimeout(250); ok(/Story mode.*Speedrun.*Recruiter mode.*terminal/s.test(await words(page)), 'the monitor offers three modes and the terminal', await words(page));
  await button('Speedrun').click(); await page.waitForTimeout(700); ok(await page.evaluate(() => window.__apt.player.playing), 'Speedrun plays the tour'); await page.keyboard.press('Space');
  await t.jump('prologue'); await page.waitForTimeout(700); const code = await find(page, 'code'); ok(!!code, 'the screen with code can be clicked'); if (code) { await page.mouse.click(...code); await page.locator('dialog.term').waitFor({ timeout: 4000 * SLOW }); ok(true, 'and is the terminal'); await page.keyboard.press('Escape'); }
  await page.waitForTimeout(200); await page.keyboard.press('t'); ok(await page.locator('dialog.term').count() === 1, 'T opens the terminal'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const recruit = async () => { await page.locator('#a-menu').click(); await button('Recruiter mode').click(); };
  await recruit(); await page.waitForTimeout(1200); await page.mouse.wheel(0, 40); await page.waitForTimeout(200); ok(await page.evaluate(() => !window.__apt.route.on && document.querySelector('.a-route').hidden), 'scrolling ends recruiter mode');
  await t.jump('prologue'); await recruit(); const from = Date.now(), seen = [];
  while (await page.evaluate(() => window.__apt.route.on) && Date.now() - from < 65000) { const now = await page.evaluate(() => { const A = window.__apt, p = A.rail.at(A.player.x); return `${document.querySelector('.r-legs [aria-current]')?.textContent}: ${p.kind === 'hold' ? A.acts[p.act].key + (A.near.k === 1 ? ' close' : '') : ''}`; }); if (!now.endsWith(': ') && seen.at(-1) !== now) seen.push(now); await page.waitForTimeout(100); }
  const s = (Date.now() - from) / 1000; ok(s > 40 && s < 60, 'recruiter mode takes about 45 seconds', s);
  for (const want of ['Who I am: prologue', 'Best project: project:0', 'Proof: project:0', 'Resume: player2 close', 'Contact: player2']) ok(seen.includes(want), `recruiter mode shows "${want}"`, seen);
  await t.close();
};

/** A tool leads to the projects that use it: from the wall and from the panel. */
parts.tiles = async () => {
  const t = await enter(), { page } = t; await t.jump('skills'); await page.waitForTimeout(1500);
  const spot = await find(page, 'skill:1'); ok(!!spot, 'a tile can be clicked'); await page.mouse.click(...spot); await page.waitForTimeout(600);
  const n = await page.locator('dialog[open] .a-panel-list button').count(); ok(n > 0 && /I used it in/.test(await words(page)), 'it lists the projects that use it', await words(page));
  await page.locator('dialog[open] .a-panel-list button').last().click(); const there = await t.until('project:4', 12000); ok(there.startsWith('project:') || there === 'experience', 'and one of them takes you there', there);
  await t.jump('skills'); await page.waitForTimeout(700); const names = await page.locator('.g-card .c-to').allTextContents(); ok(names.length >= 5, 'the panel names every project', names);
  await page.locator('.g-card .c-to').first().focus(); await page.keyboard.press('Enter'); const first = await t.until('experience', 12000); ok(first === 'experience' || first.startsWith('project:'), 'by keyboard: a name in the panel leads there', first);
  await t.close();
};

/** One switch per room, and each works. */
parts.switches = async () => {
  const t = await enter(), { page } = t, lit = (r) => page.evaluate((r) => window.__apt.litRooms.has(r), r);
  for (const [stop, r] of [['prologue', 'gaming'], ['skills', 'study'], ['project:0', 'lab'], ['live', 'server'], ['coop', 'trophy'], ['player2', 'living']]) {
    await t.jump(stop); await page.waitForTimeout(900); const spot = await find(page, `switch:${r}`); ok(!!spot, `${r}: the switch is in reach`); if (!spot) continue;
    await page.mouse.click(...spot); await page.waitForTimeout(150); const on = await lit(r); await page.waitForTimeout(500); await page.keyboard.press('l'); await page.waitForTimeout(100); ok(on && !await lit(r), `${r}: the switch turns the lights on, the L key turns them off`, [on, await lit(r)]);
  }
  ok(await page.evaluate(() => window.__apt.keys.includes('switch:hall')), 'the hallway has one too'); await t.close();
};

/** What can be clicked is pointed out once per room, with words for people who use a finger. */
parts.hints = async () => {
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const t = await enter(w, h), { page } = t;
    for (const stop of ['prologue', 'skills', 'project:0', 'coop', 'live', 'player2']) {
      await page.evaluate(() => window.__apt.spots.hide());   // the last room's may still be up
      await t.jump(stop); await page.waitForTimeout(150); const on = await page.waitForFunction(() => window.__apt.spots.on, null, { timeout: 6000 * SLOW }).then(() => true, () => false); await page.waitForTimeout(500);
      const seen = await page.evaluate(() => [...document.querySelectorAll('.a-spot:not([hidden])')].map((e) => { const s = e.querySelector('span'), r = s.getBoundingClientRect(); return { self: !s.textContent, word: getComputedStyle(s).display !== 'none', fits: r.left >= 0 && r.right <= innerWidth }; }));
      ok(on && seen.length > 0 && seen.every((s) => (s.self ? !s.word : s.word === w < 700) && (!s.word || s.fits)) && seen.some((s) => !s.self), `${stop} points out what can be clicked at ${w}×${h}`, seen);
    }
    await page.waitForFunction(() => !window.__apt.spots.on, null, { timeout: 8000 * SLOW }); await t.jump('skills'); await page.waitForTimeout(2000); ok(!await page.evaluate(() => window.__apt.spots.on), 'and not a second time'); await t.close();
  }
};

/** He points at the very thing he talks about, and does something when you click him. */
parts.avatar = async () => {
  /** What he shows now, and how far (in metres) the line of his finger misses the middle of it. */
  const aim = (page) => page.evaluate(() => {
    const A = window.__apt, q = A.pointsAt; if (!q) return null; const b = {}; A.guide.root.traverse((o) => { if (o.isBone) b[o.name] = o; }); const V = q.at.constructor, at = (n) => b[n].getWorldPosition(new V());
    return { key: q.key, miss: Math.min(...['l', 'r'].map((k) => { const a = at(`${k}Idx`), d = at(`${k}Idx3`).sub(a).normalize(), way = q.at.clone().sub(a), along = way.dot(d); return along < 0 ? 9 : way.addScaledVector(d, -along).length(); })) };
  });
  const hands = (page) => page.evaluate(() => { const A = window.__apt, out = []; A.guide.root.traverse((o) => { if (o.isBone && /^[lr]Hand$/.test(o.name)) out.push(o.getWorldPosition(new A.camera.position.constructor()).toArray()); }); return out; });
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const t = await enter(w, h), { page } = t, how = `${w}×${h}`;
    await t.jump('coop', 1); const shown = [], end = Date.now() + 16000 * SLOW;
    while (Date.now() < end && !(shown.length === 5 && shown[4].miss < 0.06)) { const now = await aim(page); if (now && now.key.startsWith('row:')) { if (shown.at(-1)?.key !== now.key) { if (shown.length === 5) break; shown.push(now); } else if (now.miss < shown.at(-1).miss) shown[shown.length - 1] = now; } await page.waitForTimeout(90); }
    ok(shown.map((s) => s.key).join() === 'row:0,row:1,row:2,row:3,row:4', `he goes through the teams one by one (${how})`, shown.map((s) => s.key)); if (w > 700) ok(shown.every((s) => s.miss < 0.12), 'and his finger points at each of them', shown);
    await t.jump('prologue'); await page.waitForTimeout(6500); const said = [];
    for (let i = 0; i < 3; i++) {
      const spot = await find(page, 'guide'); if (!spot) { ok(false, `he can be clicked (${how})`); break; } const before = await hands(page); await (w < 700 ? page.touchscreen.tap(...spot) : page.mouse.click(...spot)); await page.waitForTimeout(1000);
      const after = await hands(page), far = Math.max(...before.map((p, k) => Math.hypot(...p.map((v, j) => v - after[k][j])))); said.push(await page.evaluate(() => document.getElementById('g-bubble').textContent)); ok(far > 0.12, `a click makes him do something: “${said.at(-1)}” (${how})`, far); await page.waitForTimeout(2300);
    }
    ok(new Set(said).size === said.length, 'and something else each time', said);
    if (w > 700) { await t.jump('project:0'); await page.waitForTimeout(2500); ok((await hands(page)).every((p) => p[1] < 1.3), 'outside the picture he keeps his arms down', await hands(page)); }
    await t.close();
  }
};

/** He shows the links without covering them: no finger, hand or forearm over a name or an address. */
parts.links = async () => {
  for (const [w, h] of [[1366, 768], [1920, 1000], [1024, 768], [390, 844]]) {
    const t = await enter(w, h), { page } = t, how = `${w}×${h}`; await t.jump('player2'); await page.waitForTimeout(900);
    const { over, seen, texts, head } = await page.evaluate(async (ms) => {
      const A = window.__apt, V = A.camera.position.constructor, over = new Set(), seen = new Set(), bones = []; let texts = 0, head = null;
      A.guide.root.traverse((o) => { if (o.isBone && /^[lr](El|Hand|Idx|Mid|Rng|Pky|Thumb)/.test(o.name)) bones.push(o); });
      const spot = (o) => { const v = o.getWorldPosition(new V()).project(A.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; };
      for (const end = performance.now() + ms; performance.now() < end; await new Promise((r) => setTimeout(r, 60))) {
        if (A.pointsAt) seen.add(A.pointsAt.key); const rects = [...document.querySelectorAll('.a-links text')].map((e) => ({ is: e.textContent, r: e.getBoundingClientRect() })).filter((q) => q.r.width > 0); texts = Math.max(texts, rects.length);
        for (const o of bones) { const [x, y] = spot(o); for (const { is, r } of rects) if (x > r.left && x < r.right && y > r.top && y < r.bottom) over.add(`${o.name} over ${is}`); }
        A.guide.root.traverse((o) => { if (o.isBone && /head/i.test(o.name) && !head) head = o; });
      }
      return { over: [...over], seen: [...seen], texts, head: head && spot(head)[0] / innerWidth };
    }, 17500);
    ok(texts >= 7 && seen.filter((k) => k.startsWith('link:')).length >= 3, `he goes through the links (${how})`, { seen, texts }); ok(over.length === 0, `his hand never covers a link (${how})`, over.slice(0, 6));
    if (w > 1000) ok(head > 0 && head < 0.985, `and he is in the picture (${how})`, head); await t.close();
  }
};

/** His voice is off until there are recordings. Tested with a humming tone, not with a voice. */
parts.voice = async () => {
  const RATE = 16000, n = RATE * 4, wav = Buffer.alloc(44 + n * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { let v = 0; for (let k = 1; k < 9; k++) v += Math.sin(2 * Math.PI * 130 * k * i / RATE) / (1 + Math.abs(k - 6)); wav.writeInt16LE(Math.round(v * 5200 * Math.max(0, Math.sin(2 * Math.PI * 2.5 * i / RATE))), 44 + i * 2); }
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    const t = await enter(w, h), { page } = t, asked = [], how = `${w}×${h}`; page.on('request', (r) => { if (r.url().includes('/voice/')) asked.push(r.url()); });
    await page.route('**/voice/test.wav', (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: wav }));
    await t.jump('prologue'); await page.waitForTimeout(600); await page.locator('.g-card .c-title, .g-card h2').first().click({ force: true }).catch(() => page.mouse.click(w / 2, 90)); await page.waitForTimeout(1200);
    ok(!asked.length && await page.evaluate(() => Object.keys(window.__apt.voice.clips).length === 0), `without recordings nothing is loaded (${how})`, asked); ok(await page.evaluate(() => window.__apt.audio.on), 'the sound is on');
    await page.evaluate(() => { window.__apt.voice.clips.study = { file: 'test.wav', lines: [[0, 'The first words of a test.'], [1.5, 'And a few more, so the line is as long as a real one can get.']] }; });
    await t.jump('skills'); await page.waitForFunction(() => window.__apt.voice.speaking, null, { timeout: 8000 * SLOW }); const seen = []; let jaw = 0, free = true;
    while (await page.evaluate(() => window.__apt.voice.speaking)) {
      const now = await page.evaluate(() => { const e = document.querySelector('.a-cap'), r = e?.getBoundingClientRect(), c = document.getElementById('g-card').getBoundingClientRect(); let jaw = 0; window.__apt.guide.root.traverse((o) => { if (o.morphTargetDictionary?.jaw !== undefined) jaw = Math.max(jaw, o.morphTargetInfluences[o.morphTargetDictionary.jaw]); }); return { text: e && !e.hidden ? e.textContent : '', jaw, free: !r || (r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && (r.left >= c.right || r.bottom <= c.top)) }; });
      if (now.text && seen.at(-1) !== now.text) seen.push(now.text); jaw = Math.max(jaw, now.jaw); if (now.text) free &&= now.free; await page.waitForTimeout(60);
    }
    ok(seen.length === 2 && seen[0].startsWith('The first') && seen[1].startsWith('And a few'), `the captions follow the recording (${how})`, seen); ok(free, 'and stand beside the panel, inside the window'); ok(jaw > 0.2, 'his mouth moves with the sound', jaw); ok(asked.length === 1, 'the file is loaded once', asked);
    await page.evaluate(() => { window.__apt.voice.clips.trophy = { file: 'test.wav', lines: [[0, 'Another room.']] }; }); await t.jump('coop'); await page.waitForFunction(() => window.__apt.voice.speaking, null, { timeout: 8000 * SLOW }); await page.waitForTimeout(500);
    await page.locator('#g-sound').click(); await page.waitForTimeout(200); ok(await page.evaluate(() => !window.__apt.voice.speaking && document.querySelector('.a-cap').hidden), 'the sound button silences him, and the captions go'); await t.close();
  }
};

/** The red button beside FixOnce: a simulated outage, by mouse, by keyboard, by finger, calm, skipped and walked away from. */
parts.outage = async () => {
  const story = (page) => page.evaluate(() => { const B = window.__apt.breaker, s = B.story; return s && { phase: s.phase, t: s.t, tried: s.tried.length, senior: s.senior }; });
  const phase = (page, p) => page.waitForFunction((p) => window.__apt.breaker.story?.phase === p, p, { timeout: 15000 * SLOW, polling: 50 });
  const light = (page) => page.waitForFunction(() => window.__apt.breaker.power === 1 && window.__apt.breaker.glow === 0, null, { timeout: 6000 * SLOW }).then(() => true, () => false);
  const real = (page) => page.evaluate(() => { let n = 0; window.__apt.scene.traverse((o) => { if (o.material?.map?.image?.width === 1024 && o.material.map.image.height === 640) n++; }); return n === 0; });
  const yes = '.o-foot .primary';
  {
    const t = await enter(), { page } = t; await t.jump('project:0'); await page.waitForTimeout(1500); ok(await story(page) === null, 'the outage never starts by itself');
    const spot = await find(page, 'breaker'); ok(!!spot, 'the red button on the wall can be clicked'); await page.mouse.click(...spot); await page.waitForTimeout(200); ok((await story(page))?.phase === 'triage', 'and breaks the server');
    await page.evaluate(() => { const A = window.__apt, log = window.__log = []; const f = () => { log.push([performance.now(), A.breaker.power, A.lights.hemi.intensity, A.breaker.glow]); requestAnimationFrame(f); }; f(); });
    const t0 = Date.now(), steps = [];
    for (let i = 0; i < 4; i++) { await phase(page, 'approve'); steps.push(await page.locator('.o-fix strong').textContent()); if (!i) ok(/simulation/i.test(await page.locator('.a-out').textContent()), 'it says that it is a simulation'); await page.waitForTimeout(400); await page.locator(yes).click(); }
    await phase(page, 'done'); const first = (Date.now() - t0) / 1000; ok(first < 40, `the first time takes ${first.toFixed(0)} s, less than 40`); ok(steps.length === 4 && new Set(steps).size === 4 && /export job/.test(steps[3]), 'three wrong fixes, then the senior’s', steps); ok(await light(page), 'the light comes back');
    const log = await page.evaluate(() => window.__log), turns = (k, least) => { let n = 0, dir = 0, from = log[0][k]; for (const q of log) { const d = q[k] - from; if (Math.abs(d) < least) continue; if (Math.sign(d) !== dir) { dir = Math.sign(d); n++; } from = q[k]; } return n; };
    ok(turns(1, 0.02) <= 2 && turns(2, 0.06) <= 2, 'the light goes down once and up once, no flicker', [turns(1, 0.02), turns(2, 0.06)]);
    const fast = log.reduce((m, q) => { const p = log.find((r) => r[0] >= q[0] - 200); return Math.max(m, Math.abs(q[1] - p[1])); }, 0); ok(fast < 0.55, 'and never in a jump: at most half of it within a fifth of a second', fast);
    await page.locator(yes).click(); const t1 = Date.now(); await phase(page, 'approve'); ok(/memory/i.test(await page.locator('.o-say').textContent()) && /export job/.test(await page.locator('.o-fix strong').textContent()), 'the second time memory knows the fix'); await page.waitForTimeout(400); await page.locator(yes).click(); await phase(page, 'done');
    const second = (Date.now() - t1) / 1000; ok(second < first * 0.7, `and it is faster: ${second.toFixed(0)} s`); ok((await page.locator('.o-vs div').count()) === 2, 'both times stand side by side');
    await page.locator('.o-out').click(); ok(await light(page) && await real(page) && await page.locator('#g-card.on').count() === 1, 'afterwards everything is as before');
    await page.locator('.c-break').click(); await page.waitForTimeout(900); await page.mouse.move(900, 400); for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(60); } await page.waitForTimeout(500);
    ok(await story(page) === null && await light(page) && await real(page), 'walking away ends it and brings the light back'); await t.close();
  }
  for (const options of [{}, { reducedMotion: 'reduce' }]) {   // with the keyboard only
    const t = await enter(1366, 768, options), { page } = t, how = options.reducedMotion ? 'calm, keyboard' : 'keyboard'; await t.jump('project:0'); await page.waitForTimeout(1000);
    const on = () => page.evaluate(() => { const a = document.activeElement; return a.className + ' ' + a.textContent.slice(0, 30); });
    await page.locator('.c-break').focus(); await page.keyboard.press('Enter'); await phase(page, 'approve'); await page.waitForTimeout(150); ok(/Apply fix/.test(await on()), `the question gets the focus (${how})`, await on());
    ok(await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; }), `and you can see where it is (${how})`);
    await page.keyboard.press('Enter'); ok((await story(page))?.phase === 'apply', `Enter says yes (${how})`); await page.keyboard.press('Enter'); await phase(page, 'approve'); ok((await story(page)).tried === 1, `a second press does nothing by accident (${how})`);
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); ok((await story(page))?.phase === 'senior', `Tab and Enter hand it to a senior (${how})`);
    if (options.reducedMotion) { await page.waitForTimeout(1200); const c = await page.evaluate(async () => { const s = new Set(); for (let i = 0; i < 20; i++) { s.add(`${window.__apt.breaker.glow.toFixed(3)} ${window.__apt.breaker.power.toFixed(2)}`); await new Promise((r) => setTimeout(r, 60)); } return s.size; }); ok(c <= 2, 'the calm version glows without pulsing', c); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); ok(await story(page) === null && /Break the server/.test(await on()), `Escape skips it, and the focus is back on the button (${how})`, await on()); ok(await light(page) && await real(page), `the light is back (${how})`); await t.close();
  }
  {
    const t = await enter(390, 844), { page } = t; await t.jump('project:0'); await page.waitForTimeout(1500); const spot = await find(page, 'breaker'); ok(!!spot, 'on a phone the red button is in sight');
    await page.touchscreen.tap(...spot); await phase(page, 'approve'); const box = await page.locator(yes).boundingBox(); ok(box.height >= 40 && box.y + box.height < 844, 'and the answer is in reach of a thumb', box); await page.locator(yes).tap(); await phase(page, 'apply'); await page.locator('.o-out').tap(); ok(await story(page) === null && await light(page), 'a tap on Skip ends it'); await t.close();
  }
};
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
  await open(); await type('game'); ok(/Start/.test(await page.locator('dialog.game').textContent()), 'terminal: game opens the game, with its rules first');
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
      await t.jump(stop, w < 700 && key === 'fridge' ? 1 : 0); await t.page.waitForTimeout(1100); const f = await find(key);   // on a phone the camera turns to the shelf in the second step ok(f.n >= 2, `${key} can be clicked at ${w}×${h}`, f);
      if (f.spot) { for (let i = 0, s = f.spot; i < 5; i++) { s = (await find(key, s)).spot ?? (await find(key)).spot ?? s; await t.page.mouse.click(...s); await t.page.waitForTimeout(250); }   ok(await t.page.evaluate((n) => window.__apt.secrets.has(n), name), `five clicks on the ${key}: secret found`); }
    }
    if (await t.page.evaluate(() => window.__apt.secrets.size) === 2) {   // the third by typing the code, then the visitor pass
      await t.page.evaluate(() => window.__apt.terminal()); await t.page.locator('#term-in').fill('uuddlrlrba'); await t.page.keyboard.press('Enter'); await t.page.locator('#term-in').fill('uuddlrlrba'); await t.page.keyboard.press('Enter'); await t.page.keyboard.press('Escape');
      ok(await t.page.evaluate((phone) => document.getElementById(phone ? 'a-badge' : 'a-secrets').textContent.startsWith('3/3') && getComputedStyle(document.getElementById(phone ? 'a-badge' : 'a-secrets')).display !== 'none', w < 700), `the header counts them at ${w}×${h}`);
      if (w < 700) { await t.page.locator('#a-menu').click(); await t.page.locator('dialog[open] button', { hasText: 'Secrets' }).click(); } else await t.page.locator('#a-secrets').click();
      await t.page.locator('dialog[open] button', { hasText: 'visitor pass' }).click(); await t.page.locator('.a-pass canvas').waitFor();
      ok(await t.page.evaluate(() => { const c = document.querySelector('.a-pass canvas'), d = c.getContext('2d').getImageData(200, 250, 600, 300).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2]; return n / (d.length / 4) > 60; }), 'the visitor pass shows the room, not a black picture');
      const [file] = await Promise.all([t.page.waitForEvent('download', { timeout: 6000 * SLOW }), t.page.locator('.a-pass button', { hasText: 'Save' }).click()]); ok(file.suggestedFilename() === 'visitor-pass.png', 'and can be saved'); await t.page.keyboard.press('Escape');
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
    await page.locator(selector).waitFor({ timeout: 5000 * SLOW }); await page.waitForTimeout(150);
    ok(await page.evaluate((s) => document.querySelector(s).contains(document.activeElement), selector), `${name}: focus moves into it`);
    ok(await page.evaluate((s) => { const d = document.querySelector(s); return !!(d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby'))?.textContent); }, selector), `${name}: it has a name`);
    let kept = true; for (const k of ['Tab', 'Shift+Tab']) for (let i = 0; i < 14; i++) { await page.keyboard.press(k); kept &&= await inside(); } ok(kept, `${name}: Tab stays inside`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(120); ok(await page.locator(selector).count() === 0, `${name}: Escape closes it`);
    if (opener) ok(await page.evaluate((o) => !!document.activeElement?.closest(o), opener), `${name}: focus goes back`, await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 90)));
  };
  const press = async (selector) => { await page.locator(selector).first().waitFor(); await page.locator(selector).first().focus(); await page.keyboard.press('Enter'); };
  await press('#a-menu'); await check('menu', '#a-menu', 'dialog.a-panel');
  await press('#a-menu'); await page.locator('dialog.a-panel button', { hasText: 'All stops' }).focus(); await page.keyboard.press('Enter'); await check('all stops', '#a-menu', 'dialog.a-panel');
  await t.jump('project:0'); await page.waitForTimeout(700); await press('.g-card .c-foot button:not(.c-break)'); await check('case study', '.g-card', 'dialog.a-case');
  await press('.g-card .c-foot button:not(.c-break)'); await page.locator('dialog.a-case .c-zoom').first().focus(); await page.keyboard.press('Enter'); await check('picture over the case study', 'dialog.a-case', 'dialog.a-pic'); await page.keyboard.press('Escape');
  await t.jump('player2'); await page.waitForTimeout(700); if (await page.locator('#g-card button.c-btn.primary').count()) { await press('#g-card button.c-btn.primary'); await check('resume picture', '.g-card', 'dialog.a-pic'); }   // the seed content has no resume file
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
    await t.page.locator('dialog.game .btn').click(); await t.page.waitForTimeout(200); await measure('quiz round'); await t.page.locator('dialog.game .deep-close').click(); if (await t.page.locator('dialog[open]').count()) await t.page.keyboard.press('Escape');
    await t.jump('project:0'); await t.page.waitForTimeout(500); await t.page.locator('.c-break').click(); await t.page.waitForFunction(() => window.__apt.breaker.story.phase === 'approve', null, { timeout: 9000 * SLOW }); await t.page.waitForTimeout(500); await measure('outage');
    ok(!small.size, `everything can be hit with a finger at ${w}×${h}`, [...small]); await t.close();
  }
};

/** The graphics card drops out: the page comes back to the same step by itself; when it happens again at once, it says so and offers the one-page version. */
parts.lost = async () => {
  const t = await enter(), { page } = t; await t.jump('skills', 1); await page.waitForTimeout(600);
  await page.evaluate(() => { window.before = true; window.__apt.renderer.forceContextLoss(); });
  await page.waitForFunction(() => !window.before && window.__apt && !document.getElementById('a-boot'), null, { timeout: 45000 * SLOW });
  const now = await t.until('skills', 25000); ok(now === 'skills', 'after a lost picture you are back in the same room', now); await page.waitForTimeout(600);
  ok(await page.evaluate(() => window.__apt.rail.stepAt(window.__apt.player.x)) === 1, 'and at the same step');
  await page.evaluate(() => window.__apt.renderer.forceContextLoss()); await page.locator('.a-fail').waitFor({ timeout: 6000 * SLOW });
  ok(await page.locator('.a-fail a[href="/resume"]').isVisible(), 'the second time: a message with the way to the one-page version');
  await t.close();
};

/** Without 3D, without JavaScript, on a slow line, with the sound on and off, by keyboard, and the other pages. */
parts.conditions = async () => {
  const open = async (options, before) => { const c = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...options }), page = await c.newPage(), problems = []; page.on('pageerror', (e) => problems.push(String(e).slice(0, 200))); if (before) await before(page, c); return { page, c, problems }; };
  {
    const { page, c, problems } = await open({}, (p) => p.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : was.call(this, k, ...a); }; if (window.OffscreenCanvas) { const w = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : w.call(this, k, ...a); }; } }));
    await page.goto(site.url); await page.locator('.a-fail').waitFor({ timeout: 20000 * SLOW }); ok(await page.locator('.a-fail a[href="/resume"]').isVisible(), 'no 3D: a message and the way to the one-page version'); ok(!problems.length, 'no 3D: no errors', problems); await c.close();
  }
  {
    const { page, c } = await open({ javaScriptEnabled: false }); await page.goto(site.url); const q = await page.locator('body').innerText(); ok(/Vishesh/.test(q) && await page.locator('a[href="/resume"]:visible, noscript a:visible').count() > 0, 'no JavaScript: his name and a way to the text version', q.slice(0, 200)); await c.close();
  }
  if (engine === 'chromium') {
    const { page, c, problems } = await open({ viewport: { width: 390, height: 844 } }, async (p, c) => { const net = await c.newCDPSession(p); await net.send('Network.enable'); await net.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 90000, uploadThroughput: 40000 }); });
    const t0 = Date.now(); await page.goto(site.url, { waitUntil: 'commit' }); await page.locator('#a-boot-go').waitFor({ state: 'visible', timeout: 15000 * SLOW }); const first = Date.now() - t0; ok(first < 9000, `slow line (0.7 Mbit/s): something to see after ${(first / 1000).toFixed(1)} s`);
    await page.evaluate(() => document.getElementById('a-boot-go')?.click()); await page.waitForFunction(() => window.__apt && !document.getElementById('a-boot'), null, { timeout: 60000 * SLOW }); ok(!problems.length, `slow line: the door is there after ${((Date.now() - t0) / 1000).toFixed(0)} s, no errors`, problems); await c.close();
  }
  {
    const t = await enter(), { page } = t, sound = () => page.evaluate(() => ({ on: window.__apt.audio.on, says: document.getElementById('g-sound').textContent, ...window.__apt.audio.now }));
    await page.mouse.click(700, 40); if (!(await sound()).on) await page.locator('#g-sound').click(); await t.jump('prologue'); const heard = await page.waitForFunction(() => window.__apt.audio.now.playing.includes('gaming') && window.__apt.audio.now.volume > 0.5, null, { timeout: 9000 * SLOW }).then(() => true, () => false); ok(heard, 'sound on: the room has its song', await sound());
    const hide = (v) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await hide(true); await page.waitForTimeout(300); ok(!(await sound()).playing.length, 'another tab in front: silent', await sound()); await hide(false); await page.waitForTimeout(600); ok((await sound()).playing.length > 0, 'back again: it goes on', await sound());
    await page.locator('#g-sound').click(); await page.waitForTimeout(1200); const off = await sound(); ok(!off.on && !off.playing.length && /OFF/.test(off.says), 'sound off: silent', off); await t.close();
  }
  {
    const t = await enter(), { page } = t; await page.keyboard.press('ArrowRight'); await t.until('prologue'); await page.waitForTimeout(500);
    for (const stop of ['prologue', 'project:0', 'player2']) {
      await t.jump(stop); await page.waitForTimeout(900); await page.evaluate(() => { document.activeElement?.blur(); }); const bad = []; let n = 0;
      for (let i = 0; i < 26; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement?.matches('.skip'))) await page.waitForTimeout(400); const q = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { name: (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24), ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, seen: r.width > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && s.visibility === 'visible' }; }); if (!q) continue; n++; if (!q.ring || !q.seen || !q.name) bad.push(q); }
      ok(n > 8 && !bad.length, `the focus is always visible at ${stop}`, bad);
    }
    await t.jump('live'); await page.waitForTimeout(400); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(2500); ok(await t.at() !== 'live', 'the left arrow goes back', await t.at());
    await t.jump('live'); await page.waitForTimeout(400); await page.keyboard.press('PageUp'); await page.waitForTimeout(800); for (let i = 0; i < 60 && (await t.at()).includes('walking'); i++) await page.waitForTimeout(200); ok(!(await t.at()).includes('walking'), 'PageUp never strands you in a corridor', await t.at());
    await page.evaluate(() => window.__apt.player.top()); await t.until('door'); await page.locator('#a-start').click(); const came = new Set(), end = Date.now() + 34000 * SLOW; while (Date.now() < end && came.size < 2) { const a = await t.at(); if (!a.includes('walking') && a !== 'door') came.add(a); await page.waitForTimeout(200); } ok(came.has('prologue') && came.size >= 2, 'the tour plays by itself, from stop to stop', [...came]); await t.close();
  }
  // /resume and the 404 page are written by the Worker: tests/worker-*.test.ts
  for (const file of ['classic.html', 'game.html']) {
    const { page, c, problems } = await open({}); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); }); const r = await page.goto(site.url + file); await page.waitForTimeout(2500); const n = (await page.locator('body').innerText()).trim().length; ok(r.status() === 200 && n > 40 && !problems.length, `${file} works`, { status: r.status(), n, problems }); await c.close();
  }
};

/** The owner writes in the editor over the 3D room: the room must not listen. And the browser keeps its own shortcuts. */
parts.typing = async () => {
  const c = JSON.parse(readFileSync(new URL('../../public/content.json', import.meta.url), 'utf8')), rows = (a) => a.map((x, i) => ({ id: i + 1, ...x, visible: 1 }));
  const t = await enter(), { page } = t; await t.jump('project:0'); await page.waitForTimeout(400);
  const now = () => page.evaluate(() => ({ x: +window.__apt.player.x.toFixed(2), open: document.querySelector('dialog[open]')?.className ?? null, playing: window.__apt.player.playing }));
  await page.evaluate(() => { window.pressed = []; addEventListener('keydown', (e) => setTimeout(() => window.pressed.push(e.defaultPrevented)), true); });
  // (not Alt+arrows: the test browser would really leave the page; they take the same way through the code)
  for (const k of ['Control+p', 'Control+a', 'Control+d', 'Control+q']) {
    const was = await now(); await page.keyboard.press(k); await page.waitForTimeout(250); const is = await now(), held = await page.evaluate(() => window.pressed.at(-1));
    ok(JSON.stringify(was) === JSON.stringify(is) && !held, `${k} is left to the browser`, { was, is, held });
  }
  await page.evaluate(() => getSelection()?.removeAllRanges());
  await page.keyboard.press('Shift+P'); await page.waitForTimeout(250); ok((await now()).open === 'a-panel', 'P opens the menu, with Caps Lock too', await now()); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  // the sign-in box: a click in it stays in it
  await page.keyboard.press('Control+Shift+E'); await page.locator('.ed-login').waitFor(); await page.waitForTimeout(300); const was = await now(), box = await page.locator('.ed-login').boundingBox();
  for (const [x, y] of [[0.5, 0.06], [0.1, 0.5], [0.5, 0.3], [0.9, 0.9]]) { await page.mouse.click(box.x + box.width * x, box.y + box.height * y); await page.waitForTimeout(250); }
  ok(JSON.stringify(await now()) === JSON.stringify(was) && await page.locator('.ed-login').count() === 1, 'clicks in the sign-in box do nothing in the room', { was, is: await now() }); await page.locator('.ed-x').click();
  // signed in (the answers are made up here)
  await page.route('**/api/auth/session', (r) => r.fulfill({ json: { admin: true } }));
  await page.route('**/api/admin/data', (r) => r.fulfill({ json: { profile: { ...c.profile, open_to: c.profile.openTo }, settings: c.settings, chapters: rows(c.chapters), projects: rows(c.projects), skills: [], activities: [], blocks: [], timeline: [], testimonials: [], certificates: [], story: {} } }));
  await page.keyboard.press('Control+Shift+E'); await page.locator('#ed-tab-profile').click(); const field = page.locator('.ed-panel textarea').first(); await field.fill(''); await field.click(); await page.waitForTimeout(300); const before = await now();
  const words = 'I quit play, a tall desk: pad quota'; await page.keyboard.type(words, { delay: 15 }); for (const k of ['Home', 'ArrowRight', 'ArrowLeft', 'End']) await page.keyboard.press(k); await page.waitForTimeout(250);
  ok(await field.inputValue() === words, 'every letter and space arrives', await field.inputValue()); ok(JSON.stringify(await now()) === JSON.stringify(before), 'the tour stays where it is', { before, is: await now() });
  const own = await page.locator('.ed-panel').boundingBox(); for (const y of [0.3, 0.6, 0.9]) { await page.mouse.click(own.x + 6, own.y + own.height * y); await page.waitForTimeout(200); }
  ok(JSON.stringify(await now()) === JSON.stringify(before), 'clicks in the editor do nothing in the room', { before, is: await now() }); await t.close();
};

/** What a visitor or the owner is told, and what the site tells the owner. */
parts.words = async () => {
  {
    const t = await enter(), { page } = t, sent = []; page.on('request', (r) => { if (r.url().endsWith('/api/error')) sent.push(JSON.parse(r.postData()).message); });
    await page.evaluate(() => { setTimeout(() => { throw new Error('a test error'); }); }); await page.waitForTimeout(500); ok(sent.some((m) => m.includes('a test error')), 'an error on the main page is reported', sent); t.problems.length = 0;
    await page.evaluate(() => window.__apt.terminal()); await page.locator('#term-in').waitFor(); for (const w of ['constructor', '__proto__', 'toString']) { await page.locator('#term-in').fill(w); await page.keyboard.press('Enter'); }
    const out = await page.locator('.term-out').innerText(); ok(['constructor', '__proto__', 'toString'].every((w) => out.includes(`${w}: command not found`)), 'the terminal knows what it does not know', out); await page.keyboard.press('Escape');
    await t.context.setOffline(true); await page.keyboard.press('Control+Shift+E'); const said = await page.locator('#g-bubble.on').filter({ hasText: 'No internet' }).waitFor({ timeout: 4000 }).then(() => true, () => false); ok(said, 'no internet: the hidden door says so');
    await t.context.setOffline(false); await page.keyboard.press('Control+Shift+E'); await page.locator('.ed-login').waitFor({ timeout: 45000 * SLOW }); ok(await page.locator('.ed-login').evaluate((e) => getComputedStyle(e).borderRadius !== '0px'), 'back online: it opens, with its looks'); t.problems.length = 0; await t.close();
  }
  {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' }), page = await context.newPage(); await page.route('**/api/visitors', (r) => r.fulfill({ json: { total: 4321 } }));
    await page.goto(site.url); await page.waitForFunction(() => window.__apt && !document.getElementById('a-boot'), null, { timeout: 45000 * SLOW }); await page.evaluate(() => { const A = window.__apt; A.player.jump(A.rail.stepX(A.acts.length - 1, 0)); });
    ok(await page.locator('.c-note', { hasText: '4,321' }).waitFor({ timeout: 8000 * SLOW }).then(() => true, () => false), 'the last card says which visitor you are'); await context.close();
  }
  {
    // the script of the one-page summary (the Worker writes the page itself: tests/worker-limits.test.ts)
    const context = await browser.newContext(), page = await context.newPage();
    await page.setContent('<div id="skill-filter"><button class="chip" data-skill="java" aria-pressed="false">Java</button><button class="chip" data-skill="git" aria-pressed="false">Git</button><button class="chip" data-skill="flask" aria-pressed="false">Flask</button></div><p id="skill-note">Click a skill.</p><section id="experience"><article class="project" data-skills="git|flask">A</article></section><section id="projects"><article class="project" data-skills="git">B</article><article class="project" data-skills="git">C</article></section>');
    await page.evaluate(readFileSync(new URL('../../public/resume.js', import.meta.url), 'utf8'));
    const see = async (skill) => { await page.locator(`[data-skill=${skill}]`).click(); return page.evaluate(() => [...document.querySelectorAll('.project')].filter((p) => p.getClientRects().length).map((p) => p.textContent).join('') + ' ' + document.querySelectorAll('section:not([hidden])').length + ' ' + document.getElementById('skill-note').textContent); };
    ok(/^ABC 2 None .*Java/.test(await see('java')), 'a skill without a project hides nothing, and says so'); ok(/^ABC 2 .*Git \(3 of 3\)/.test(await see('git')), 'Git shows them all'); ok(/^A 1 .*Flask \(1 of 3\)/.test(await see('flask')), 'one match: the empty section goes too'); ok(await see('flask') === 'ABC 2 Click a skill.', 'a second click shows everything again'); await context.close();
  }
};

/** The text of a card must be readable on every phone, also with the browser's own bars on the screen. */
parts.phones = async () => {
  const t = await enter(390, 844, { reducedMotion: 'reduce' }), { page } = t;
  for (const [width, height, least] of [[320, 568, 60], [360, 560, 60], [360, 640, 74], [375, 553, 60], [375, 667, 84], [390, 664, 100], [412, 732, 98]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(500); const bad = [];
    for (const key of ['prologue', 'skills', 'experience', 'project:0', 'project:1', 'project:3', 'coop', 'player2']) {
      await t.jump(key); await page.waitForTimeout(350);
      const r = await page.evaluate(() => { const c = document.querySelector('#g-card.on'), p = c.querySelector('.c-pane.on'), b = c.getBoundingClientRect(); return { text: p.clientHeight, all: p.scrollHeight, out: [...c.querySelectorAll('.c-btn,.c-switch button,.c-next,.c-tab')].filter((e) => !e.closest('.c-pane') && e.getClientRects().length).filter((e) => { const q = e.getBoundingClientRect(); return q.right > b.right + 1 || q.bottom > b.bottom + 1; }).map((e) => e.textContent) }; });
      if (r.text < Math.min(least, r.all) || r.out.length) bad.push({ key, ...r });
    }
    ok(!bad.length, `every card can be read at ${width}×${height}`, bad);
  }
  await t.close();
  for (const [width, height] of [[844, 390], [667, 375]]) {
    const s = await enter(width, height, { reducedMotion: 'reduce', isMobile: true, hasTouch: true }); const bad = [];
    for (const key of ['prologue', 'skills', 'coop', 'player2']) {
      await s.jump('live'); await s.page.waitForTimeout(150); await s.jump(key); await s.page.locator('#g-bubble.on').waitFor({ timeout: 4000 * SLOW }); await s.page.waitForTimeout(500);
      const hit = await s.page.evaluate(() => { const a = document.getElementById('g-bubble').getBoundingClientRect(), over = (b) => b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; return a.top < 0 ? 'above the screen' : [...document.querySelectorAll('.g-hud .g-btn')].filter((e) => over(e.getBoundingClientRect())).map((e) => e.textContent).join() || (over(document.querySelector('#g-card .c-title').getBoundingClientRect()) ? 'title' : ''); });
      if (hit) bad.push({ key, hit });
    }
    ok(!bad.length, `held sideways (${width}×${height}): what he says covers no button and no title`, bad); await s.close();
  }
};

const ask = process.argv.slice(2), run = ask.length ? ask : Object.keys(parts);
for (const name of run) { if (!parts[name]) { ok(false, `no part called ${name}`); continue; } console.log(`\n${name}`); try { await parts[name](); } catch (e) { ok(false, `${name} stopped`, String(e).slice(0, 300)); } }
console.log(failed ? `\n${failed} failed` : '\nall good'); await browser.close(); site.close(); process.exit(failed ? 1 : 0);
