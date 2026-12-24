import { describe, expect, it } from 'vitest';
import { BoxGeometry, CylinderGeometry, Matrix4, Mesh, MeshStandardMaterial, Group, PlaneGeometry, Quaternion, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boxShape, fuse, planeShape, roundedShape } from '../src/apt/solids';
import { joined, placed, smooth } from '../src/apt/craft';
import { mergeStatic } from '../src/apt/merge';

/** The largest difference between two shapes, triangle corner by triangle corner. */
const flat = (g: BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const worst = (a: BufferGeometry, b: BufferGeometry, names = ['position', 'normal', 'uv']) => {
  const p = flat(a), q = flat(b); let far = 0;
  for (const n of names) { const x = p.attributes[n].array, y = q.attributes[n].array; expect(x.length, n).toBe(y.length); for (let i = 0; i < x.length; i++) far = Math.max(far, Math.abs(x[i] - y[i])); }
  return far;
};

describe('quick shapes give the same points as three.js', () => {
  it('boxes and planes', () => {
    expect(worst(boxShape(1.2, 0.03, 4), new BoxGeometry(1.2, 0.03, 4))).toBeLessThan(1e-6);
    expect(worst(planeShape(0.7, 2.1), new PlaneGeometry(0.7, 2.1))).toBeLessThan(1e-6);
  });
  it.each([[2, 1.4, 0.05, 0.7, 0.02], [3, 0.6, 0.74, 0.03, 0.01], [3, 0.2, 0.2, 0.2, 0.09], [2, 0.044, 2, 0.5, 0.5]])('a rounded box with %i steps per corner', (seg, w, h, d, r) => {
    const mine = roundedShape(w, h, d, seg, r), theirs = new RoundedBoxGeometry(w, h, d, seg, r);
    expect(worst(mine, theirs)).toBeLessThan(2e-5); expect(mine.attributes.position.count * 4).toBeLessThan(theirs.attributes.position.count);
    theirs.computeBoundingSphere(); const k = mine.boundingSphere!.radius / theirs.boundingSphere!.radius; expect(k).toBeGreaterThan(0.99999); expect(k).toBeLessThan(1.001);   // never too small: it decides what is in the picture
  });
  it('a size never leaks into another one', () => { const a = boxShape(1, 1, 1), b = boxShape(2, 2, 2); expect(a.attributes.position.array[0]).toBe(0.5); expect(b.attributes.position.array[0]).toBe(1); });
});

describe('joining', () => {
  const list = () => [new BoxGeometry(1, 2, 3), new CylinderGeometry(0.2, 0.3, 1, 12), new TorusGeometry(0.4, 0.1, 6, 10).toNonIndexed()];
  const at = (i: number, s = new Vector3(1, 1, 1)) => new Matrix4().compose(new Vector3(i, -i, 0.5 * i), new Quaternion().setFromAxisAngle(new Vector3(0.3, 1, 0.2).normalize(), i + 0.4), s);
  it('puts every part where three.js puts it, also when it is stretched', () => {
    for (const s of [new Vector3(1, 1, 1), new Vector3(1.6, 0.75, 1)]) {
      const mine = fuse(list().map((g, i) => ({ g, m: at(i, s) }))), theirs = mergeGeometries(list().map((g, i) => flat(g).applyMatrix4(at(i, s))))!;
      expect(worst(mine, theirs)).toBeLessThan(1e-5); theirs.computeBoundingSphere(); expect(mine.boundingSphere!.radius).toBeCloseTo(theirs.boundingSphere!.radius, 4);
    }
  });
  it('switches to larger numbers when there are more than 65,535 points', () => {
    const many = fuse(Array.from({ length: 200 }, (_, i) => ({ g: roundedShape(1, 1, 1, 3, 0.1), m: at(i % 5) }))); expect(many.index!.array).toBeInstanceOf(Uint32Array); expect(Math.max(...many.index!.array.slice(-600))).toBe(many.attributes.position.count - 1);
  });
  it('placed() and joined() leave the original alone', () => {
    const g = new CylinderGeometry(0.1, 0.1, 1, 8), was = [...g.attributes.position.array], both = joined([placed(g, 1, 2, 3, 0.2, 0.3, 0.4, 2), placed(g)]);
    expect([...g.attributes.position.array]).toEqual(was); expect(worst(both, mergeGeometries([flat(placed(g, 1, 2, 3, 0.2, 0.3, 0.4, 2)), flat(g)])!)).toBeLessThan(1e-6);
  });
  it('smooth() joins the light across a seam and keeps sharp edges', () => {
    const tube = new CylinderGeometry(1, 1, 1, 8, 1, true), n = smooth(tube).attributes.normal; expect(n.getX(0)).toBeCloseTo(n.getX(8), 5); expect(n.getZ(0)).toBeCloseTo(n.getZ(8), 5);
    const cube = smooth(new BoxGeometry(1, 1, 1)).attributes.normal; for (let i = 0; i < cube.count; i++) expect(Math.max(Math.abs(cube.getX(i)), Math.abs(cube.getY(i)), Math.abs(cube.getZ(i)))).toBeCloseTo(1, 5);
  });
  it('mergeStatic() joins what shares a material and keeps every triangle', () => {
    const room = new Group(), m = new MeshStandardMaterial(), a = new Mesh(new BoxGeometry(1, 1, 1), m), b = new Mesh(roundedShape(1, 1, 1, 2, 0.1), m), c = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()); a.position.x = 3; room.add(a, b, c);
    const tris = (o: Group) => { let n = 0; o.traverse((x) => { const g = (x as Mesh).geometry; if (g) n += (g.index?.count ?? g.attributes.position.count) / 3; }); return n; }, was = tris(room);
    expect(mergeStatic(room, new Set())).toEqual({ before: 3, after: 2 }); expect(tris(room)).toBe(was); expect(room.children).toHaveLength(2);
  });
});
