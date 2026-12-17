import { type Ctx, type Pt, type RGB, type Shape, gauss, make, mulberry32, onSegment, tint } from './core';

const TAU = Math.PI * 2;
const WHITE: RGB = [1, 1, 1];

/* ---------- basic solids ---------- */

export const sphere = (ctx: Ctx): Shape =>
  make(ctx, 'spin', () => {
    const { rng } = ctx;
    const u = rng() * 2 - 1, a = rng() * TAU, r = 1.7 * (0.88 + rng() * 0.12), q = Math.sqrt(1 - u * u);
    return { x: r * q * Math.cos(a), y: r * u, z: r * q * Math.sin(a) };
  });

export const torus = (ctx: Ctx): Shape =>
  make(ctx, 'spin', () => {
    const { rng } = ctx;
    const a = rng() * TAU, b = rng() * TAU, rr = 0.5 * Math.sqrt(rng());
    const x = (1.35 + rr * Math.cos(b)) * Math.cos(a), y = (1.35 + rr * Math.cos(b)) * Math.sin(a), z = rr * Math.sin(b);
    return { x, y: y * Math.cos(0.9) - z * Math.sin(0.9), z: y * Math.sin(0.9) + z * Math.cos(0.9) };
  });

export const wave = (ctx: Ctx): Shape =>
  make(ctx, 'pulse', () => {
    const { rng } = ctx;
    const x = (rng() - 0.5) * 4.2, z = (rng() - 0.5) * 2.4, y = 0.35 * Math.sin(x * 2 + z * 1.6);
    return { x, y: y * 0.9 - z * 0.45, z: y * 0.45 + z * 0.9, m: (x + 2.1) / 4.2 };
  });

export const cube = (ctx: Ctx): Shape =>
  make(ctx, 'spin', () => {
    const { rng } = ctx;
    const p = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
    const ax = Math.floor(rng() * 3);
    p[ax] = p[ax] < 0 ? -1 : 1;
    return { x: p[0] * 1.1, y: p[1] * 1.1, z: p[2] * 1.1 };
  });

/** Big loose cloud used as the start of the intro. */
export const cloud = (ctx: Ctx): Shape =>
  make(ctx, 'static', (_i, base) => {
    const { rng } = ctx;
    const u = rng() * 2 - 1, a = rng() * TAU, r = 4 + rng() * 6, q = Math.sqrt(1 - u * u);
    const c = tint(base, rng);
    return { x: r * q * Math.cos(a), y: r * u, z: r * q * Math.sin(a) - 3, c: [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5] };
  });

/* ---------- story illustrations ---------- */

/** A bright core with rays bursting out. */
export const spark = (ctx: Ctx): Shape =>
  make(ctx, 'pulse', (i, base) => {
    const { rng } = ctx;
    if (i % 10 < 4) {
      const r = Math.abs(gauss(rng, 0.18));
      const u = rng() * 2 - 1, a = rng() * TAU, q = Math.sqrt(1 - u * u);
      return { x: r * q * Math.cos(a), y: r * u, z: r * q * Math.sin(a), c: tint([1, 0.95, 0.85], rng, 0.2), m: 0 };
    }
    const u = rng() * 2 - 1, a = rng() * TAU, q = Math.sqrt(1 - u * u);
    const d = 0.25 + Math.pow(rng(), 2.2) * 2.1;
    return { x: d * q * Math.cos(a), y: d * u, z: d * q * Math.sin(a), c: tint(base, rng, 0.7), m: d / 2.4 };
  });

/** A layered block that pulls apart ("exploded view") and snaps back. meta = layer. */
export const exploded = (ctx: Ctx): Shape => {
  const L = 5;
  return make(ctx, 'explode', (i, base) => {
    const { rng } = ctx;
    const k = i % L;
    const y = (k - (L - 1) / 2) * 0.42;
    const s = 1.15;
    let x: number, z: number;
    if (rng() < 0.55) {                         // slab outline
      const side = Math.floor(rng() * 4), t = rng() * 2 - 1;
      [x, z] = side === 0 ? [t, -1] : side === 1 ? [t, 1] : side === 2 ? [-1, t] : [1, t];
    } else {                                    // sparse fill
      x = rng() * 2 - 1;
      z = rng() * 2 - 1;
    }
    const rx = x * s, rz = z * s, a = 0.75, b = 0.45;
    const X = rx * Math.cos(a) - rz * Math.sin(a), Z = rx * Math.sin(a) + rz * Math.cos(a);
    const c = k === 2 ? tint([1, 1, 1], rng, 0.1) : tint(base, rng);
    return { x: X, y: y * Math.cos(b) - Z * Math.sin(b) * 0.35, z: Z, m: k / (L - 1), c };
  });
};

