import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, LatheGeometry, Matrix4, Quaternion, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Shapes a box or a ball cannot make: cushions, turned parts, cables, leaves. All of them are calculated here, nothing is downloaded. */

/** Same place, same shading: joins the light across the seams of a surface (parts that meet at a sharp angle stay sharp). */
export function smooth(g: BufferGeometry, sharp = 0.35): BufferGeometry {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, at = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
  const out = new Float32Array(p.count * 3), a = new Vector3(), b = new Vector3(), s = new Vector3();
  for (const l of at.values()) for (const i of l) {
    a.fromBufferAttribute(n, i); s.set(0, 0, 0);
    for (const j of l) { b.fromBufferAttribute(n, j); if (a.dot(b) > sharp) s.add(b); }
    if (s.lengthSq() < 1e-8) s.copy(a); s.normalize(); out.set([s.x, s.y, s.z], i * 3);
  }
  g.setAttribute('normal', new Float32BufferAttribute(out, 3)); return g;
}

/** A skin over a stack of closed outlines, from the first to the last (outlines run from +x towards +z). `caps` closes both ends. */
export function loft(rings: Vector3[][], caps = true): BufferGeometry {
  const n = rings[0].length, m = rings.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  rings.forEach((r, j) => { for (let i = 0; i <= n; i++) { const v = r[i % n]; pos.push(v.x, v.y, v.z); uv.push(i / n, j / (m - 1)); } });
  const at = (i: number, j: number) => j * (n + 1) + i;
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
  if (caps) for (const j of [0, m - 1]) {
    const c = new Vector3(); rings[j].forEach((v) => c.addScaledVector(v, 1 / n)); const base = pos.length / 3; pos.push(c.x, c.y, c.z); uv.push(0.5, j ? 1 : 0);
    for (let i = 0; i <= n; i++) { const v = rings[j][i % n]; pos.push(v.x, v.y, v.z); uv.push(i / n, j ? 1 : 0); }
    for (let i = 0; i < n; i++) if (j) idx.push(base, base + 2 + i, base + 1 + i); else idx.push(base, base + 1 + i, base + 2 + i);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return smooth(g);
}

/** A rounded outline, w × d, between an ellipse (p = 2) and a rectangle (p = 8), lying flat at height y. */
export const outline = (n: number, w: number, d: number, p = 4, y = 0, cx = 0, cz = 0): Vector3[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
  return new Vector3(cx + (w / 2) * Math.sign(c) * Math.abs(c) ** (2 / p), y, cz + (d / 2) * Math.sign(s) * Math.abs(s) ** (2 / p));
});

export interface Cushion { w: number; d: number; h: number; p?: number; edge?: number; crown?: number; under?: number; n?: number; warp?: (v: Vector3, top: boolean) => void }
/**
 * Something stuffed: w × d seen from above, h thick, with soft edges and a crowned top. The top shows the left half of
 * its picture, the underside the right half. `warp` then bends it into shape.
 */
export function cushion({ w, d, h, p = 5, edge = 0.05, crown = 0.015, under = 0.004, n = 44, warp }: Cushion): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], v = new Vector3(), E = Math.min(edge, w / 2.2, d / 2.2), R = h / 2;
  const half = (top: boolean) => {
    const s = top ? 1 : -1, rings: [number, number][] = [];
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; rings.push([E * (1 - Math.cos(a)), R * Math.sin(a)]); }
    const base = pos.length / 3, steps = 6; let count = 0;
    const ring = (inset: number, y: number, k: number) => {
      for (const q of outline(n, (w - 2 * inset) * k, (d - 2 * inset) * k, p)) { v.set(q.x, s * y, q.z); uv.push((top ? 0 : 0.5) + (v.x / w + 0.5) * 0.5, 0.5 + v.z / d); warp?.(v, top); pos.push(v.x, v.y, v.z); }
      count++;
    };
    rings.forEach(([i, y]) => ring(i, y, 1));
    for (let i = 1; i <= steps; i++) { const k = 1 - i / steps; ring(E, R + (top ? crown : under) * (1 - k * k), Math.max(k, 0.001)); }
    for (let j = 0; j < count - 1; j++) for (let i = 0; i < n; i++) {
      const a = base + j * n + i, b = base + j * n + ((i + 1) % n), c = a + n, e = b + n;
      if (top) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c);
    }
  };
  half(true); half(false);
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return smooth(g, -1);
}
/** Stands a cushion up: its top becomes the front (+z), its near edge the lower end. */
export const upright = (g: BufferGeometry) => g.applyMatrix4(new Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1));

/** Turned on a lathe: pairs of [radius, height] from bottom to top. */
export const turned = (profile: [number, number][], n = 28) => new LatheGeometry(profile.map(([r, y]) => new Vector2(Math.max(r, 0.0001), y)), n);

export const cable = (points: [number, number, number][], r = 0.004, seg = 28) => new TubeGeometry(new CatmullRomCurve3(points.map((q) => new Vector3(...q))), seg, r, 6);

