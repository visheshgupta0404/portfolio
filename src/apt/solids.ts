import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix3, Matrix4, PlaneGeometry, Sphere, Vector3 } from 'three';

/**
 * Boxes, rounded boxes and joined shapes, worked out quickly. The points are the ones three.js would give, but every box
 * is stretched from one ready pattern, and joining writes each point straight to its place. Building a room is mostly
 * this, so on a phone it decides how soon the front door opens.
 */
const AX = [0, 1, 2];
/** Shapes of one kind share these: how they face, where the picture goes, which points make a triangle. Never change them in place. */
const shared = (g: BufferGeometry) => ({ normal: g.attributes.normal as BufferAttribute, uv: g.attributes.uv as BufferAttribute, index: g.index!, at: g.attributes.position.array as Float32Array });
const unitBox = shared(new BoxGeometry(1, 1, 1)), unitPlane = shared(new PlaneGeometry(1, 1));
const stretched = (u: ReturnType<typeof shared>, size: number[]): BufferGeometry => {
  const g = new BufferGeometry(), pos = new Float32Array(u.at.length); for (let i = 0; i < pos.length; i++) pos[i] = u.at[i] * size[i % 3];
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', u.normal); g.setAttribute('uv', u.uv); g.setIndex(u.index);
  g.boundingSphere = new Sphere(new Vector3(), Math.hypot(...size) / 2); return g;
};
export const boxShape = (w: number, h: number, d: number) => stretched(unitBox, [w, h, d]);
export const planeShape = (w: number, h: number) => stretched(unitPlane, [w, h, 0]);

interface Pattern { corner: Int8Array; normal: BufferAttribute; index: BufferAttribute; /** For u and v: along which side, how far round the edge, and from which end it counts. */ along: Uint8Array; round: Float32Array; near: Uint8Array }
const patterns = new Map<number, Pattern>();
function patternOf(segments: number): Pattern {
  let p = patterns.get(segments); if (p) return p;
  const n = segments * 2 + 1, b = new BoxGeometry(1, 1, 1, n, n, n), P = b.attributes.position.array, count = P.length / 3, half = 0.5 / n;
  p = { corner: new Int8Array(count * 3), normal: new BufferAttribute(new Float32Array(count * 3), 3), index: b.index!, along: new Uint8Array(count * 2), round: new Float32Array(count * 2), near: new Uint8Array(count * 2) };
  // The faces of a box in three's order (+x, −x, +y, −y, +z, −z): which side u and v run along, and whether they are turned round.
  const FACE = [[0, 2, 0, 1, 1], [0, 2, 1, 1, 1], [1, 0, 1, 2, 0], [1, 0, 1, 2, 1], [2, 0, 1, 1, 1], [2, 0, 0, 1, 1]];
  for (let i = 0; i < count; i++) {
    const c = AX.map((a) => Math.sign(P[i * 3 + a])), v = AX.map((a) => { const x = Math.abs(P[i * 3 + a]) - half; return x < 1e-6 ? 0 : x * c[a]; }), l = Math.hypot(...v), [f, ua, uf, va, vf] = FACE[Math.floor(i / (count / 6))];
    p.corner.set(c, i * 3); (p.normal.array as Float32Array).set(v.map((x) => x / l), i * 3);
    [[ua, uf], [va, vf]].forEach(([a, turned], k) => { p!.along[i * 2 + k] = a; p!.round[i * 2 + k] = 1 - Math.atan2(Math.abs(v[a]), Math.abs(v[f])) / (Math.PI / 4); p!.near[i * 2 + k] = Number((c[a] > 0) !== !!turned); });
  }
  patterns.set(segments, p); return p;
}
/** A box with rounded edges and corners, like three's RoundedBoxGeometry (its points are listed once instead of up to six times). */
export function roundedShape(w: number, h: number, d: number, segments: number, radius: number): BufferGeometry {
  const r = Math.min(w / 2, h / 2, d / 2, radius), p = patternOf(segments), size = [w, h, d], N = p.normal.array, count = N.length / 3, pos = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const core = size.map((s) => s / 2 - r), arc = size.map((s) => { const t = (Math.PI * r) / 2; return (0.5 * t) / (t + Math.max(s - 2 * r, 0)); });
  for (let i = 0; i < pos.length; i++) pos[i] = core[i % 3] * p.corner[i] + N[i] * r;
  for (let i = 0; i < uv.length; i++) { const a = arc[p.along[i]] * p.round[i]; uv[i] = p.near[i] ? a : 1 - a; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', p.normal); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(p.index);
  g.boundingSphere = new Sphere(new Vector3(), Math.hypot(...core) + r); return g;
}

export interface Piece { g: BufferGeometry; /** Where it goes. */ m: Matrix4 }
const N3 = new Matrix3();
/** One shape out of many, each moved to its place. `uv`: keep where the picture goes. */
export function fuse(pieces: Piece[], uv = true): BufferGeometry {
  let nv = 0, ni = 0; for (const { g } of pieces) { const n = g.attributes.position.count; nv += n; ni += g.index ? g.index.count : n; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uvs = uv ? new Float32Array(nv * 2) : null, idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, t = 0, x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const { g, m } of pieces) {
    const P = g.attributes.position.array, Q = g.attributes.normal.array, count = g.attributes.position.count, e = m.elements, n = N3.getNormalMatrix(m).elements;
    for (let i = 0, o = v * 3; i < count * 3; i += 3, o += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2], a = Q[i], b = Q[i + 1], c = Q[i + 2];
      const X = pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12], Y = pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13], Z = pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const p = n[0] * a + n[3] * b + n[6] * c, q = n[1] * a + n[4] * b + n[7] * c, r = n[2] * a + n[5] * b + n[8] * c, l = 1 / (Math.sqrt(p * p + q * q + r * r) || 1);
      nor[o] = p * l; nor[o + 1] = q * l; nor[o + 2] = r * l;
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
    }
    if (uvs) uvs.set(g.attributes.uv.array as Float32Array, v * 2);
    if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[t++] = I[i] + v; } else for (let i = 0; i < count; i++) idx[t++] = v + i;
    v += count;
  }
  const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(pos, 3)); out.setAttribute('normal', new BufferAttribute(nor, 3)); if (uvs) out.setAttribute('uv', new BufferAttribute(uvs, 2)); out.setIndex(new BufferAttribute(idx, 1));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; let far = 0; for (let i = 0; i < pos.length; i += 3) far = Math.max(far, (pos[i] - cx) ** 2 + (pos[i + 1] - cy) ** 2 + (pos[i + 2] - cz) ** 2);
  out.boundingSphere = new Sphere(new Vector3(cx, cy, cz), Math.sqrt(far)); return out;
}
