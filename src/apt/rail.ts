import { CatmullRomCurve3, Vector3 } from 'three';
import { DOORS, ROOMS, roomAt, route } from './layout';

/**
 * The camera rail. The whole tour is one uncut shot, like a home-tour video: every position and
 * viewing angle is worked out once, smoothed as a whole, and then only looked up. Nothing chases
 * anything at run time, so the picture can't jerk, overshoot or cut through a wall.
 *
 * x is the tour position in "units". One unit is about 1.6 s of walking or one step at a stop.
 */
export type V3 = [number, number, number];
export interface Stop { cam: V3; look: V3; at: [number, number]; steps: number; push?: number; /** Something worth a look on the way in (x, z). */ glance?: [number, number]; /** One of the steps in between looks at something else in the room. */ turn?: { step: number; look: V3 } }
export type TourPart = { kind: 'door'; k: number } | { kind: 'walk' | 'hold'; act: number; k: number };
export interface Seg { start: number; walk: number; hold: number; end: number; steps: number; sameRoom: boolean; swap: number; path: Vector3[]; meters: number }

export interface Rail {
  units: number;
  segs: Seg[];
  at(x: number): TourPart;
  /** Which explanation step shows at x (only meaningful while holding). */
  stepAt(x: number): number;
  /** Where to rest to read step s of stop i. */
  stepX(i: number, s: number): number;
  sample(x: number, out: Sample): Sample;
}
export interface Sample { x: number; y: number; z: number; yaw: number; pitch: number; stage: number }

