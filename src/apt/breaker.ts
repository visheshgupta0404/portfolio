import { CanvasTexture, LinearFilter, SRGBColorSpace, type Texture } from 'three';
import { h } from './card';
import type { Furniture } from './furnish';
import { CURE, lessonBook, Outage, STEPS, stepNow, told, words } from './outage';

/** What the room plays while it lasts (sound.ts). */
export interface OutageSound { outage(kind: 'down' | 'warn' | 'up'): void }
const W = 1024, H = 640, FONT = 'Inter, "Segoe UI", sans-serif', MONO = '"Cascadia Code", Consolas, monospace';
/** Lines as they stand in FixOnce's own logs of this outage. */
const LOGS = ['POST /api/checkout 503  upstream db timeout', 'QueuePool limit reached, connection timed out', 'FATAL: sorry, too many clients already'];
const button = (cls: string, text: string, run: () => void) => { const b = h('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b; };

/** The picture on the wall screens: one big number, its graph, one log line. Drawn when something changes, not in every frame. */
function drawIncident(g: CanvasRenderingContext2D, o: Outage, past: number[], shown: number) {
  const good = o.fixed, tone = good ? '#5ee0a0' : '#ff6b5e';
  g.fillStyle = good ? '#07140f' : '#17090b'; g.fillRect(0, 0, W, H);
  g.fillStyle = good ? '#0d2a1e' : '#351114'; g.fillRect(0, 0, W, 92);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `800 46px ${FONT}`; g.fillText(good ? 'checkout healthy' : 'checkout is down', 40, 48);
  g.textAlign = 'right'; g.fillStyle = '#ffd38a'; g.font = `700 34px ${FONT}`; g.fillText('SIMULATION', W - 40, 48);
  g.textAlign = 'left'; g.fillStyle = tone; g.font = `800 170px ${FONT}`; const n = `${shown < 1 ? shown.toFixed(1) : Math.round(shown)}%`; g.fillText(n, 34, 204);
  const wide = g.measureText(n).width; g.fillStyle = '#d5dbe6'; g.font = `600 40px ${FONT}`; g.fillText('of requests', 62 + wide, 178); g.fillText('fail', 62 + wide, 228);
  const top = 318, low = 520, y = (v: number) => low - (v / 60) * (low - top), x = (i: number) => 40 + (i / Math.max(1, past.length - 1)) * (W - 80);
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; for (const v of [0, 30, 60]) { g.beginPath(); g.moveTo(40, y(v)); g.lineTo(W - 40, y(v)); g.stroke(); }
  g.beginPath(); past.forEach((v, i) => (i ? g.lineTo(x(i), y(v)) : g.moveTo(x(0), y(v)))); g.strokeStyle = tone; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke();
  g.lineTo(x(past.length - 1), low); g.lineTo(40, low); g.closePath(); g.globalAlpha = 0.16; g.fillStyle = tone; g.fill(); g.globalAlpha = 1;
  g.font = `600 32px ${MONO}`; g.fillStyle = good ? '#9fe8c4' : '#ffb0a6'; g.fillText(good ? 'POST /api/checkout 200' : LOGS[o.tried.length % LOGS.length], 40, 582, W - 80);
}

/**
 * The button on the wall beside "FixOnce" and what follows when it is pressed: the light goes, the screens show an outage,
 * and a panel in the text card's place leads through it. It never starts by itself, and it can be left at any moment.
 */
export function createBreaker(o: { F: Furniture; card: HTMLElement; sound: OutageSound; phone: boolean; reduced: boolean; session: Storage | null; onFixed: () => void }) {
  const { F, card } = o, book = lessonBook(o.session);
  let run: Outage | null = null, power = 1, warm = 0, shown = 0, past: number[] = [], drawn = -1, drawAt = 0, warnAt = 0, key = '', second = -1, pushed = 0;
  let art: { g: CanvasRenderingContext2D; tx: CanvasTexture } | null = null; const real = new Map<(typeof F.wallScreens)[number], Texture | null>();

  // ---------- the panel ----------
  const clock = h('span', 'o-t'), head = h('h2', 'c-title'), steps = STEPS.map((s) => h('li', '', h('i', ''), h('span', '', s))), say = h('p', 'o-say'), box = h('div', 'o-box');
  const yes = button('c-btn primary', '', () => act(yes)), no = button('c-btn', '', () => act(no)), out = button('c-btn o-out', '', () => stop());
  const panel = h('section', 'g-card a-out', h('div', 'o-top', h('p', 'o-chip', 'Simulation'), clock), head, h('ol', 'o-steps', ...steps), say, box, h('div', 'c-links o-foot', yes, no, out));
  panel.tabIndex = -1; panel.inert = panel.hidden = true; panel.setAttribute('aria-label', 'Simulated outage'); say.setAttribute('role', 'status'); clock.setAttribute('aria-hidden', 'true'); card.after(panel);
  /** A button that can do nothing right now keeps its place and the keyboard's focus. */
  const able = (b: HTMLButtonElement, on: boolean) => b.setAttribute('aria-disabled', String(!on));
  const label = (b: HTMLButtonElement, text: string) => { b.hidden = !text; if (b.textContent !== text) b.textContent = text; };
  const act = (b: HTMLButtonElement) => {
    if (!run || b.getAttribute('aria-disabled') === 'true') return;
    if (run.ended) { if (b === no) { book.forget(); stop(); } else start(); return; }
    if (b === yes ? run.approve() : run.hand()) paint();
  };
  const row = (mark: string, cls: string, name: string, note = '') => h('li', cls, h('i', '', mark), h('span', '', h('strong', '', name), note));
  /** Fills the panel anew at every step of the story. */
  const paint = () => {
    const q = run!, now = stepNow(q), ended = q.ended; key = `${q.phase}${q.tried.length}`; panel.dataset.phase = q.phase; panel.classList.toggle('good', q.fixed);
    head.textContent = q.fixed ? 'Checkout works again' : 'Checkout is down'; say.textContent = words(q);
    steps.forEach((s, i) => { s.className = i < now ? 'done' : ''; if (i === now) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); });
    const list = h('ul', 'o-tries', ...q.tried.map((f) => row('✕', 'bad', f.name)));
    if (ended) {
      const l = q.learned(), old = q.lesson, line = (k: string, wrong: number, senior: boolean, s: number) => h('div', '', h('dt', '', k), h('dd', '', h('strong', '', `${s} s`), told(wrong, senior)));
      box.replaceChildren(old ? h('dl', 'o-vs', line('First time', old.wrong.length, old.senior, old.s), line('This time', q.tried.length, q.senior, Math.round(q.t))) : h('dl', 'o-vs one', line('This time', l.wrong.length, l.senior, l.s)),
        h('ul', 'o-tries', row('✓', 'good', CURE.name, ' worked'), ...(l.wrong.length ? [row('✕', 'bad', l.wrong.length === 1 ? l.wrong[0] : `${l.wrong.length} other fixes`, ' made it worse')] : [])));
    } else if (q.fix) {
      box.replaceChildren(h('div', `o-fix${q.fixed ? ' ok' : ''}`, h('p', '', q.senior ? 'The senior’s fix' : q.lesson ? 'Suggested fix, from memory' : 'Suggested fix'), h('strong', '', q.fix.name), h('span', '', q.fix.why)), list);
    } else box.replaceChildren(list);
    label(yes, ended ? 'Break it again' : 'Apply fix'); label(no, ended ? (q.lesson ? 'Forget the lesson' : '') : 'Hand to a senior'); label(out, ended ? 'Done' : 'Skip');
    able(yes, ended || q.phase === 'approve'); able(no, ended || (q.phase === 'approve' && !q.senior)); yes.classList.toggle('ask', q.phase === 'approve');
    if (q.phase === 'approve' && document.activeElement === panel) yes.focus({ preventScroll: true });   // whoever uses the keyboard can answer at once
    drawAt = 0; second = -1;
  };

  // ---------- the wall ----------
  const screens = () => [...F.wallScreens, ...(F.workScreen ? [F.workScreen] : [])];
  const cover = () => {
    if (!art) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const tx = new CanvasTexture(c); tx.colorSpace = SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = LinearFilter; art = { g: c.getContext('2d')!, tx };
    }
    for (const m of screens()) if (m.map !== art.tx) { real.set(m, m.map); m.map = art.tx; }
  };
  const uncover = () => { for (const [m, t] of real) if (m.map === art?.tx) m.map = t; real.clear(); };

  const start = () => {
    const mine = panel.contains(document.activeElement) || card.contains(document.activeElement) || document.activeElement === document.body;
    run = new Outage(book.now); shown = 0.3; past = [0.3, 0.3, 0.3, 0.3]; drawn = -1; second = -1; warnAt = 0; pushed = performance.now();
    cover(); paint(); panel.inert = false; if (panel.hidden) { panel.hidden = false; void panel.offsetWidth; } panel.classList.add('on'); document.body.classList.add('outage'); o.sound.outage('down');
    if (mine) panel.focus({ preventScroll: true });
  };
  /** Over: by the visitor's wish, because they walked away, or at the end. Everything is as before. */
  function stop() {
    if (!run) return; const focus = panel.contains(document.activeElement);
    if (run.fixed && !run.ended) book.keep(run.learned());
    if (!run.fixed) o.sound.outage('up');
    run = null; uncover(); panel.inert = true; panel.classList.remove('on'); document.body.classList.remove('outage');
    if (focus) requestAnimationFrame(() => { card.inert = false; (card.querySelector<HTMLElement>('.c-break') ?? card.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); });
  }

  return {
    get on() { return !!run; },
    /** For tests. */
    get story() { return run; },
    /** How much of the room's light there is (1: all of it), and how strong the red glow is. */
    get power() { return power; },
    get glow() { return warm; },
    start, stop, book,
    /** Every frame. `here`: the visitor still stands at this stop. `halt`: something lies over the page, so the story waits. */
    tick(dt: number, now: number, here: boolean, halt: boolean) {
      if (run && !here) stop();
      if (run && !halt) {
        const was = run.fixed; run.tick(dt);
        if (`${run.phase}${run.tried.length}` !== key) { paint(); if (run.ended) book.keep(run.learned()); if (run.fixed && !was) { o.sound.outage('up'); o.onFixed(); } }
        const s = Math.floor(run.t); if (s !== second) { second = s; clock.textContent = `${run.fixed ? 'Down for' : 'Down'} ${s} s`; }
        if (!run.fixed && now > warnAt) { if (warnAt) o.sound.outage('warn'); warnAt = now + 3600; }
        // The graph moves a few times a second. A phone and "reduced motion" only get a new picture at each step.
        const calm = o.phone || o.reduced; shown = calm ? run.errors : shown + (run.errors - shown) * (1 - Math.exp(-dt * 3));
        if (now > drawAt && (drawn !== +shown.toFixed(1) || calm)) {
          past.push(shown); if (past.length > 48) past.shift(); drawAt = calm ? Infinity : now + 260; drawn = +shown.toFixed(1); drawIncident(art!.g, run, past, shown); art!.tx.needsUpdate = true;
        }
      }
      // One soft slope down, one up: never a jump, never a flicker.
      const want = run ? run.power : 1, near = (a: number, b: number, s: number) => (Math.abs(b - a) < 0.002 ? b : a + (b - a) * (1 - Math.exp(-dt / s)));
      power = near(power, want, want < power ? 0.32 : 0.45); warm = near(warm, run && !run.fixed ? 1 : 0, 0.5);
      if (F.breaker && (warm || run || now - pushed < 900)) {
        const beat = o.reduced ? 1 : 0.8 + 0.2 * Math.sin(now / 420); F.breaker.lamp.color.set('#ff3a1c').multiplyScalar(0.5 + warm * 1.3 * beat); F.breaker.halo.color.set('#ff2a14').multiplyScalar(warm * 0.26 * beat);
        F.breaker.cap.position.z = now - pushed < 240 ? -0.012 : 0;
      }
      for (const d of F.dims) { const k = 0.12 + 0.88 * power; if (d.k !== k) { d.k = k; d.m.color.copy(d.full).multiplyScalar(k); } }
    },
  };
}
