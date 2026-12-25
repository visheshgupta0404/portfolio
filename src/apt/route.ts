import { h } from './card';

/** One part of a guided route. `s`: how long it may take, the way there included. */
export interface Leg { label: string; s: number; go: () => void }
/** Which part it is after `t` seconds, and how far into it (0 to 1). Past the end: null. */
export function legAt(legs: readonly Pick<Leg, 's'>[], t: number): { i: number; k: number } | null {
  let from = 0;
  for (const [i, leg] of legs.entries()) { if (t < from + leg.s) return { i, k: (t - from) / leg.s }; from += leg.s; }
  return null;
}
const clock = (s: number) => `0:${String(Math.max(0, Math.ceil(s))).padStart(2, '0')}`;

/** Recruiter mode: a short route on a timer, with a bar that says where you are and how long is left. Anything the visitor does hands the tour back to them. */
export function createRoute(title: string, onEnd: (done: boolean) => void) {
  let legs: Leg[] = [], i = -1, t = 0, total = 0, fills: HTMLElement[] = [], parts: HTMLElement[] = [], left = '';
  const time = h('span', 'r-t'), list = h('ol', 'r-legs'), quit = h('button', 'g-btn', 'Stop') as HTMLButtonElement; quit.type = 'button';
  const bar = h('section', 'a-route', h('p', 'r-k', h('strong', '', title), time), list, quit); bar.setAttribute('aria-label', title); bar.hidden = true; document.body.append(bar);
  const stop = (done = false) => { if (i < 0) return; i = -1; bar.hidden = true; document.body.classList.remove('routed'); onEnd(done); };
  quit.addEventListener('click', () => stop());
  const mine = (e: Event) => e.target instanceof Node && bar.contains(e.target);
  for (const kind of ['wheel', 'touchmove', 'click', 'keydown'] as const) addEventListener(kind, (e) => {
    if (i < 0 || mine(e) || (e instanceof KeyboardEvent && ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return;
    stop();
  }, { capture: true, passive: true });
  return {
    get on() { return i >= 0; },
    get at() { return i; },
    start(all: Leg[]) {
      if (!all.length) return;
      legs = all; t = 0; i = 0; total = all.reduce((n, l) => n + l.s, 0); fills = all.map(() => h('b', '')); parts = all.map((l, k) => h('li', '', h('i', '', fills[k]), h('span', '', l.label)));
      list.replaceChildren(...parts); parts[0].setAttribute('aria-current', 'step'); bar.hidden = false; document.body.classList.add('routed'); quit.focus({ preventScroll: true }); legs[0].go();
    },
    stop,
    /** Call every frame. The clock only runs while there is something to see. */
    tick(dt: number) {
      if (i < 0) return;
      t += dt; const now = legAt(legs, t);
      if (!now) return stop(true);
      if (now.i !== i) { fills[i].style.transform = 'none'; parts[i].removeAttribute('aria-current'); parts[i].className = 'done'; i = now.i; parts[i].setAttribute('aria-current', 'step'); legs[i].go(); }
      fills[i].style.transform = `scaleX(${now.k.toFixed(3)})`;
      const s = clock(total - t); if (s !== left) time.textContent = left = s;
    },
  };
}
