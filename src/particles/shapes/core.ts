/**
 * Shape = N target points (local coords, roughly within a 4-unit box centred on 0),
 * one colour per point, one "meta" value per point (0..1, used by GPU motion modes),
 * and the motion mode the GPU should animate the shape with.
 */
export const MODES = ['static', 'spin', 'pulse', 'sweep', 'tick', 'sync', 'flicker', 'explode'] as const;
export type Mode = (typeof MODES)[number];

export interface Shape {
  pos: Float32Array;
  col: Float32Array;
  meta: Float32Array;
  mode: Mode;
}

export interface Ctx {
  n: number;
  color: string;
  rng: () => number;
}

export type RGB = [number, number, number];

/** Small deterministic PRNG so shapes look the same on every visit (and in tests). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex: string): RGB {
  const v = parseInt(hex.replace('#', ''), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** Accent colour nudged toward white by a random amount, with slight brightness variation. */
export function tint(base: RGB, rng: () => number, whiten = 0.5): RGB {
  const m = rng() * whiten;
  const d = 0.7 + rng() * 0.3;
  return [(base[0] + (1 - base[0]) * m) * d, (base[1] + (1 - base[1]) * m) * d, (base[2] + (1 - base[2]) * m) * d];
}

export interface Pt {
  x: number;
  y: number;
  z: number;
  m?: number;
  c?: RGB;
}

/** Builds a Shape by calling `fn` once per particle. */
export function make(ctx: Ctx, mode: Mode, fn: (i: number, base: RGB) => Pt): Shape {
  const { n } = ctx;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const meta = new Float32Array(n);
  const base = hexToRgb(ctx.color);
  for (let i = 0; i < n; i++) {
    const p = fn(i, base);
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = p.y;
    pos[i * 3 + 2] = p.z;
    const c = p.c ?? tint(base, ctx.rng);
    col[i * 3] = c[0];
    col[i * 3 + 1] = c[1];
    col[i * 3 + 2] = c[2];
    meta[i] = p.m ?? ctx.rng();
  }
  return { pos, col, meta, mode };
}

/** Gaussian-ish random (sum of uniforms), mean 0, sd ~ s. */
export const gauss = (rng: () => number, s = 1) => (rng() + rng() + rng() - 1.5) * s * 1.15;

/** Random point on a segment, with a little thickness. */
export function onSegment(rng: () => number, a: number[], b: number[], thick = 0.02): Pt {
  const t = rng();
  return {
    x: a[0] + (b[0] - a[0]) * t + gauss(rng, thick),
    y: a[1] + (b[1] - a[1]) * t + gauss(rng, thick),
    z: (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t + gauss(rng, thick),
  };
}
