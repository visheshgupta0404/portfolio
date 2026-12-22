import { describe, expect, it } from 'vitest';
import raw from '../public/content.json';
import { DOORS, ROOMS, doorPoints, roomAt, route } from '../src/apt/layout';
import { buildRail, UNIT_S, type Sample } from '../src/apt/rail';
import { buildAptActs } from '../src/apt/acts';
import { parseDetails } from '../src/data/casestudy';
import type { Content } from '../src/data/types';

describe('apartment layout', () => {
  it('rooms tile the floor plan without overlapping centres', () => {
    for (const r of ROOMS) expect(roomAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2)).toBe(r.id);
    expect(roomAt(20, 0)).toBeNull();
  });
  it('every door joins two real rooms (or the outside)', () => {
    for (const d of DOORS) {
      const p = doorPoints(d);
      expect(roomAt(...p.sideA)).toBe(d.a);
      if (d.b !== 'outside') expect(roomAt(...p.sideB)).toBe(d.b);
    }
  });
  it('routes through doors, never through walls', () => {
    const r = route([-7, -4], [7, 4]);            // gaming room → trophy lounge
    expect(r[0]).toEqual([-7, -4]); expect(r.at(-1)).toEqual([7, 4]);
    // consecutive points always share a room (or a doorway)
    for (let i = 1; i < r.length; i++) {
      const mid: [number, number] = [(r[i - 1][0] + r[i][0]) / 2, (r[i - 1][1] + r[i][1]) / 2];
      expect(roomAt(...mid)).not.toBeNull();
    }
    expect(route([-7, -4], [-6, -5])).toHaveLength(2);   // same room: straight line
  });
  it('can reach every room from every room', () => {
    for (const a of ROOMS) for (const b of ROOMS) {
      const r = route([(a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2], [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]);
      expect(r.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('camera rail', () => {
  const content = raw as unknown as Content;
  const acts = buildAptActs(content);
  const rail = buildRail(acts.map((a) => ({ cam: a.cam, look: a.lookAt, at: a.at, steps: a.steps.length })));
  const S = (x: number): Sample => rail.sample(x, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, stage: 0 });
  const H = 0.02, n = Math.floor(rail.units / H);

  it('is one unbroken shot: walking pace, no spins, no jerks', () => {
    let vMax = 0, wMax = 0, jMax = 0, aMax = 0, pv = 0, pw = 0, at = 0;
    for (let i = 1; i <= n; i++) {
      const a = S((i - 1) * H), b = S(i * H), s = H * UNIT_S;
      const v = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / s, w = ((b.yaw - a.yaw) * 180) / Math.PI / s;
      vMax = Math.max(vMax, v); if (Math.abs(w) > wMax) { wMax = Math.abs(w); at = i * H; }
      if (i > 1) { aMax = Math.max(aMax, Math.abs(v - pv) / s); jMax = Math.max(jMax, Math.abs(w - pw) / s); }
      pv = v; pw = w;
    }
    console.info(`rail: ${rail.units.toFixed(1)} units · max ${vMax.toFixed(2)} m/s, ${wMax.toFixed(0)} deg/s at ${at.toFixed(1)} · change ${aMax.toFixed(1)} m/s2, ${jMax.toFixed(0)} deg/s2 · walks ${rail.segs.map((q) => (q.walk * UNIT_S).toFixed(1)).join(' ')} s`);
    expect(vMax).toBeLessThan(2.6);
    expect(wMax).toBeLessThan(95);
    expect(aMax).toBeLessThan(6);
    expect(jMax).toBeLessThan(260);
  });
  it('is just as smooth with the phone framing', () => {
    const r = buildRail(acts.map((a) => ({ cam: a.cam, look: a.lookPhone ?? a.lookAt, at: a.at, steps: a.steps.length })));
    let w = 0, p = r.sample(0, {} as Sample).yaw;
    for (let x = H; x < r.units; x += H) { const y = r.sample(x, {} as Sample).yaw; w = Math.max(w, (Math.abs(y - p) * 180) / Math.PI / (H * UNIT_S)); p = y; }
    expect(w).toBeLessThan(95);
    r.segs.forEach((s, i) => { if (i && !s.sameRoom) expect(s.swap, acts[i].key).toBeGreaterThan(0); });
  });
  it('stays clear of every wall and only crosses them through doors', () => {
    for (let i = 0; i <= n; i++) {
      const p = S(i * H);
      if (p.z > 7.25) continue;
      expect(roomAt(p.x, p.z), `x=${(i * H).toFixed(2)}`).not.toBeNull();
      const door = DOORS.some((d) => (d.axis === 'x' ? Math.abs(p.z - d.at) < 0.6 && Math.abs(p.x - d.c) < d.w / 2 - 0.12 : Math.abs(p.x - d.at) < 0.6 && Math.abs(p.z - d.c) < d.w / 2 - 0.12));
      if (door) continue;
      const r = ROOMS.find((q) => q.id === roomAt(p.x, p.z))!;
      const open = r.id === 'hall' ? Math.min(p.z - r.z0, r.z1 - p.z) : Math.min(p.x - r.x0, r.x1 - p.x, p.z - r.z0, r.z1 - p.z);
      expect(open, `x=${(i * H).toFixed(2)} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBeGreaterThan(0.22);
    }
  });
  it('rests exactly where each step is explained', () => {
    acts.forEach((a, i) => a.steps.forEach((_, s) => {
      const x = rail.stepX(i, s);
      expect(rail.at(x)).toMatchObject({ kind: 'hold', act: i });
      expect(rail.stepAt(x)).toBe(s);
    }));
    expect(rail.at(0).kind).toBe('door');
    expect(rail.at(rail.units)).toMatchObject({ kind: 'hold', act: acts.length - 1 });
  });
  it('moves the host between rooms only while he is out of sight', () => {
    rail.segs.forEach((s, i) => { if (i && !s.sameRoom) expect(s.swap, acts[i].key).toBeGreaterThan(0); });
  });
});

describe('case studies', () => {
  it('parses headings, flow steps, numbers, bullets and pictures as data', () => {
    const [a, b] = parseDetails('## How\n1. Read: takes it in\n2. Write: puts it out\n\n## Result\nIt works.\n\n- 35 | tests\n- plain point\n![pic](/projects/a.webp)');
    expect(a).toEqual({ title: 'How', blocks: [{ t: 'flow', items: [{ name: 'Read', text: 'takes it in' }, { name: 'Write', text: 'puts it out' }] }] });
    expect(b.blocks.map((x) => x.t)).toEqual(['p', 'stats', 'ul', 'img']);
  });
  it('never turns outside pictures or HTML into anything but text', () => {
    const [s] = parseDetails('![x](https://evil.test/a.png)\n<img src=x onerror=alert(1)>');
    expect(s.blocks.every((b) => b.t === 'p')).toBe(true);
    expect(parseDetails('![x](//evil.test/a.png)')[0].blocks[0].t).toBe('p');
  });
  it('every visible project explains problem, build, how it works and result', () => {
    const c = raw as unknown as Content;
    for (const p of c.projects.filter((x) => x.visible !== false)) expect(parseDetails(p.details).length, p.slug).toBeGreaterThanOrEqual(4);
  });
});
