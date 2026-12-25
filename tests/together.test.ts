import { Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boxShape } from '../src/apt/solids';
import { Together } from '../src/apt/together';

describe('small things drawn as one shape', () => {
  const kin = new Together(3), at = [0, 1, 2].map((i) => new Vector3(i, 2, 0));
  const mat = new MeshStandardMaterial(), mesh = kin.shape(at.map((p, i) => ({ of: i, g: boxShape(0.2, 0.2, 0.2), m: new Matrix4().setPosition(p) })), mat, 1);
  it('starts with everything in its place and nothing lit up', () => { for (const m of kin.moved) expect(m.toArray()).toEqual([0, 0, 0, 0]); });
  it('knows for every point whose it is', () => {
    const { whose, position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) expect(Math.abs(position.getX(i) - at[whose.getX(i)].x)).toBeLessThan(0.11);
  });
  it('is not taken for out of sight when one of them moves', () => { const s = mesh.geometry.boundingSphere!; expect(s.radius).toBeGreaterThan(s.center.distanceTo(at[0]) + 1); });
  it('is moved by the graphics card, and never clicked itself', () => {
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <emissivemap_fragment>' };
    mat.onBeforeCompile(s as never, null as never); expect(s.uniforms.moved).toEqual({ value: kin.moved }); expect(s.vertexShader).toContain('transformed += mine.xyz'); expect(s.fragmentShader).toContain('vShine');
    const hits: unknown[] = []; (mesh as Mesh).raycast(null as never, hits as never); expect(hits).toHaveLength(0);
  });
});