/** Constellation graph: nodes on a sphere linked to their nearest neighbours. */
export function network(ctx: Ctx): Shape {
  const r = mulberry32(42);
  const nodes: number[][] = [];
  for (let i = 0; i < 46; i++) {
    const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u), d = 1.2 + r() * 0.55;
    nodes.push([d * q * Math.cos(a), d * u, d * q * Math.sin(a)]);
  }
  const edges: [number, number][] = [];
  nodes.forEach((p, i) => {
    const near = nodes
      .map((q, j) => [j, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])] as const)
      .filter(([j]) => j !== i)
      .sort((x, y) => x[1] - y[1])
      .slice(0, 2);
    for (const [j] of near) if (i < j) edges.push([i, j]);
  });
  return make(ctx, 'spin', (i, base) => {
    const { rng } = ctx;
    if (i % 3 === 0) {
      const p = nodes[Math.floor(rng() * nodes.length)];
      return { x: p[0] + gauss(rng, 0.05), y: p[1] + gauss(rng, 0.05), z: p[2] + gauss(rng, 0.05), c: tint(WHITE, rng, 0), m: 1 };
    }
    const [a, b] = edges[Math.floor(rng() * edges.length)];
    return { ...onSegment(rng, nodes[a], nodes[b], 0.012), c: tint(base, rng, 0.3) };
  });
}

/** Check mark inside a ring; flickers "broken" then locks. */
export const check = (ctx: Ctx): Shape => {
  const P = [[-0.85, 0.05, 0], [-0.25, -0.6, 0], [0.95, 0.75, 0]];
  return make(ctx, 'flicker', (i) => {
    const { rng } = ctx;
    if (i % 5 < 2) {
      const a = rng() * TAU, rr = 1.75 + gauss(rng, 0.03);
      return { x: rr * Math.cos(a), y: rr * Math.sin(a), z: gauss(rng, 0.04) };
    }
    const seg = rng() < 0.33 ? 0 : 1;
    return onSegment(rng, P[seg], P[seg + 1], 0.07);
  });
};

/** Five checklist rows: box + tick + text bar. meta = row (ticks light up in order). */
export const checklist = (ctx: Ctx): Shape => {
  const ROWS = 5, green: RGB = [0.43, 0.91, 0.66];
  return make(ctx, 'tick', (i, base) => {
    const { rng } = ctx;
    const row = i % ROWS, y = 1.3 - row * 0.65, m = (row + 0.5) / ROWS;
    const pick = rng();
    if (pick < 0.3) {                           // box outline
      const side = Math.floor(rng() * 4), t = rng() * 0.36 - 0.18;
      const [bx, by] = side === 0 ? [t, -0.18] : side === 1 ? [t, 0.18] : side === 2 ? [-0.18, t] : [0.18, t];
      return { x: -1.55 + bx, y: y + by, z: 0, m, c: tint(WHITE, rng, 0) };
    }
    if (pick < 0.48) {                          // tick
      const p = rng() < 0.4 ? onSegment(rng, [-1.68, y + 0.0, 0], [-1.58, y - 0.1, 0], 0.012)
                            : onSegment(rng, [-1.58, y - 0.1, 0], [-1.4, y + 0.14, 0], 0.012);
      return { ...p, m, c: tint(green, rng, 0.2) };
    }
    const len = [2.6, 2.0, 2.9, 1.6, 2.3][row];  // text bar
    return { x: -1.15 + rng() * len, y: y + gauss(rng, 0.035), z: gauss(rng, 0.02), m, c: tint(base, rng) };
  });
};

/** Concentric rings that pulse out of phase, then sync. meta = ring index. */
export const rings = (ctx: Ctx): Shape => {
  const R = 4;
  return make(ctx, 'sync', (i) => {
    const { rng } = ctx;
    const k = i % R, a = rng() * TAU, rr = 0.55 + k * 0.42 + gauss(rng, 0.025);
    const x = rr * Math.cos(a), y = rr * Math.sin(a);
    return { x, y: y * Math.cos(0.5), z: y * Math.sin(0.5), m: k / R };
  });
};

/** Radar: grid circles, crosshair and skill blips. meta = angle (0..1) for the sweep. */
export const radar = (ctx: Ctx): Shape => {
  const r = mulberry32(7);
  const blips = Array.from({ length: 26 }, () => [r() * TAU, 0.3 + Math.sqrt(r()) * 1.45, 0.03 + r() * 0.06]);
  return make(ctx, 'sweep', (i) => {
    const { rng } = ctx;
    let a: number, d: number;
    const pick = i % 10;
    if (pick < 3) { a = rng() * TAU; d = [0.6, 1.2, 1.8][i % 3] + gauss(rng, 0.01); }
    else if (pick < 4) { a = Math.floor(rng() * 4) * (TAU / 4); d = rng() * 1.8; }
    else { const b = blips[i % blips.length]; a = b[0] + gauss(rng, b[2]); d = b[1] + gauss(rng, b[2]); }
    const m = ((a % TAU) + TAU) % TAU / TAU;
    return { x: d * Math.cos(a), y: d * Math.sin(a), z: gauss(rng, 0.02), m };
  });
};

