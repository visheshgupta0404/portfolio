/**
 * The graphics card can drop out while the tour runs: a new driver, a laptop waking up, a phone that needed the memory.
 * The pictures on the walls were handed over to the card and are not kept, so the page starts again and takes the visitor
 * back to the same place. If the card drops out again right after that, it would do so forever: then the page says so instead.
 */
export interface Spot { /** Stop of the tour ('' = the front door) and step in it. */ key: string; step: number; at: number; /** Already used to come back once. */ used?: boolean }
const KEY = 'back-to', SOON = 90_000;

let store: Storage | null = null; try { store = sessionStorage; } catch { /* storage is blocked: nothing to remember it in */ }
const read = (s: Storage | null, now: number): Spot | null => {
  try { const v = JSON.parse(s?.getItem(KEY) ?? 'null') as Spot | null; return v && typeof v.key === 'string' && Math.abs(now - v.at) < SOON ? v : null; } catch { return null; }
};

/** Remembers the place. `false`: coming back has just been tried, or cannot work here. */
export function leaveFrom(key: string, step: number, now = Date.now(), s = store): boolean {
  if (!s || read(s, now)) return false;
  try { s.setItem(KEY, JSON.stringify({ key, step, at: now } satisfies Spot)); return true; } catch { return false; }
}
/** The place to go back to, once. */
export function comeBack(now = Date.now(), s = store): Spot | null {
  const v = read(s, now); if (!v || v.used) return null;
  s!.setItem(KEY, JSON.stringify({ ...v, used: true })); return v;
}

/** `where`: the place right now. `dark`: covers the empty picture. `give`: it cannot be repaired. */
export function onLost(canvas: HTMLCanvasElement, where: () => { key: string; step: number }, dark: () => void, give: () => void) {
  canvas.addEventListener('webglcontextlost', () => {
    const w = where(); dark();
    // Nobody is looking (a phone drops pictures of pages in the background): start again when they are back.
    const again = () => { if (document.hidden) document.addEventListener('visibilitychange', again, { once: true }); else if (leaveFrom(w.key, w.step)) location.reload(); else give(); };
    setTimeout(again, 700);
  }, { once: true });
}
