import type { RigBones } from './motion';

/**
 * The character's file (models/me.bin) turned back into plain lists of numbers. scripts/avatar/squeeze.py makes it and explains
 * how; both sides must do the same sums in the same order. Runs in a second thread (host.ts).
 */
interface MeshInfo { at: number; s: number[]; twin?: 1; n: number; t: number; lo: number[]; k: number; uv?: number; c?: 1 | 3; b?: number[]; m?: Record<string, number> }
interface HairInfo { at: number; s: number[]; twin?: 1; g: [number, number][]; lo: number[]; k: number; wide: number; fade: [number, number] }
export interface Rig extends RigBones { eye: { at: [number, number, number]; r: number }; head: [number, number, number]; headScale: number }
export interface Shape { position: Float32Array; normal: Float32Array; index: Uint16Array; uv?: Float32Array; color?: Uint8Array; skinIndex?: Uint8Array; skinWeight?: Uint8Array; morphs?: Record<string, Float32Array> }
export interface Model { rig: Rig; shapes: Record<string, Shape> }

/** The streams of one part, one after the other. */
const streams = (data: Uint8Array, i: { at: number; s: number[] }) => { let at = i.at; return i.s.map((l) => data.subarray(at, (at += l))); };
/** Number `at` of a list that may need two bytes each: all low bytes, then all high ones. Odd means negative. */
const wide = (b: Uint8Array, at: number, all: number) => { const z = b[at] | (b[all + at] << 8); return (z >> 1) ^ -(z & 1); };
const signed = (b: number) => (b << 24) >> 24;
/** Directions are written as two whole numbers from -127 to 127. */
const unoct = (a: number, b: number, out: Float32Array | number[], at: number) => {
  let x = a / 127, y = b / 127; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x -= x < 0 ? -t : t; y -= y < 0 ? -t : t;
  const l = Math.sqrt(x * x + y * y + z * z); out[at] = x / l; out[at + 1] = y / l; out[at + 2] = z / l;
};
const around = (m: number) => (m > 127 ? m - 255 : m < -127 ? m + 255 : m);

