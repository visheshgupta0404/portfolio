import { BufferAttribute, Mesh, Vector4, type MeshStandardMaterial } from 'three';
import { fuse, type Piece } from './solids';

/**
 * Small things of one kind that move one by one (the cartridges on the shelf), drawn as one shape: every point knows whose it is,
 * and the graphics card moves it. One draw for all of them instead of one each.
 */
export class Together {
  /** How far each one is from its place (x, y, z), and how much it lights up (w). */
  readonly moved: Vector4[];
  constructor(count: number) { this.moved = Array.from({ length: count }, () => new Vector4(0, 0, 0, 0)); }
  /** `reach`: how far they may move, so the shape is not taken for out of sight. */
  shape(pieces: (Piece & { of: number })[], mat: MeshStandardMaterial, reach: number): Mesh {
    const geo = fuse(pieces), whose = new Float32Array(geo.attributes.position.count), n = this.moved.length, moved = { value: this.moved }; let at = 0;
    for (const p of pieces) { const k = p.g.attributes.position.count; whose.fill(p.of, at, at + k); at += k; }
    geo.setAttribute('whose', new BufferAttribute(whose, 1)); geo.boundingSphere!.radius += reach;
    mat.onBeforeCompile = (s) => {
      s.uniforms.moved = moved;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float whose; uniform vec4 moved[${n}]; varying float vShine;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 mine = moved[int(whose + 0.5)]; transformed += mine.xyz; vShine = mine.w;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShine;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vShine * vec3(0.12, 0.12, 0.16);');
    };
    mat.customProgramCacheKey = () => `together${n}`;
    const m = new Mesh(geo, mat); m.name = 'together'; m.receiveShadow = true; m.raycast = () => {}; return m;
  }
}
