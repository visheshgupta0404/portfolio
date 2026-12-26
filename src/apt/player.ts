import type { Rail } from './rail';
import type { Way } from './scroll';
import { UNIT_S } from './rail';
import { typing } from '../ui/focus';

/**
 * Moves the tour position. Three ways, one motion model (a spring with a walking-speed limit), so
 * switching between them is never visible:
 *  - manual: follows the page scroll. If you stop between two rooms it walks on to the next stop.
 *  - glide:  walks to one place (into the next room).
 *  - direct: goes straight to a step or exhibit in this room, never through the ones in between.
 *  - play:   plays the whole tour like a video, waiting at each step long enough to read it.
 */
export interface PlayerHooks {
  /** Seconds to wait on step s of stop i while playing. */
  dwell(i: number, s: number): number;
  onPlay(on: boolean): void;
  /** The position has just moved to x inside the room: blend the picture over from where it was. */
  direct(x: number): void;
  /** Are these two stops in the same room? */
  sameRoom(i: number, j: number): boolean;
  /** Dip to black, run the callback while black (once the room of stop i is ready), come back. */
  cut(run: () => void, i?: number): void;
  /** He is still talking there: the self-playing tour waits. */
  busy?(i: number, s: number): boolean;
  /** Is the room of this stop ready to be seen? */
  ready(i: number): boolean;
  reduced: boolean;
}
export function createPlayer(rail: Rail, way: Way, hooks: PlayerHooks) {
  let x = 0, v = 0, target = 0, gliding = false, playing = false, rate = 1, wait = 0, idle = 0, dir = 1, touching = false, resting = false, held = false;
  let slip = 0;   // the page has scrolled this far ahead of the picture
  let bar = false;   // the scroll bar is being dragged
  const max = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const fromScroll = () => way.from(Math.min(1, scrollY / max()) * way.length - slip);
  const toScroll = () => { slip = 0; scrollTo({ top: (way.to(x) / way.length) * max(), behavior: 'instant' }); };
  const cur = () => rail.at(x);

  const pause = () => { if (playing) { playing = false; rate = 1; hooks.onPlay(false); } };   // a stopped speedrun goes on at normal speed
  /** The visitor scrolled: hand over at once, from exactly where the picture is. */
  const manual = () => { pause(); if (gliding) { gliding = false; target = x; } idle = 0; resting = false; bar = false; };
  addEventListener('wheel', manual, { passive: true });
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  addEventListener('touchmove', manual, { passive: true });
  addEventListener('touchend', () => { touching = false; idle = 0; }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.clientX >= document.documentElement.clientWidth) { manual(); bar = true; } });
  addEventListener('keydown', (e) => { if (['PageDown', 'PageUp', 'ArrowUp', 'ArrowDown'].includes(e.key) && !typing(e)) manual(); });
  addEventListener('scroll', () => { idle = 0; }, { passive: true });

  const read = () => { const p = cur(); return p.kind === 'hold' ? hooks.dwell(p.act, rail.stepAt(x)) / rate : 0.1; };
  const jump = (to: number) => { x = target = to; v = 0; gliding = false; resting = true; wait = read(); toScroll(); };
  addEventListener('resize', () => requestAnimationFrame(toScroll));
  const glide = (to: number) => { if (hooks.reduced) return jump(to); target = to; gliding = true; resting = false; };
  const direct = (to: number) => { hooks.direct(to); jump(to); };
  /**
   * Go to a step. In this room: straight there. The next room: walk. Further away: cut, like a video edit.
   * `stroll` is for the self-playing tour, which goes through everything in order at walking pace.
   */
  const go = (i: number, s = 0, stroll = false) => {
    const to = rail.stepX(i, s), p = cur(), here = p.kind === 'door' ? -1 : p.act, last = here >= 0 ? rail.segs[here].steps - 1 : 0;
    wait = 0;
    if (hooks.reduced) return hooks.ready(i) ? jump(to) : hooks.cut(() => jump(to), i);
    if (stroll && i - here <= 1 && i >= here) return glide(to);
    if (here >= 0 && hooks.sameRoom(here, i) && (p.kind === 'hold' || rail.segs[here].sameRoom)) return direct(to);
    if (i === here || (i === here + 1 && (here < 0 || (p.kind === 'hold' && rail.stepAt(x) === last)))) return glide(to);
    if (i === here + 1 && p.kind === 'hold') { direct(rail.segs[i].start); return glide(to); }   // skip the steps not asked for
    gliding = false; wait = 99; hooks.cut(() => jump(to), i);
  };
  /** Next step, or on to the next stop. */
  const next = (stroll = false) => {
    const p = cur();
    if (p.kind === 'door') return go(0);
    if (p.kind === 'walk') return glide(rail.stepX(p.act, 0));
    const s = rail.stepAt(x);
    if (s < rail.segs[p.act].steps - 1) go(p.act, s + 1, stroll); else if (p.act < rail.segs.length - 1) go(p.act + 1, 0, stroll);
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
  const begin = () => { playing = true; wait = 0; hooks.onPlay(true); if (cur().kind !== 'hold') next(true); else wait = 0.8; };

  /** `lo`, `hi`: as far as the rooms are ready. */
  const tick = (dt: number, lo = 0, hi = Infinity) => {
    const before = cur(), byHand = !gliding && !playing && !resting;
    if (byHand) {
      if (slip && idle > 0.2 && !touching) toScroll();
      const t = fromScroll();
      if (Math.abs(t - target) > 1e-4) { dir = t > target ? 1 : -1; target = t; }
      idle = touching ? 0 : idle + dt;
      // Never leave anyone stranded in a corridor: walk on to a stop.
      const p = cur();
      if (idle > 0.35 && !hooks.reduced) {
        const q = rail.at(target), to = q.kind === 'door' ? -1 : q.act;
        if (bar && Math.abs(to - (p.kind === 'door' ? -1 : p.act)) > 1) { bar = false; if (to < 0) hooks.cut(() => jump(0)); else go(to, q.kind === 'hold' ? rail.stepAt(target) : 0); }   // dropped somewhere else in the tour: straight there
        else if (p.kind === 'walk') { if (dir > 0 || p.act === 0) glide(dir > 0 ? rail.stepX(p.act, 0) : 0); else glide(rail.stepX(p.act - 1, 99)); }
        else if (p.kind === 'door' && p.k > 0.25 && dir > 0) glide(rail.stepX(0, 0));
      }
    }
    if (hooks.reduced) { x = target; v = 0; }
    else {
      // Speed limit: a walking pace; more if you scrolled far ahead, so it always catches up.
      const far = Math.abs(target - x), lim = (rate * (playing ? 1.55 : gliding ? 1.6 : 1.9 + Math.max(0, far - 2) * 1.4)) / UNIT_S;
      const w = gliding || playing ? 2.6 : 5.5, acc = playing ? 1.7 * rate : gliding ? 1.8 : 7;   // a walk you asked for is brisker than the self-playing tour
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        let a = (target - x) * w * w - 2 * w * v;
        if (a * v >= 0) a = Math.max(-acc, Math.min(acc, a));   // speeding up is gentle; slowing down is the spring's job
        v += a * h; v = Math.max(-lim, Math.min(lim, v)); x += v * h;
      }
      x = Math.min(rail.units, Math.max(0, x));
    }
    // You scrolled faster than anyone walks: start with the first thing to read in this room, not somewhere in the middle, and not on the way out of it.
    if (byHand && !gliding && before.kind === 'walk') {
      const p = cur(), q = rail.at(target);
      if (p.kind === 'hold' && ((q.kind === 'hold' && q.act === p.act) || (q.kind === 'walk' && q.act === p.act + (dir > 0 ? 1 : 0)))) {
        const first = rail.stepX(p.act, dir > 0 ? 0 : 99);
        if ((target - first) * dir > 0.3) { slip += way.to(target) - way.to(first); target = first; }
      }
    }
    held = (x > hi && target > hi) || (x < lo && target < lo);   // the walk goes on by itself as soon as the way is free
    if (held) { x = x > hi ? hi : lo; v = 0; if (playing) wait = Math.max(wait, 0.1); }
    const there = Math.abs(target - x) < 0.012 && Math.abs(v) < 0.02;
    if (gliding || playing) { if (!there) toScroll(); }
    // The self-playing tour starts counting reading time while the picture is still settling: the text is up already.
    const arrived = there || (playing && Math.abs(target - x) < 0.14 && Math.abs(v) < 0.4);
    if (gliding && arrived) { gliding = false; toScroll(); resting = true; wait = read(); }
    if (playing && !gliding) {
      wait -= dt;
      if (wait <= 0) {
        const p = cur();
        if (p.kind === 'hold' && hooks.busy?.(p.act, rail.stepAt(x))) wait = 0.3;
        else if (p.kind === 'hold' && p.act === rail.segs.length - 1 && rail.stepAt(x) >= rail.segs[p.act].steps - 1) pause(); else next(true);
      }
    }
    return x;
  };
  return {
    tick, go, next, prev, play, pause, jump,
    toggle: () => (playing ? pause() : play()),
    top: () => hooks.cut(() => jump(0)),
    /** Straight to a stop, also from the front door: no walk. */
    cutTo: (i: number, s = 0) => { gliding = false; wait = 99; hooks.cut(() => jump(rail.stepX(i, s)), i); },
    get playing() { return playing; }, get x() { return x; }, get rate() { return rate; }, get moving() { return Math.abs(v) > 0.02; }, get held() { return held; },
    /** Speed control for "fast tour". */
    fast: () => play(2),
  };
}