export const DOOR = 0.9, STEP = 1, UNIT_S = 1.6, EYE = 1.6;
const PUSH = 0.3;              // slow push-in during a stop, so the picture is never frozen
const DX = 0.02;               // table resolution in units
const WALK_MPS = 1.55, TURN_DPS = 66;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const mixA = (a: number, b: number, k: number) => a + wrap(b - a) * k;
const smooth = (k: number, a = 0, b = 1) => { const t = Math.min(1, Math.max(0, (k - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ease in, cruise at a steady walking pace, ease out. */
export const cruise = (k: number, a = 0.2) => {
  const v = 1 / (1 - a);
  if (k <= 0) return 0; if (k >= 1) return 1;
  return k < a ? (v * k * k) / (2 * a) : k > 1 - a ? 1 - (v * (1 - k) * (1 - k)) / (2 * a) : v * (k - a / 2);
};
/** yaw 0 looks along +z. */
export const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(tx - fx, tz - fz);

/** Can the camera see a standing person at p? Used to move the host between rooms only while he is out of sight. */
export function canSee(cam: { x: number; z: number; yaw: number }, p: [number, number], halfFov = 1.0): boolean {
  const d = Math.hypot(p[0] - cam.x, p[1] - cam.z);
  if (d > 0.6 && Math.abs(wrap(yawTo(cam.x, cam.z, p[0], p[1]) - cam.yaw)) > halfFov + Math.atan2(0.45, d)) return false;
  // walls between them block the view, except through a doorway
  const lines: { axis: 'x' | 'z'; at: number }[] = [{ axis: 'x', at: -1.25 }, { axis: 'x', at: 1.25 }, { axis: 'z', at: -3.5 }, { axis: 'z', at: 3.5 }];
  for (const l of lines) {
    const a = l.axis === 'x' ? cam.z : cam.x, b = l.axis === 'x' ? p[1] : p[0];
    if ((a - l.at) * (b - l.at) >= 0) continue;
    const t = (l.at - a) / (b - a), c = l.axis === 'x' ? cam.x + (p[0] - cam.x) * t : cam.z + (p[1] - cam.z) * t;
    if (l.axis === 'z' && Math.abs(c) < 1.25) continue;   // the hallway has no walls across it
    if (!DOORS.some((q) => q.axis === l.axis && q.at === l.at && Math.abs(c - q.c) < q.w / 2 + 0.35)) return false;
  }
  return true;
}

/** Gaussian blur over a table (edges repeat). */
function blur(a: Float64Array<ArrayBuffer>, sigma: number): Float64Array<ArrayBuffer> {
  const r = Math.ceil(sigma * 3), w: number[] = []; let sum = 0;
  for (let i = -r; i <= r; i++) { const g = Math.exp(-(i * i) / (2 * sigma * sigma)); w.push(g); sum += g; }
  const out = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) { let s = 0; for (let j = -r; j <= r; j++) s += a[Math.min(a.length - 1, Math.max(0, i + j))] * w[j + r]; out[i] = s / sum; }
  return out;
}

/** `side`: how far to the left and right the window can see, in radians. */
export function buildRail(stops: Stop[], side = 1): Rail {
  const pushed = (s: Stop): [number, number] => { const d = Math.hypot(s.look[0] - s.cam[0], s.look[2] - s.cam[2]) || 1, m = (s.push ?? PUSH) / d; return [s.cam[0] + (s.look[0] - s.cam[0]) * m, s.cam[2] + (s.look[2] - s.cam[2]) * m]; };
  const OUT0 = -13.85, OUT1 = -12.65, IN = Math.PI / 2;   // outside the front door, looking down the hallway

  // ---- one path per stop, through the doors ----
  let x = DOOR;
  const legs = stops.map((s, i) => {
    const to: [number, number] = [s.cam[0], s.cam[2]];
    const first = i === 0;
    const from = first ? ([OUT1, 0] as [number, number]) : pushed(stops[i - 1]);
    const pts = first
      // front door → a few steps down the hallway → left into the first room
      ? [from, [-11.2, 0], [-10.5, 0], [-9.6, 0.05], [-8.3, 0.12], [-7.35, -0.35], ...route([-7, -0.6], to).slice(2)] as [number, number][]
      : route(from, to);
    const uniq = pts.filter((p, j) => j === 0 || Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) > 0.08);
    if (uniq.length < 2) uniq.push([to[0] + 0.02, to[1]]);
    const curve = new CatmullRomCurve3(uniq.map(([a, b]) => new Vector3(a, 0, b)), false, 'centripetal');
    curve.arcLengthDivisions = 400;
    const len = curve.getLength();
    const sameRoom = !first && roomAt(...from) === roomAt(...to);
    // where the path goes through its first and last doorway (0…1 along it)
    const doors: number[] = [];
    if (!sameRoom) for (let j = 1, prev = roomAt(uniq[0][0], uniq[0][1]); j <= 400; j++) { const p = curve.getPointAt(j / 400), r = roomAt(p.x, p.z); if (r && r !== prev) { doors.push(j / 400); prev = r; } }
    const look0 = first ? IN : yawTo(from[0], from[1], stops[i - 1].look[0], stops[i - 1].look[2]);
    const look1 = yawTo(to[0], to[1], s.look[0], s.look[2]);
    // Leaving a room you face away from the door of: back out of it like a camera operator, don't spin twice.
    const uDoor = doors[0] ?? 0, a = curve.getPointAt(uDoor * 0.5), b = curve.getPointAt(Math.min(1, uDoor + 3.2 / len));
    const doorP = curve.getPointAt(uDoor);
    const leave = Math.abs(wrap(yawTo(from[0], from[1], a.x, a.z) - look0)), after = Math.abs(wrap(yawTo(doorP.x, doorP.z, b.x, b.z) - look0));
    const backOut = !first && !sameRoom && leave > 2.0 && after < 2.0;
    return { s, i, first, curve, len, sameRoom, doors, look0, look1, backOut, uDoor };
  });

  const rawYaw = (l: (typeof legs)[number], u: number): number => {
    const p = l.curve.getPointAt(u), s = l.s;
    if (l.sameRoom) {
      const q = stops[l.i - 1], k = smooth(u);
      return yawTo(p.x, p.z, q.look[0] + (s.look[0] - q.look[0]) * k, q.look[2] + (s.look[2] - q.look[2]) * k);
    }
    // Backing out: aim for the corridor beyond the door, so the pan only ever goes the short way round.
    const q0 = l.backOut ? Math.max(u, Math.min(1, l.uDoor + 1.7 / l.len)) : u, from = l.curve.getPointAt(q0);
    const ahead = l.curve.getPointAt(Math.min(1, q0 + 1.5 / l.len));
    const dir = Math.hypot(ahead.x - from.x, ahead.z - from.z) > 0.05 ? yawTo(from.x, from.z, ahead.x, ahead.z) : l.look1;
    const d = u * l.len;
    const out = l.backOut ? smooth(d, l.uDoor * l.len - 0.2, l.uDoor * l.len + 1.5) : l.first ? 1 : smooth(d, 0, 1.8);
    const inn = smooth(u, l.doors.at(-1)! - 0.5 / l.len, Math.min(1, l.doors.at(-1)! + 1.9 / l.len));
    const yaw = mixA(mixA(l.look0, dir, out), yawTo(p.x, p.z, s.look[0], s.look[2]), inn);
    if (!s.glance) return yaw;
    const u0 = l.doors.at(-1)!, g = smooth(u, u0 + (1 - u0) * 0.22, u0 + (1 - u0) * 0.66) * (1 - smooth(u, u0 + (1 - u0) * 0.68, 1));   // once past the open door
    return mixA(yaw, yawTo(p.x, p.z, ...s.glance), g * 0.85);
  };

  // ---- time budget: distance plus turning, so every walk feels the same speed ----
  const along: ((k: number) => number)[] = [];
  const segs: Seg[] = legs.map((l) => {
    const M = 240, cost = new Float64Array(M);
    for (let j = 0, prev = rawYaw(l, 0); j < M; j++) { const y = rawYaw(l, (j + 1) / M); cost[j] = Math.hypot(l.len / M / Math.min(2.2, WALK_MPS + l.len * 0.045), (Math.abs(wrap(y - prev)) * 180) / Math.PI / TURN_DPS); prev = y; }
    const even = blur(cost, M * 0.03), acc = [0];
    for (let j = 0; j < M; j++) acc.push(acc[j] + even[j]);
    const total = acc[M], secs = Math.max(2.4, total / 0.8);
    // time → distance: slows through corners instead of whipping round them
    along.push((k) => {
      const c = cruise(k) * total; let lo = 0, hi = M;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m] <= c) lo = m; else hi = m; }
      return Math.min(1, (lo + (c - acc[lo]) / (acc[hi] - acc[lo] || 1)) / M);
    });
    const walk = secs / UNIT_S, hold = l.s.steps * STEP + 0.25;
    const seg: Seg = { start: x, walk, hold, end: x + walk + hold, steps: l.s.steps, sameRoom: l.sameRoom, swap: 0.5, path: [], meters: l.len };
    for (let j = 0; j <= 60; j++) seg.path.push(l.curve.getPointAt(j / 60));
    x = seg.end;
    return seg;
  });
  const units = x;
  const at = (v: number): TourPart => {
    if (v < DOOR) return { kind: 'door', k: Math.max(0, v / DOOR) };
    for (let i = segs.length - 1; i >= 0; i--) if (v >= segs[i].start) {
      const s = segs[i], local = v - s.start;
      return local < s.walk ? { kind: 'walk', act: i, k: local / s.walk } : { kind: 'hold', act: i, k: Math.min(1, (local - s.walk) / s.hold) };
    }
    return { kind: 'door', k: 1 };
  };

  // ---- bake the table ----
  const N = Math.ceil(units / DX) + 2;
  const T = { x: new Float64Array(N), y: new Float64Array(N), z: new Float64Array(N), yaw: new Float64Array(N), pitch: new Float64Array(N), stage: new Float64Array(N) };
  const pitchTo = (px: number, py: number, pz: number, t: V3) => Math.atan2(t[1] - py, Math.hypot(t[0] - px, t[2] - pz));
  let last = IN;
  for (let n = 0; n < N; n++) {
    const part = at(n * DX);
    let px: number, pz: number, py = EYE, yaw: number, pitch = -0.03, stage = 0;
    if (part.kind === 'door') { px = OUT0 + (OUT1 - OUT0) * smooth(part.k); pz = 0; yaw = IN; }
    else {
      const l = legs[part.act], s = l.s;
      if (part.kind === 'walk') {
        const u = along[part.act](part.k), p = l.curve.getPointAt(u); px = p.x; pz = p.z; yaw = rawYaw(l, u);
        const p0 = l.first ? -0.03 : pitchTo(...pushedV(stops[l.i - 1]), stops[l.i - 1].look), p1 = pitchTo(px, EYE, pz, s.look);
        py = (l.first ? EYE : stops[l.i - 1].cam[1]) * (1 - smooth(u)) + s.cam[1] * smooth(u);
        pitch = l.sameRoom ? p0 + (p1 - p0) * smooth(u) : p0 * (1 - smooth(u, 0, 0.25)) - 0.03 * smooth(u, 0, 0.25) * (1 - smooth(u, 0.72, 1)) + p1 * smooth(u, 0.72, 1);
        stage = l.sameRoom ? 1 : Math.max(l.first ? 0 : 1 - smooth(part.k, 0, 0.18), smooth(part.k, 0.74, 1));
      } else {
        const [ex, ez] = pushed(s), k = smooth(part.k);
        px = s.cam[0] + (ex - s.cam[0]) * k; pz = s.cam[2] + (ez - s.cam[2]) * k; py = s.cam[1];
        const look = s.turn && Math.floor((n * DX - segs[part.act].start - segs[part.act].walk) / STEP) === s.turn.step ? s.turn.look : s.look;   // the blur below makes one smooth turn of it
        yaw = yawTo(px, pz, look[0], look[2]); pitch = pitchTo(px, py, pz, look); stage = 1;
      }
    }
    yaw = last + wrap(yaw - last); last = yaw;
    T.x[n] = px; T.y[n] = py; T.z[n] = pz; T.yaw[n] = yaw; T.pitch[n] = pitch; T.stage[n] = stage;
  }
  function pushedV(s: Stop): V3 { const [a, b] = pushed(s); return [a, s.cam[1], b]; }
  T.x = blur(T.x, 0.07 / DX); T.z = blur(T.z, 0.07 / DX); T.y = blur(T.y, 0.2 / DX);
  T.yaw = blur(T.yaw, 0.22 / DX); T.pitch = blur(T.pitch, 0.22 / DX); T.stage = blur(T.stage, 0.12 / DX);

  const cr = (a: Float64Array, i: number, f: number) => {
    const p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[Math.min(N - 1, i + 1)], p3 = a[Math.min(N - 1, i + 2)];
    return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  };
  const sample = (v: number, out: Sample): Sample => {
    const q = Math.min(units, Math.max(0, v)) / DX, i = Math.min(N - 2, Math.floor(q)), f = q - i;
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'stage'] as const) out[key] = cr(T[key], i, f);
    return out;
  };

  // ---- the host changes rooms at the moment neither spot is on screen ----
  const o: Sample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, stage: 0 };
  segs.forEach((seg, i) => {
    if (i === 0 || seg.sameRoom) return;
    let best = -1, run = 0, end = 0;
    for (let j = 5; j <= 95; j++) {
      sample(seg.start + (seg.walk * j) / 100, o);
      if (!canSee(o, stops[i - 1].at, side) && !canSee(o, stops[i].at, side)) { run++; if (run > best) { best = run; end = j; } } else run = 0;
    }
    seg.swap = best > 0 ? (end - best / 2) / 100 : -1;
  });

  return {
    units, segs, at, sample,
    stepAt: (v) => { const p = at(v); if (p.kind !== 'hold') return 0; const s = segs[p.act]; return Math.min(s.steps - 1, Math.max(0, Math.floor((v - s.start - s.walk - 0.05) / STEP))); },
    stepX: (i, s) => segs[i].start + segs[i].walk + 0.05 + (Math.min(s, segs[i].steps - 1) + 0.45) * STEP,
  };
}
export const roomName = (id: string) => { const n = ROOMS.find((r) => r.id === id)?.name ?? ''; return (n.charAt(0) + n.slice(1).toLowerCase()).replace('Github', 'GitHub'); };
