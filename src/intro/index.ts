import { audio, listen, startSound, whenHeard, wish } from '../apt/hear';
import type { FromFilm, Layout, ToFilm, Word } from './types';

/**
 * The page's side of the opening: shows the film, the loading line and the way out, and lifts the curtain when both the film and
 * the rooms are ready. As soon as the rooms are, you can come in: the button, a scroll or an arrow key opens the door at once.
 * Whoever has seen the film before does not get it again (Menu, "Opening film", shows it once more).
 */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;
const LONGEST = 20000;   // ms: after this the door opens, whatever is still loading
const SEEN = 'film-seen', AGAIN = 'film-again';
const recall = (kind: 'localStorage' | 'sessionStorage', key: string) => { try { return window[kind].getItem(key); } catch { return null; } };
/** Plays the film again, from the start. */
export function replayFilm() { try { sessionStorage.setItem(AGAIN, '1'); } catch { /* storage is blocked: the film plays every time anyway */ } location.reload(); }

class Intro {
  /** The film still hides the page. */
  covers = true;
  /** The visitor wants in: the front door is enough. */
  hurry = false;
  private worker: Worker | null = null; private still = false; private door = false; private all = false; private shown = 0; private leaving: (() => void)[] = []; private timer = 0; private plain = false; private resized = 0;

  /** The film is playing, so it needs the graphics card too. */
  get moving() { return !this.still && !this.hurry; }
  private go = () => {};
  /** Settles when the film is on screen (or will not come). The graphics card does one thing at a time: the apartment waits for this. */
  started = new Promise<void>((done) => { this.go = done; });

  /** Loads the film's code and picture, before the text for it is known. */
  warm() {
    const less = matchMedia('(prefers-reduced-motion: reduce)').matches, nav = navigator as { deviceMemory?: number; connection?: { saveData?: boolean } };
    const again = recall('sessionStorage', AGAIN); if (again) sessionStorage.removeItem(AGAIN);
    if (less || (recall('localStorage', SEEN) && !again) || !('transferControlToOffscreen' in HTMLCanvasElement.prototype) || typeof OffscreenCanvas === 'undefined' || (nav.deviceMemory ?? 8) < 3 || nav.connection?.saveData) return this.simple();
    try { this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); this.worker.onerror = () => this.simple(); } catch { this.simple(); }
  }
  /** `name`, `role`, `titles`: what the laptop types. */
  begin(text: { name: string; role: string; titles: string[] }) {
    const w = this.worker; if (!this.covers || !w) return;
    const cv = $<HTMLCanvasElement>('a-film'), gl = $<HTMLCanvasElement>('a-film-3d'); if (!cv || !gl) return this.simple();
    try {
      w.onmessage = ({ data }: MessageEvent<FromFilm>) => {
        if (data.is === 'playing') { $('a-boot')?.classList.add('playing'); this.go(); }
        else if (data.is === 'still') { this.still = true; this.check(); }
        else if (data.is === 'typing') { this.typingTo = performance.now() + data.ms; this.typeAlong(); }
        else this.simple();
      };
      const a = gl.transferControlToOffscreen(), b = cv.transferControlToOffscreen(), start: ToFilm = { do: 'start', gl: a, cv: b, setup: { ...layout(), ...text, short: false } };
      w.postMessage(start, [a, b]);
      addEventListener('resize', this.resize); window.setTimeout(this.go, 7500);   // the rooms would crowd the film out on a slow graphics card: they wait until it is on screen
      // The film's code did not arrive: don't wait for it.
      this.timer = window.setTimeout(() => { if (!$('a-boot')?.classList.contains('playing')) this.simple(); }, 10000);
    } catch { this.simple(); }
  }
  private typingTo = 0; private hushKeys = () => {};
  /** The laptop's keys, for as long as it still types. */
  private typeAlong = () => { const ms = this.typingTo - performance.now(); if (ms > 0 && this.moving && this.covers) { this.hushKeys(); this.hushKeys = audio.type(ms); } };
  private size = [innerWidth, innerHeight];
  private resize = () => {
    clearTimeout(this.resized);
    this.resized = window.setTimeout(() => {
      const [w, h] = this.size; if (w === innerWidth && Math.abs(h - innerHeight) < (matchMedia('(pointer: coarse)').matches ? 130 : 1)) return;   // a phone's address bar came or went
      this.size = [innerWidth, innerHeight]; this.worker?.postMessage({ do: 'layout', layout: layout() } satisfies ToFilm);
    }, 150);
  };

  /** Without the film: his picture, the title and the loading line, no waiting. */
  private simple() {
    if (this.plain || !this.covers) return;
    this.plain = true; this.go(); this.stop(); $('a-boot')?.classList.remove('playing'); document.body.classList.add('plain');
    const go = $('a-boot-go'); if (go) go.hidden = true;   // nothing to skip
    const me = new Image(); me.src = '/intro-me.webp'; me.alt = ''; me.className = 'a-boot-me'; $('a-boot')?.prepend(me);
    this.still = true; this.check();
  }

  /** 0 to 1; never goes back. */
  progress(k: number) {
    if (k <= this.shown || !this.covers) return;
    this.shown = k; const n = $('a-boot-n'), bar = $('a-boot-bar'), text = `${Math.round(k * 100)}%`;
    if (n && n.textContent !== text) { n.textContent = text; bar!.style.transform = `scaleX(${k.toFixed(3)})`; }
  }
  doorReady() { this.door = true; this.check(); }
  ready() {
    if (!this.all) {
      this.all = true; this.progress(1); const go = $('a-boot-go'); if (go && !this.hurry) { go.textContent = 'Come in →'; go.classList.add('come'); }
      if (!this.still) this.worker?.postMessage({ do: 'faster' } satisfies ToFilm);   // nothing left to wait for but the film
    }
    this.check();
  }
  skip() {
    this.hurry = true; this.hushKeys(); this.go(); this.check(); if (!this.covers) return;
    const go = $('a-boot-go'); if (go) { go.textContent = 'Opening the door…'; go.setAttribute('aria-disabled', 'true'); }
    if (!this.still) this.worker?.postMessage({ do: 'skip' } satisfies ToFilm);
  }
  onLeave(run: () => void) { this.leaving.push(run); }

  private check() {
    if (this.all) $('a-boot')?.classList.toggle('still', this.still && !this.plain);
    if (this.covers && (this.still || this.hurry) && this.door && this.all) this.leave();
  }
  private leave() {
    this.covers = false; this.hushKeys(); this.leaving.forEach((f) => f()); try { localStorage.setItem(SEEN, '1'); } catch { /* the film plays again next time */ }
    const boot = $('a-boot'), body = document.body; scrollTo(0, 0);
    boot?.classList.add('gone'); body.classList.remove('opening'); open(true); this.release();
    setTimeout(() => { boot?.remove(); body.classList.remove('plain'); this.stop(); }, 950);
    setTimeout(() => $('a-night')?.remove(), 1700);
  }
  /** Something broke: get out of the way at once. */
  abort() { this.covers = false; this.go(); this.release(); this.stop(); $('a-boot')?.remove(); $('a-night')?.remove(); document.body.classList.remove('opening', 'plain'); open(true); }
  private stop() { clearTimeout(this.timer); removeEventListener('resize', this.resize); this.worker?.postMessage({ do: 'end' } satisfies ToFilm); this.worker?.terminate(); this.worker = null; }

  // ---------- nothing behind the curtain reacts ----------
  private hold = (e: Event) => { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); if (this.all) this.skip(); };
  private keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || (this.all && ['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key))) { e.preventDefault(); this.skip(); }
    if (!['Tab', 'Enter', ' '].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation();
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key) || (e.key === ' ' && !(e.target as Element).closest?.('a,button'))) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  guard() {
    const ask = $('a-boot-sound'); if (ask) { ask.hidden = !wish.on; ask.addEventListener('click', () => startSound()); }
    listen(); whenHeard(() => { ask?.classList.add('done');   /* keeps its place: the rest of this tap must not land on a neighbour */ this.typeAlong(); });
    window.setTimeout(() => { if (this.covers) this.skip(); }, LONGEST);
    open(false); addEventListener('wheel', this.hold, { capture: true, passive: false }); addEventListener('touchmove', this.hold, { capture: true, passive: false }); addEventListener('keydown', this.keys, true);
    $('a-boot-go')?.addEventListener('click', () => this.skip());
  }
  private release() { removeEventListener('wheel', this.hold, true); removeEventListener('touchmove', this.hold, true); removeEventListener('keydown', this.keys, true); }
}
/** The page under the film can't be reached with the keyboard until it is seen. */
const open = (on: boolean) => { for (const e of document.querySelectorAll<HTMLElement>('.g-hud, #g-intro, #a-map')) e.inert = !on; };

