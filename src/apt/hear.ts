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
export function startSound() {
  letGo(); if (!wish.on || audio.on) return;
  audio.toggle(); const all = onStart; onStart = []; all.forEach((f) => f());
}
/** The sound button: starts sound that is wanted but has not been allowed yet, otherwise switches it. */
export function pressSound() {
  if (wish.on && !audio.on) return startSound();
  letGo(); if (wish.flip() !== audio.on) audio.toggle();
  if (audio.on) { const all = onStart; onStart = []; all.forEach((f) => f()); }
}
/** Some browsers allow sound straight away (for a site you visit often, for example): ask, without playing anything. */
async function allowed(): Promise<boolean> {
  try {
    const c = new AudioContext();
    if (c.state !== 'running') await new Promise<void>((done) => { c.onstatechange = () => done(); setTimeout(done, 400); });
    const yes = c.state === 'running'; void c.close(); return yes;
  } catch { return false; }
}
/** From the very first moment: sound at once where the browser allows it, otherwise with the first click, tap or key. */
export function listen() {
  if (!wish.on) return;
  PRESS.forEach((n) => addEventListener(n, firstTouch, { capture: true, passive: true }));
  void allowed().then((yes) => { if (yes) startSound(); });
}
