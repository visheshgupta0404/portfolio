import { beforeEach, describe, expect, it, vi } from 'vitest';
import raw from '../public/content.json';
import { buildAptActs } from '../src/apt/acts';
import { frameStops } from '../src/apt/fit';
import { createPlayer } from '../src/apt/player';
import { buildRail } from '../src/apt/rail';
import { scrollWay } from '../src/apt/scroll';
import type { Content } from '../src/data/types';

const acts = buildAptActs(raw as unknown as Content), VIEW = 730, UNIT = 438;
const rail = buildRail(frameStops(acts, 1536, VIEW)), way = scrollWay(rail);

describe('the page is shorter, the reading is not', () => {
  it('scrolls about 30 % less in all', () => {
    const before = rail.units * UNIT + VIEW, now = way.length * UNIT + VIEW;
    expect(now / before).toBeGreaterThan(0.6); expect(now / before).toBeLessThan(0.75);
  });
  it('gives every step to read the same length as ever', () => {
    rail.segs.forEach((s, i) => { for (let k = 1; k < s.steps; k++) expect(way.to(rail.stepX(i, k)) - way.to(rail.stepX(i, k - 1))).toBeCloseTo(rail.stepX(i, k) - rail.stepX(i, k - 1), 5); });
  });
  it('leads back to the same place', () => {
    let last = -1; for (let x = 0; x <= rail.units; x += 0.13) { const w = way.to(x); expect(w).toBeGreaterThan(last); last = w; expect(way.from(w)).toBeCloseTo(x, 6); }
    expect(way.from(way.length)).toBe(rail.units); expect(way.from(-1)).toBe(0); expect(way.from(way.length + 5)).toBe(rail.units);
  });
});

describe('scrolling through the tour by hand', () => {
  type Hand = Record<string, ((e: unknown) => void)[]>;
  let on: Hand, page: { scrollY: number };
  const height = way.length * UNIT + VIEW, max = height - VIEW;
  const fire = (name: string, e: unknown = {}) => on[name]?.forEach((f) => f(e));
  const make = (reduced = false) => createPlayer(rail, way, { dwell: () => 3, onPlay: () => {}, direct: () => {}, sameRoom: (i, j) => acts[i].room === acts[j].room, cut: (run) => run(), ready: () => true, reduced });
  /** `speed`: pixels a second, for `s` seconds. */
  const scroll = (p: ReturnType<typeof make>, speed: number, s: number) => { for (let t = 0; t < s; t += 1 / 60) { page.scrollY = Math.min(max, Math.max(0, page.scrollY + speed / 60)); fire('wheel'); fire('scroll'); p.tick(1 / 60); } };
  const wait = (p: ReturnType<typeof make>, s: number) => { for (let t = 0; t < s; t += 1 / 60) p.tick(1 / 60); };
  beforeEach(() => {
    on = {}; page = { scrollY: 0 };
    vi.stubGlobal('document', { documentElement: { scrollHeight: height, clientWidth: 1520 } }); vi.stubGlobal('innerHeight', VIEW); vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('addEventListener', (n: string, f: (e: unknown) => void) => { (on[n] ??= []).push(f); }); vi.stubGlobal('requestAnimationFrame', (f: () => void) => f());
    Object.defineProperty(globalThis, 'scrollY', { configurable: true, get: () => page.scrollY }); vi.stubGlobal('scrollTo', (o: { top: number }) => { page.scrollY = o.top; });
  });
  const spot = (p: ReturnType<typeof make>) => { const q = rail.at(p.x); return `${acts[(q as { act?: number }).act ?? 0].key} ${q.kind === 'hold' ? rail.stepAt(p.x) : q.kind}`; };

  it('goes on at normal speed after a stopped speedrun', () => {
    const p = make(); p.jump(rail.stepX(2, 0)); p.fast(); expect(p.rate).toBe(2); p.pause(); p.toggle(); expect(p.playing).toBe(true); expect(p.rate).toBe(1);
  });

  it('walks on to the next stop when you stop half way', () => {
    const p = make(); p.jump(rail.stepX(0, 2)); scroll(p, 500, 1.4); expect(rail.at(p.x).kind).toBe('walk'); wait(p, 8); expect(spot(p)).toBe('skills 0');
    expect(page.scrollY / max).toBeCloseTo(way.to(p.x) / way.length, 3);
  });
  it('starts with the first text of a room, however fast you scrolled there', () => {
    for (const speed of [350, 600, 900]) {
      const p = make(); p.jump(rail.stepX(0, 2)); let n = 0; while (rail.at(p.x).kind !== 'hold' || spot(p).startsWith('prologue')) { scroll(p, speed, 1 / 60); if (++n > 900 || (rail.at(p.x) as { act: number }).act > 1) break; }
      wait(p, 3); expect(spot(p), `${speed} px/s`).toBe('skills 0');
      scroll(p, 300, (UNIT * 1.05) / 300); wait(p, 2); expect(spot(p), `${speed} px/s, one step on`).toBe('skills 1');
    }
  });
  it('goes back the same way', () => {
    for (const speed of [350, 600, 900]) {
      const p = make(); p.jump(rail.stepX(1, 0)); let n = 0; while (!spot(p).startsWith('prologue') || rail.at(p.x).kind !== 'hold') { scroll(p, -speed, 1 / 60); if (++n > 900) break; }
      wait(p, 3); expect(spot(p), `${speed} px/s`).toBe('prologue 2');
    }
  });
  it('stops in every room on the way, at any of these speeds', () => {
    for (let i = 1; i < acts.length - 1; i++) for (const speed of [400, 700]) {
      const p = make(); p.jump(rail.stepX(i, 99)); let n = 0; while (rail.at(p.x).kind !== 'hold' || (rail.at(p.x) as { act: number }).act === i) { scroll(p, speed, 1 / 60); if (++n > 1500) break; }
      wait(p, 3); expect(spot(p), `${speed} px/s from ${acts[i].key}`).toBe(`${acts[i + 1].key} 0`);
    }
  });
  it('goes where you drop the scroll bar, also at both ends', () => {
    const p = make(); fire('pointerdown', { clientX: 1530 }); page.scrollY = max; fire('scroll'); wait(p, 2); expect(spot(p)).toBe('player2 0');
    fire('pointerdown', { clientX: 1530 }); page.scrollY = (way.to(rail.stepX(1, 1)) / way.length) * max; fire('scroll'); wait(p, 2); expect(spot(p)).toBe('skills 1');
    fire('pointerdown', { clientX: 1530 }); page.scrollY = 0; fire('scroll'); wait(p, 30); expect(p.x).toBeCloseTo(0, 1);
  });
});
