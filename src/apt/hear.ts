import { createTourSound, soundWish } from './sound';

/** The one player for the whole page: the opening film and the tour share it, so the music goes on when the film ends. */
export const audio = createTourSound();
// Every visit starts with the sound on; switching it off counts for this visit.
let store: Storage | null = null; try { store = sessionStorage; } catch { /* storage is blocked */ }
export const wish = soundWish(store, !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

const PRESS = ['pointerup', 'touchend', 'click', 'keydown'] as const;
let onStart: (() => void)[] = [];
/** Calls back as soon as there is sound (at once if there already is). */
export const whenHeard = (run: () => void) => { if (audio.on) run(); else onStart.push(run); };
const firstTouch = (e: Event) => {   // the first moment a browser lets a page make sound
  if (e.target instanceof Element && e.target.closest('#g-sound')) return;   // the button speaks for itself
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  startSound();
};
const letGo = () => PRESS.forEach((n) => removeEventListener(n, firstTouch, true));
export function startSound(given?: AudioContext) {
  letGo(); if (!wish.on || audio.on) return;
  audio.toggle(given); const all = onStart; onStart = []; all.forEach((f) => f());
}
/** The sound button: starts sound that is wanted but has not been allowed yet, otherwise switches it. */
export function pressSound() {
  if (wish.on && !audio.on) return startSound();
  letGo(); if (wish.flip() !== audio.on) audio.toggle();
  if (audio.on) { const all = onStart; onStart = []; all.forEach((f) => f()); }
}
/** A tenth of a second of silence, as a sound file. */
const silence = () => {
  const n = 800, v = new DataView(new ArrayBuffer(44 + n)), put = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  put(0, 'RIFF'); v.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); put(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return new Blob([v.buffer], { type: 'audio/wav' });
};
/** Would the browser play something now? Asked with silence: starting the real thing stops the page for a third of a second, and the answer is mostly no. */
async function mayPlay(): Promise<boolean> {
  const rule = (navigator as { getAutoplayPolicy?(kind: string): string }).getAutoplayPolicy?.('audiocontext'); if (rule) return rule === 'allowed';
  const a = new Audio(), url = URL.createObjectURL(silence()); a.src = url;
  try { await a.play(); a.pause(); return true; } catch { return false; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }   // not at once: the browser may still be reading it
}
/** Some browsers allow sound straight away (for a site you visit often, for example): ask, without playing anything. Returns the running player. */
async function allowed(): Promise<AudioContext | null> {
  try {
    if (!(await mayPlay())) return null;
    const c = new AudioContext();
    if (c.state !== 'running') await new Promise<void>((done) => { c.onstatechange = () => done(); setTimeout(done, 400); });
    if (c.state === 'running' && !audio.on) return c;
    void c.close(); return null;
  } catch { return null; }
}
/** From the very first moment: sound at once where the browser allows it, otherwise with the first click, tap or key. */
export function listen() {
  if (!wish.on) return;
  PRESS.forEach((n) => addEventListener(n, firstTouch, { capture: true, passive: true }));
  void allowed().then((player) => { if (player) startSound(player); });
}