function mesh(data: Uint8Array, i: MeshInfo): Shape {
  const { n, t } = i, part = streams(data, i); let next = 0; const say = part[next++], refs = part[next++], all = refs.length / 2;
  // ---- the triangles: each leans on an edge that is known already ----
  const index = new Uint16Array(t * 3), lean = new Int32Array(n * 3), most = t * 3 + 3, A = new Int32Array(most), B = new Int32Array(most), C = new Int32Array(most), shut = new Uint8Array(most), out = new Int32Array(n).fill(-1), inn = new Int32Array(n).fill(-1);
  let gates = 0, head = 0, points = 0, done = 0, s = 0, r = 0;
  const gate = (a: number, b: number, c: number) => { A[gates] = a; B[gates] = b; C[gates] = c; out[a] = inn[b] = gates++; };
  const back = () => points - 1 - wide(refs, r++, all);
  while (done < t) {
    const o = done * 3;
    if (head === gates) {   // a new piece
      for (let j = 0; j < 3; j++) if (say[s++] === 1) { lean[points * 3] = -1; index[o + j] = points++; } else index[o + j] = back();
      done++; const a = index[o], b = index[o + 1], c = index[o + 2]; gate(a, b, c); gate(b, c, a); gate(c, a, b); continue;
    }
    const g = head++; if (shut[g]) continue;
    shut[g] = 1; const what = say[s++]; if (!what) continue;   // nothing on the other side
    const a = A[g], b = B[g], q = out[b] >= 0 && !shut[out[b]] ? out[b] : -1, l = inn[a] >= 0 && !shut[inn[a]] ? inn[a] : -1; let d: number;
    if (what === 1) { d = points++; lean[d * 3] = a; lean[d * 3 + 1] = b; lean[d * 3 + 2] = C[g]; } else d = what === 2 ? B[q] : what === 3 ? A[l] : back();
    index[o] = b; index[o + 1] = a; index[o + 2] = d; done++;
    const near = l >= 0 && A[l] === d, far = q >= 0 && B[q] === d; if (near) shut[l] = 1; if (far) shut[q] = 1;
    if (!near) gate(a, d, b); if (!far) gate(d, b, a);
  }
  // ---- lists that go with the points: a guess from the three known ones, plus a small miss ----
  /** Two-byte numbers, guessed as the fourth corner of a parallelogram. */
  const corner = (b: Uint8Array, size: number) => {
    const q = new Int32Array(n * size), all = n * size;
    for (let c = 0; c < size; c++) for (let v = 0, o = c, l = 0; v < n; v++, o += size, l += 3) { const a = lean[l]; q[o] = (a < 0 ? (v ? q[o - size] : 0) : q[a * size + c] + q[lean[l + 1] * size + c] - q[lean[l + 2] * size + c]) + wide(b, c * n + v, all); }
    return q;
  };
  /** One column of bytes (the list itself wraps them round), guessed half way there. `more`: a second miss on top. */
  const column = <Q extends Uint8Array | Int8Array>(q: Q, size: number, c: number, miss: Uint8Array, from: number, more = -1) => {
    for (let v = 0, o = c, l = 0; v < n; v++, o += size, l += 3) { const a = lean[l]; q[o] = (a < 0 ? (v ? q[o - size] : 0) : (3 * q[a * size + c] + 3 * q[lean[l + 1] * size + c] - 2 * q[lean[l + 2] * size + c]) >> 2) + miss[from * n + v] + (more < 0 ? 0 : miss[more * n + v]); }
  };
  const q = corner(part[next++], 3), position = new Float32Array(n * 3); for (let c = 0; c < 3; c++) for (let k = c; k < n * 3; k += 3) position[k] = q[k] * i.k + i.lo[c];
  // Which way each point faces: roughly what the triangles around it say.
  const f = new Float64Array(n * 3), normal = new Float32Array(n * 3), turn = part[next++];
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k] * 3, b = index[k + 1] * 3, c = index[k + 2] * 3, x1 = q[b] - q[a], y1 = q[b + 1] - q[a + 1], z1 = q[b + 2] - q[a + 2], x2 = q[c] - q[a], y2 = q[c + 1] - q[a + 1], z2 = q[c + 2] - q[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2;
    f[a] += x; f[a + 1] += y; f[a + 2] += z; f[b] += x; f[b + 1] += y; f[b + 2] += z; f[c] += x; f[c + 1] += y; f[c + 2] += z;
  }
  for (let v = 0, o = 0; v < n; v++, o += 3) {
    const x = f[o], y = f[o + 1], z = f[o + 2], s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, w = y / s;
    if (z < 0) { const old = u; u = (1 - Math.abs(w)) * (old < 0 ? -1 : 1); w = (1 - Math.abs(old)) * (w < 0 ? -1 : 1); }
    unoct(around(Math.floor(u * 127 + 0.5) + signed(turn[v])), around(Math.floor(w * 127 + 0.5) + signed(turn[n + v])), normal, o);
  }
  const shape: Shape = { position, normal, index };
  if (i.uv) { const m = corner(part[next++], 2), uv = (shape.uv = new Float32Array(n * 2)); for (let k = 0; k < n * 2; k++) uv[k] = m[k] / i.uv; }
  if (i.c) {
    const m = part[next++], c = (shape.color = new Uint8Array(n * 3)); column(c, 3, 1, m, 0); column(c, 3, 0, m, 0, i.c === 3 ? 1 : -1); column(c, 3, 2, m, 0, i.c === 3 ? 2 : -1);
  }
  if (i.b) {   // the first bone gets what the others leave
    const m = part[next++], size = i.b.length - 1, D = new Uint8Array(n * size), at = (shape.skinIndex = new Uint8Array(n * 4)), w = (shape.skinWeight = new Uint8Array(n * 4));
    for (let c = 0; c < size; c++) column(D, size, c, m, c);
    for (let v = 0; v < n; v++) { let left = 255, k = 1; for (let c = 0; c < size; c++) { const x = D[v * size + c]; if (x) { at[v * 4 + k % 4] = i.b[c + 1]; w[v * 4 + k++ % 4] = x; left -= x; } } if (left) { at[v * 4] = i.b[0]; w[v * 4] = left; } }
  }
  for (const [name, k] of Object.entries(i.m ?? {})) { const m = part[next++], d = new Int8Array(n * 3), move = new Float32Array(n * 3); for (let c = 0; c < 3; c++) column(d, 3, c, m, c); for (let v = 0; v < n * 3; v++) move[v] = d[v] * k; (shape.morphs ??= {})[name] = move; }
  return shape;
}