/** Where the page puts every line of the title, for the film to draw it in the same place. */
export function layout(): Layout {
  const w = innerWidth, h = innerHeight, phone = matchMedia('(pointer: coarse)').matches || w < 700, density = Math.min(devicePixelRatio || 1, phone ? 2.5 : 2, Math.sqrt((phone ? 2.3e6 : 3.7e6) / (w * h)));
  const words: Word[] = []; let textRight = 0, textBottom = 0;
  for (const e of document.querySelectorAll<HTMLElement>('#g-intro h1 b, #g-intro .g-press, #g-intro .a-role')) {
    const node = e.firstChild; if (!node || node.nodeType !== 3) continue;
    const s = getComputedStyle(e), text = node.textContent ?? '', range = document.createRange(), lines: { text: string; x: number; top: number }[] = [];
    for (const m of text.matchAll(/\S+\s*/g)) {   // a line may wrap on a narrow phone
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].trimEnd().length); const r = range.getBoundingClientRect(), last = lines[lines.length - 1];
      if (last && Math.abs(last.top - r.top) < 2) last.text += m[0]; else lines.push({ text: m[0], x: r.left, top: r.top });
      textRight = Math.max(textRight, r.right); textBottom = Math.max(textBottom, r.bottom);
    }
    const foot = document.createElement('u'); foot.className = 'a-foot'; e.prepend(foot); const base = foot.getBoundingClientRect().bottom; foot.remove();   // stands on the first line
    const sh = /^(rgba?\([^)]+\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/.exec(s.textShadow), caps = s.textTransform === 'uppercase';
    for (const l of lines) words.push({ text: (caps ? l.text.toUpperCase() : l.text).trimEnd(), x: l.x, y: base + l.top - lines[0].top, font: `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, gap: parseFloat(s.letterSpacing) || 0, color: s.color, shadow: sh ? { color: sh[1], x: +sh[2], y: +sh[3], blur: +sh[4] } : null });
  }
  const b = document.querySelector('#g-intro .a-line')?.getBoundingClientRect();
  return { w, h, density, words, bar: b && b.width ? { x: b.left, y: b.top, w: b.width, h: b.height } : null, textRight, textBottom };
}
export const intro = new Intro();
