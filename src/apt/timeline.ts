import { CatmullRomCurve3, Vector3 } from 'three';
import type { AptAct } from './acts';

/** Where the scroll position is in the tour. `k` runs 0…1 inside each part. */
export type TourPart =
  | { kind: 'door' | 'enter' | 'stand'; k: number }
  | { kind: 'walk' | 'hold'; act: number; k: number };

export interface Tour {
  units: number;
  door: number; doorLen: number;
  enter: number; enterLen: number;
  stand: number; standLen: number;
  segs: { curve: CatmullRomCurve3; len: number; start: number; walk: number }[];
  at(x: number): TourPart;
  /** Scroll unit in the middle of act i's stop. */
  holdAt(i: number): number;
}

export const DOOR = 1, ENTER = 2.4, STAND = 1, HOLD = 1.2;
/** Longer walks (between rooms) get a little more scroll so the pace feels even. */
export const walkUnits = (len: number) => Math.min(1.8, Math.max(0.8, len / 5));

type Route = (from: [number, number], to: [number, number]) => [number, number][];

export function buildTimeline(acts: Pick<AptAct, 'at'>[], chair: Vector3, route: Route): Tour {
  let x = DOOR + ENTER + STAND;
  let from: [number, number] = [chair.x, chair.z + 0.55];
  const segs = acts.map((a) => {
    const pts2 = route(from, a.at).filter((p, i, arr) => i === 0 || Math.hypot(p[0] - arr[i - 1][0], p[1] - arr[i - 1][1]) > 0.05);
    if (pts2.length < 2) pts2.push([a.at[0] + 0.01, a.at[1]]);
    const curve = new CatmullRomCurve3(pts2.map(([px, pz]) => new Vector3(px, 0, pz)), false, 'centripetal', 0.5);
    const len = curve.getLength();
    const seg = { curve, len, start: x, walk: walkUnits(len) };
    x += seg.walk + HOLD;
    from = a.at;
    return seg;
  });
  const units = x;
  return {
    units, door: 0, doorLen: DOOR, enter: DOOR, enterLen: ENTER, stand: DOOR + ENTER, standLen: STAND, segs,
    at(v: number): TourPart {
      if (v < DOOR) return { kind: 'door', k: Math.max(0, v / DOOR) };
      if (v < DOOR + ENTER) return { kind: 'enter', k: (v - DOOR) / ENTER };
      if (v < DOOR + ENTER + STAND) return { kind: 'stand', k: (v - DOOR - ENTER) / STAND };
      for (let i = segs.length - 1; i >= 0; i--) {
        const s = segs[i];
        if (v >= s.start) {
          const local = v - s.start;
          return local < s.walk ? { kind: 'walk', act: i, k: local / s.walk } : { kind: 'hold', act: i, k: Math.min(1, (local - s.walk) / HOLD) };
        }
      }
      return { kind: 'stand', k: 1 };
    },
    holdAt: (i: number) => segs[i].start + segs[i].walk + HOLD * 0.5,
  };
}
