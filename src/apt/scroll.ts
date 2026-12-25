import type { Rail } from './rail';

/**
 * How far the page scrolls for each part of the tour. A step you read gets a full length, exactly as long as it always was.
 * Walking gets less than half of that: once you stop scrolling, the walk goes on by itself anyway.
 */
export const WALK = 0.42;
export interface Way { /** Of the whole tour, in reading steps. */ length: number; /** Tour position → how far down the page. */ to(x: number): number; /** And back. */ from(way: number): number }

export function scrollWay(rail: Pick<Rail, 'segs' | 'units'>): Way {
  const xs = [0], ways = [0];
  const add = (x: number, k: number) => { const i = xs.length - 1; if (x > xs[i]) { ways.push(ways[i] + (x - xs[i]) * k); xs.push(x); } };
  for (const s of rail.segs) { add(s.start, 1); add(s.start + s.walk, WALK); add(s.end, 1); }
  add(rail.units, 1);
  const look = (a: number[], b: number[], v: number) => {
    if (v <= 0) return 0; const n = a.length - 1; if (v >= a[n]) return b[n];
    let i = 1; while (a[i] < v) i++;
    return b[i - 1] + ((v - a[i - 1]) / (a[i] - a[i - 1])) * (b[i] - b[i - 1]);
  };
  return { length: ways[ways.length - 1], to: (x) => look(xs, ways, x), from: (way) => look(ways, xs, way) };
}
