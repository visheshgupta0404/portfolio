import { statSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Model } from '../src/apt/unpack';
import { hostModel } from './model';

let m: Model;
beforeAll(async () => { m = await hostModel(); }, 30_000);

describe('the host’s file', () => {
  it('stays small, because everyone downloads it', () => { expect(statSync('src/apt/models/me.bin').size).toBeLessThan(720 * 1024); });
  it('has every part, with whole triangles that only use points it has', () => {
    expect(Object.keys(m.shapes)).toEqual(['skin', 'hair', 'strand', 'brow', 'teeth', 'tongue', 'top', 'collar', 'jeans', 'shoes', 'laces', 'soles', 'hands']);
    for (const [name, s] of Object.entries(m.shapes)) {
      const n = s.position.length / 3; let most = 0, broken = 0; for (let k = 0; k < s.index.length; k += 3) { const [a, b, c] = [s.index[k], s.index[k + 1], s.index[k + 2]]; most = Math.max(most, a, b, c); if (a === b || b === c || a === c) broken++; }
      expect(most, name).toBe(n - 1); expect(broken, name).toBe(0); expect(s.normal.length, name).toBe(n * 3); expect(s.index.length % 3).toBe(0);
    }
  });
  it('has directions of length one that agree with the surface', () => {
    for (const [name, s] of Object.entries(m.shapes)) {
      let off = 0, against = 0; const p = s.position, q = s.normal;
      for (let k = 0; k < q.length; k += 3) off = Math.max(off, Math.abs(Math.hypot(q[k], q[k + 1], q[k + 2]) - 1));
      for (let k = 0; k < s.index.length; k += 3) {
        const [a, b, c] = [s.index[k] * 3, s.index[k + 1] * 3, s.index[k + 2] * 3], u = [0, 1, 2].map((i) => p[b + i] - p[a + i]), v = [0, 1, 2].map((i) => p[c + i] - p[a + i]), f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (f.reduce((d, x, i) => d + x * (q[a + i] + q[b + i] + q[c + i]), 0) < 0) against++;
      }
      expect(off, name).toBeLessThan(1e-5); expect(against / (s.index.length / 3), name).toBeLessThan(0.05);
    }
  });
  it('is the size of a person and stands on the floor', () => {
    let lo = 9, hi = -9; for (const name of ['skin', 'top', 'jeans', 'soles', 'hands']) for (let k = 1; k < m.shapes[name].position.length; k += 3) { lo = Math.min(lo, m.shapes[name].position[k]); hi = Math.max(hi, m.shapes[name].position[k]); }
    expect(lo).toBeGreaterThan(-0.01); expect(lo).toBeLessThan(0.02); expect(hi).toBeGreaterThan(1.6); expect(hi).toBeLessThan(2);
  });
  it('has skin weights that add up exactly, so the cloth stays smooth', () => {
    const bones = m.rig.bones.length;
    for (const [name, s] of Object.entries(m.shapes)) if (s.skinWeight) { let wrong = 0; for (let k = 0; k < s.skinWeight.length; k += 4) { if (s.skinWeight[k] + s.skinWeight[k + 1] + s.skinWeight[k + 2] + s.skinWeight[k + 3] !== 255) wrong++; for (let i = 0; i < 4; i++) if (s.skinIndex![k + i] >= bones) wrong++; } expect(wrong, name).toBe(0); }
  });
  it('gives the right hand the right bones, mirrored from the left', () => {
    const { position: p, skinIndex: j, skinWeight: w } = m.shapes.hands, half = p.length / 6, name = (v: number, i: number) => m.rig.bones[j![v * 4 + i]][0];
    let wrong = 0; for (let v = 0; v < half; v++) { if (p[v * 3] <= 0 || p[(v + half) * 3] !== -p[v * 3]) wrong++; for (let i = 0; i < 4; i++) if (w![v * 4 + i] && (name(v, i)[0] !== 'l' || name(v + half, i) !== `r${name(v, i).slice(1)}`)) wrong++; }
    expect(wrong).toBe(0);
  });
  it('can open his mouth', () => { const jaw = m.shapes.skin.morphs!.jaw; expect(Math.min(...Array.from({ length: jaw.length / 3 }, (_, v) => jaw[v * 3 + 1]))).toBeLessThan(-0.005); });
});
