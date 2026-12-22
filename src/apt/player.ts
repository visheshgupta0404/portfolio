import type { Rail } from './rail';
import { UNIT_S } from './rail';

/**
 * Moves the tour position. Three ways, one motion model (a spring with a walking-speed limit), so
 * switching between them is never visible:
 *  - manual: follows the page scroll. If you stop between two rooms it walks on to the next stop.
 *  - glide:  walks to one place (buttons, keys, the next step).
 *  - play:   plays the whole tour like a video, waiting at each step long enough to read it.
 */
export interface PlayerHooks {
  /** Seconds to wait on step s of stop i while playing. */
  dwell(i: number, s: number): number;
  onPlay(on: boolean): void;
  /** Dip to black, run the callback while black, come back. */
  cut(run: () => void): void;
  reduced: boolean;
}
export function createPlayer(rail: Rail, hooks: PlayerHooks) {
  let x = 0, v = 0, target = 0, gliding = false, playing = false, rate = 1, wait = 0, idle = 0, dir = 1, touching = false, resting = false;
  const max = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const fromScroll = () => Math.min(1, scrollY / max()) * rail.units;
  const toScroll = () => scrollTo({ top: (x / rail.units) * max(), behavior: 'instant' });
  const cur = () => rail.at(x);

  const pause = () => { if (playing) { playing = false; hooks.onPlay(false); } };
  /** The visitor scrolled: hand over at once, from exactly where the picture is. */
  const manual = () => { pause(); if (gliding) { gliding = false; target = x; } idle = 0; resting = false; };
  addEventListener('wheel', manual, { passive: true });
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  addEventListener('touchmove', manual, { passive: true });
  addEventListener('touchend', () => { touching = false; idle = 0; }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.clientX >= document.documentElement.clientWidth) manual(); });
  addEventListener('keydown', (e) => { if (['PageDown', 'PageUp', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key) && !(e.target instanceof HTMLInputElement)) manual(); });
  addEventListener('scroll', () => { idle = 0; }, { passive: true });

  const read = () => { const p = cur(); return p.kind === 'hold' ? hooks.dwell(p.act, rail.stepAt(x)) / rate : 0.1; };
  const jump = (to: number) => { x = target = to; v = 0; gliding = false; resting = true; wait = read(); toScroll(); };
  addEventListener('resize', () => requestAnimationFrame(toScroll));
  const glide = (to: number) => { if (hooks.reduced) return jump(to); target = to; gliding = true; resting = false; };
  /** Go to a step: walk there if it is close, cut like a video edit if it is rooms away. */
  const go = (i: number, s = 0) => {
    const to = rail.stepX(i, s), p = cur(), here = p.kind === 'door' ? -1 : p.act;
    wait = 0;
    if (Math.abs(i - here) <= 1 || hooks.reduced) glide(to); else { gliding = false; wait = 99; hooks.cut(() => jump(to)); }
  };
  /** Next step, or on to the next stop. */
  const next = () => {
    const p = cur();
    if (p.kind === 'door') return go(0);
    if (p.kind === 'walk') return go(p.act);
    const s = rail.stepAt(x);
    if (s < rail.segs[p.act].steps - 1) go(p.act, s + 1); else if (p.act < rail.segs.length - 1) go(p.act + 1);
  };
  const prev = () => {
    const p = cur();
    if (p.kind === 'door') return;
    const s = p.kind === 'hold' ? rail.stepAt(x) : 0;
    if (p.kind === 'hold' && s > 0) go(p.act, s - 1); else if (p.act > 0) go(p.act - 1, rail.segs[p.act - 1].steps - 1); else glide(0);
  };
  const play = (r = 1) => {
    rate = r;
    const p = cur();
    if (p.kind === 'hold' && p.act === rail.segs.length - 1 && rail.stepAt(x) === rail.segs[p.act].steps - 1) { hooks.cut(() => { jump(0); begin(); }); return; }
    begin();
  };
  const begin = () => { playing = true; wait = 0; hooks.onPlay(true); if (cur().kind !== 'hold') next(); else wait = 0.8; };

  const tick = (dt: number) => {
    if (!gliding && !playing && !resting) {
      const t = fromScroll();
      if (Math.abs(t - target) > 1e-4) { dir = t > target ? 1 : -1; target = t; }
      idle = touching ? 0 : idle + dt;
      // Never leave anyone stranded in a corridor: walk on to a stop.
      const p = cur();
      if (idle > 0.35 && !hooks.reduced) {
        if (p.kind === 'walk') { if (dir > 0 || p.act === 0) glide(dir > 0 ? rail.stepX(p.act, 0) : 0); else glide(rail.stepX(p.act - 1, 99)); }
        else if (p.kind === 'door' && p.k > 0.25 && dir > 0) glide(rail.stepX(0, 0));
      }
    }
    if (hooks.reduced) { x = target; v = 0; }
    else {
      // Speed limit: a walking pace; more if you scrolled far ahead, so it always catches up.
      const far = Math.abs(target - x), lim = (rate * (gliding || playing ? 1.15 : 1.9 + Math.max(0, far - 2) * 1.4)) / UNIT_S;
      const w = gliding || playing ? 2.6 : 5.5, acc = gliding || playing ? 1.1 * rate : 7;
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        let a = (target - x) * w * w - 2 * w * v;
        if (a * v >= 0) a = Math.max(-acc, Math.min(acc, a));   // speeding up is gentle; slowing down is the spring's job
        v += a * h; v = Math.max(-lim, Math.min(lim, v)); x += v * h;
      }
      x = Math.min(rail.units, Math.max(0, x));
    }
    const there = Math.abs(target - x) < 0.012 && Math.abs(v) < 0.02;
    if (gliding || playing) { if (!there) toScroll(); }
    if (gliding && there) { gliding = false; toScroll(); resting = true; wait = read(); }
    if (playing && !gliding) {
      wait -= dt;
      if (wait <= 0) {
        const p = cur();
        if (p.kind === 'hold' && p.act === rail.segs.length - 1 && rail.stepAt(x) >= rail.segs[p.act].steps - 1) pause(); else next();
      }
    }
    return x;
  };
  return {
    tick, go, next, prev, play, pause, jump,
    toggle: () => (playing ? pause() : play(rate)),
    top: () => hooks.cut(() => jump(0)),
    get playing() { return playing; }, get x() { return x; }, get rate() { return rate; }, get moving() { return Math.abs(v) > 0.02; },
    /** Speed control for "fast tour". */
    fast: () => play(2),
  };
}