/** The four triangles between one row of three points and the next. */
const PAIR = [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4], N = Math.hypot(0.62, 0.78);
/** Ribbons of rows of three points, slightly round. Kept per row: its middle, which way it faces and how it is turned; per hair: its width and colour. */
function hairs(data: Uint8Array, i: HairInfo): Shape {
  const [mids, faces, turns, widths, tips] = streams(data, i), rows = i.g.reduce((s, [m, seg]) => s + m * (seg + 1), 0), tris = i.g.reduce((s, [m, seg]) => s + m * seg * 4, 0);
  const position = new Float32Array(rows * 9), normal = new Float32Array(rows * 9), color = new Uint8Array(rows * 9), index = new Uint16Array(tris * 3); let row0 = 0, hair0 = 0, o = 0;
  for (const [m, seg] of i.g) {
    const R = seg + 1, n = m * R, q = new Int32Array(n * 3), f = new Int32Array(n * 2), mid = mids.subarray(row0 * 6, (row0 + n) * 6), face = faces.subarray(row0 * 2, (row0 + n) * 2), P = [0, 0, 0], U = [0, 0, 0], S = [0, 0, 0], X = [0, 0, 0];
    for (let h = 0; h < m; h++) for (let r = 0; r < R; r++) {
      const v = h * R + r; for (let c = 0; c < 3; c++) q[v * 3 + c] = (r > 1 ? 2 * q[(v - 1) * 3 + c] - q[(v - 2) * 3 + c] : !h ? 0 : r ? q[(v - 1) * 3 + c] + q[(v - R) * 3 + c] - q[(v - R - 1) * 3 + c] : q[(v - R) * 3 + c]) + wide(mid, c * n + v, n * 3);
      for (let c = 0; c < 2; c++) f[v * 2 + c] = around((r ? f[(v - 1) * 2 + c] : h ? f[(v - R) * 2 + c] : 0) + signed(face[c * n + v]));
    }
    for (let h = 0; h < m; h++) for (let r = 0; r < R; r++) {
      const v = h * R + r, k = Math.min(r, seg - 1) + h * R, u = r / seg, w = (widths[hair0 + h] / 255) * i.wide * (0.55 + 0.45 * Math.sin(Math.min(u * 2.2, 1.57))) * (1 - u ** 3 * 0.93), fade = (i.fade[0] + i.fade[1] * u) / (i.fade[0] + i.fade[1]), a = (signed(turns[row0 + r * m + h]) / 127) * Math.PI, at = (row0 + v) * 9;
      unoct(f[v * 2], f[v * 2 + 1], U, 0); const x = q[(k + 1) * 3] - q[k * 3], y = q[(k + 1) * 3 + 1] - q[k * 3 + 1], z = q[(k + 1) * 3 + 2] - q[k * 3 + 2];
      S[0] = y * U[2] - z * U[1]; S[1] = z * U[0] - x * U[2]; S[2] = x * U[1] - y * U[0]; const l = Math.max(Math.sqrt(S[0] * S[0] + S[1] * S[1] + S[2] * S[2]), 1e-9), cos = Math.cos(a), sin = Math.sin(a); for (let c = 0; c < 3; c++) S[c] /= l;
      X[0] = U[1] * S[2] - U[2] * S[1]; X[1] = U[2] * S[0] - U[0] * S[2]; X[2] = U[0] * S[1] - U[1] * S[0]; for (let c = 0; c < 3; c++) S[c] = S[c] * cos + X[c] * sin;
      for (let c = 0; c < 3; c++) {
        P[c] = q[v * 3 + c] * i.k + i.lo[c]; position[at + c] = P[c] - S[c] * w; position[at + 3 + c] = P[c] + U[c] * w * 0.55; position[at + 6 + c] = P[c] + S[c] * w;
        normal[at + c] = (U[c] * 0.62 - S[c] * 0.78) / N; normal[at + 3 + c] = U[c]; normal[at + 6 + c] = (U[c] * 0.62 + S[c] * 0.78) / N;
        const tone = Math.round(tips[hair0 * 3 + c * m + h] * fade); color[at + c] = color[at + 3 + c] = color[at + 6 + c] = tone;
      }
      if (r < seg) for (let t = 0, a = (row0 + v) * 3; t < 12; t++) index[o++] = a + PAIR[t];
    }
    row0 += n; hair0 += m;
  }
  return { position, normal, index, color };
}

/** The same thing on his right side. */
function mirrored(s: Shape, other: number[]): Shape {
  const n = s.position.length / 3, two = <A extends Float32Array | Uint8Array>(a: A, f?: (v: number, k: number) => number): A => { const out = new (a.constructor as new (l: number) => A)(a.length * 2); out.set(a); out.set(f ? a.map(f) as A : a, a.length); return out; }, flip = (v: number, k: number) => (k % 3 ? v : -v);
  const index = new Uint16Array(s.index.length * 2); index.set(s.index); for (let k = 0; k < s.index.length; k += 3) for (let c = 0; c < 3; c++) index[s.index.length + k + c] = s.index[k + 2 - c] + n;
  return { position: two(s.position, flip), normal: two(s.normal, flip), index, ...(s.color && { color: two(s.color) }), ...(s.skinIndex && { skinIndex: two(s.skinIndex, (b) => other[b]), skinWeight: two(s.skinWeight!) }) };
}

export async function unpack(file: ArrayBuffer): Promise<Model> {
  let buf = file; const sig = new Uint8Array(buf, 0, 2);   // some servers undo the gzip on the way
  if (sig[0] === 0x1f && sig[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const len = new DataView(buf).getUint32(0, true), { parts, ...rig } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as Rig & { parts: Record<string, MeshInfo | HairInfo> }, data = new Uint8Array(buf, 4 + len);
  const names = rig.bones.map((b) => b[0]), other = names.map((b, k) => { const o = names.indexOf(b.replace(/^[lr](?=[A-Z])/, (s) => (s === 'l' ? 'r' : 'l'))); return o < 0 ? k : o; });
  return { rig, shapes: Object.fromEntries(Object.entries(parts).map(([name, i]) => { const s = 'g' in i ? hairs(data, i) : mesh(data, i); return [name, i.twin ? mirrored(s, other) : s]; })) };
}
/** Everything in it that can be handed to another thread without a copy. */
export const buffersOf = (m: Model): ArrayBuffer[] => Object.values(m.shapes).flatMap((s) => [s.position, s.normal, s.index, s.uv, s.color, s.skinIndex, s.skinWeight, ...Object.values(s.morphs ?? {})].filter((a) => !!a).map((a) => a!.buffer as ArrayBuffer));
