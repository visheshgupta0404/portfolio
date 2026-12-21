import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DOORS, ROOMS, doorPoints, roomAt, route } from '../src/apt/layout';
import { buildTimeline, DOOR, ENTER, STAND, HOLD, walkUnits } from '../src/apt/timeline';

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

describe('tour timeline', () => {
  const acts = [{ at: [-7.2, -4.4] as [number, number] }, { at: [-1.9, -5.3] as [number, number] }, { at: [7, 5] as [number, number] }];
  const t = buildTimeline(acts, new Vector3(-7.4, 0, -5.55), route);
  it('runs door → enter → stand → walk/hold per act', () => {
    expect(t.at(0.2).kind).toBe('door');
    expect(t.at(DOOR + 0.5).kind).toBe('enter');
    expect(t.at(DOOR + ENTER + 0.5).kind).toBe('stand');
    const h = t.at(t.holdAt(1));
    expect(h).toMatchObject({ kind: 'hold', act: 1 });
    expect(t.at(t.segs[2].start + 0.01)).toMatchObject({ kind: 'walk', act: 2 });
  });
  it('gives longer walks more scroll, within limits', () => {
    expect(walkUnits(1)).toBe(0.8); expect(walkUnits(100)).toBe(1.8);
    expect(t.segs[2].walk).toBeGreaterThan(t.segs[0].walk);
    expect(t.units).toBeCloseTo(t.segs[2].start + t.segs[2].walk + HOLD);
    expect(t.at(t.units).kind).toBe('hold');
    expect(STAND).toBe(1);
  });
});