/** Moves, turns and joins pieces that share one material. */
export const placed = (g: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), rx)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rz));
  return g.clone().applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(s, s, s)));
};
export const joined = (list: BufferGeometry[]): BufferGeometry => {
  const flat = list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k); return q; });
  return mergeGeometries(flat, false)!;
};

/** One keycap: narrower at the top, dished, with its picture taken from its place on the whole keyboard. */
export function keycaps(keys: { x: number; z: number; w: number; d: number; lift?: number }[], W: number, D: number, h = 0.0085): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const k of keys) {
    const t = 0.0016, y1 = h + (k.lift ?? 0);
    const low = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [k.x + a * k.w / 2, 0, k.z + b * k.d / 2]), top = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [k.x + a * (k.w / 2 - t), y1, k.z + b * (k.d / 2 - t) - 0.0004]);
    const quad = (q: number[][]) => { const i = pos.length / 3; q.forEach(([x, y, z]) => { pos.push(x, y, z); uv.push(0.5 + (k.x + (x - k.x) * 0.92) / W, 0.5 - (k.z + (z - k.z) * 0.92) / D); }); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
    quad(top); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad([low[i], low[j], top[j], top[i]]); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Leaves with a fold along the middle and a droop towards the tip. `kind`: broad (rubber plant), blade (snake plant) or vine (hangs down). */
export function leaves(kind: 'broad' | 'blade' | 'vine', count: number, size: number, seed = 1): { leaf: BufferGeometry; stem: BufferGeometry | null } {
  let s = seed * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const leaf: BufferGeometry[] = [], stem: BufferGeometry[] = [];
  const blade = (len: number, wide: number, droop: number, twist: number) => {
    const N = 8, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, w = wide * (kind === 'blade' ? Math.min(1, 1.25 - u ** 3 * 1.25) : Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)) ** 0.75), a = droop * u, y = Math.cos(a * 0.5) * u * len, z = Math.sin(a) * u * len * 0.75, tw = twist * u;
      for (const k of [-1, 0, 1]) { const fold = Math.abs(k) * w * 0.32; pos.push(Math.cos(tw) * k * w, y, z - fold + Math.sin(tw) * k * w); uv.push(0.5 + k * 0.5, u); }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  if (kind === 'blade') for (let i = 0; i < count; i++) { const a = i * 2.4, r = 0.10 * size * Math.sqrt(i / count); leaf.push(placed(blade(size * (0.65 + rnd() * 0.45), 0.040 * size * (0.8 + rnd() * 0.4), 0.10 + rnd() * 0.25, rnd() - 0.5), Math.cos(a) * r, 0, Math.sin(a) * r, 0.05 + rnd() * 0.10, -a + Math.PI / 2, 0)); }
  if (kind === 'broad') for (let b = 0; b < 3; b++) {
    const lean = b * 2.1 + 0.4, tall = size * [1, 0.78, 0.6][b], pts: [number, number, number][] = [0, 0.35, 0.7, 1].map((u) => [Math.cos(lean) * u * u * 0.16 * size, u * tall, Math.sin(lean) * u * u * 0.16 * size]);
    stem.push(cable(pts, 0.008 * size, 10));
    const n = Math.ceil(count / 3);
    for (let i = 0; i < n; i++) { const u = 0.28 + 0.72 * (i / (n - 1)), a = i * 2.4 + b; leaf.push(placed(blade(size * (0.30 + rnd() * 0.10) * (1.1 - u * 0.35), 0.062 * size, 0.7 + rnd() * 0.5, (rnd() - 0.5) * 0.6), Math.cos(lean) * u * u * 0.16 * size, u * tall, Math.sin(lean) * u * u * 0.16 * size, 1.15 - u * 0.75 + rnd() * 0.25, a, 0)); }
  }
  if (kind === 'vine') for (let b = 0; b < 5; b++) {
    const a = b * 1.05 + 0.2, long = size * (0.6 + rnd() * 0.6), out = 0.10 * size + rnd() * 0.05, pts: [number, number, number][] = [[0, 0, 0], [Math.cos(a) * out, 0.05 * size, Math.sin(a) * out], [Math.cos(a) * out * 1.6, -long * 0.45, Math.sin(a) * out * 1.5], [Math.cos(a) * out * 1.4 + (rnd() - 0.5) * 0.06, -long, Math.sin(a) * out * 1.6]];
    stem.push(cable(pts, 0.003, 14)); const c = new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), n = Math.ceil(count / 5);
    for (let i = 0; i < n; i++) { const q = c.getPoint(0.12 + 0.88 * (i / (n - 1))); leaf.push(placed(blade(0.13 * size * (0.8 + rnd() * 0.5), 0.042 * size, 0.9, 0), q.x, q.y, q.z, 1.7 + rnd() * 0.7, a + (i % 2 ? 1.1 : -1.1) + rnd() * 0.5, 0)); }
  }
  return { leaf: joined(leaf), stem: stem.length ? joined(stem) : null };
}