/** Three orbs with streams flowing between them. */
export const orbs3 = (ctx: Ctx): Shape => {
  const V = [0, 1, 2].map((k) => [Math.cos(TAU * k / 3 + Math.PI / 2) * 1.25, Math.sin(TAU * k / 3 + Math.PI / 2) * 1.25, 0]);
  return make(ctx, 'spin', (i) => {
    const { rng } = ctx;
    if (i % 2 === 0) {
      const c = V[i % 3], u = rng() * 2 - 1, a = rng() * TAU, q = Math.sqrt(1 - u * u), rr = 0.45 * Math.cbrt(rng());
      return { x: c[0] + rr * q * Math.cos(a), y: c[1] + rr * u, z: c[2] + rr * q * Math.sin(a), c: tint(WHITE, rng, 0.0) };
    }
    const k = i % 3, a = V[k], b = V[(k + 1) % 3], t = rng(), bow = Math.sin(t * Math.PI) * 0.35;
    return { x: a[0] + (b[0] - a[0]) * t - a[0] * bow * 0.3, y: a[1] + (b[1] - a[1]) * t - a[1] * bow * 0.3, z: bow + gauss(rng, 0.03) };
  });
};

/** 3D bar chart from data (e.g. commits per month). meta = bar index. */
export function bars(ctx: Ctx, data: number[]): Shape {
  const vals = data.length ? data : [1];
  const max = Math.max(...vals, 1);
  const n = vals.length, bw = 3.6 / n * 0.7, gap = 3.6 / n * 0.3, total = n * (bw + gap) - gap, base = -1.4;
  const hs = vals.map((v) => 0.08 + (v / max) * 2.6);
  const sum = hs.reduce((a, b) => a + b, 0);
  return make(ctx, 'pulse', () => {
    const { rng } = ctx;
    if (rng() < 0.08) return { ...onSegment(rng, [-total / 2 - 0.15, base - 0.06, 0], [total / 2 + 0.15, base - 0.06, 0], 0.01), c: tint(WHITE, rng, 0), m: 0 };
    let pick = rng() * sum, k = 0;
    while (pick > hs[k] && k < n - 1) pick -= hs[k++];
    return { x: -total / 2 + k * (bw + gap) + rng() * bw, y: base + rng() * hs[k], z: (rng() - 0.5) * bw, m: k / n };
  });
}

/** Team clusters linked in a ring. */
export const teams = (ctx: Ctx): Shape => {
  const K = 6;
  const C = Array.from({ length: K }, (_, k) => [Math.cos(TAU * k / K) * 1.5, Math.sin(TAU * k / K) * 1.1, Math.sin(k * 1.7) * 0.4]);
  return make(ctx, 'spin', (i): Pt => {
    const { rng } = ctx;
    if (i % 4 === 0) {
      const k = Math.floor(rng() * K);
      return { ...onSegment(rng, C[k], C[(k + 1) % K], 0.012), c: tint(WHITE, rng, 0) };
    }
    const c = C[i % K];
    return { x: c[0] + gauss(rng, 0.17), y: c[1] + gauss(rng, 0.17), z: c[2] + gauss(rng, 0.17), m: (i % K) / K };
  });
};

/** Fireworks: five bursts in different colours (easter egg). */
export const fireworks = (ctx: Ctx): Shape => {
  const C: [number, number, number, RGB][] = [
    [-1.4, 0.7, 0, [1, 0.55, 0.45]], [1.3, 0.9, -0.2, [0.5, 0.85, 1]], [0, -0.2, 0.2, [1, 0.85, 0.4]],
    [-0.8, -1.0, 0, [0.6, 1, 0.7]], [1.1, -0.8, 0, [0.85, 0.6, 1]],
  ];
  return make(ctx, 'pulse', (i) => {
    const { rng } = ctx;
    const [cx, cy, cz, col] = C[i % C.length];
    const u = rng() * 2 - 1, a = rng() * TAU, q = Math.sqrt(1 - u * u), d = Math.pow(rng(), 0.6) * 0.85;
    return { x: cx + d * q * Math.cos(a), y: cy + d * u, z: cz + d * q * Math.sin(a), c: tint(col, rng, 0.3), m: d };
  });
};

/** Sample GitHub-like activity until the live API exists (Phase 5). */
export const SAMPLE_COMMITS = [14, 22, 9, 31, 26, 40, 18, 35, 52, 44, 61, 78];

export const library = { sphere, torus, wave, cube, spark, exploded, network, check, checklist, rings, radar, orbs3, teams, fireworks } as const;
export type LibraryName = keyof typeof library;
