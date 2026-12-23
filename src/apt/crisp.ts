import { ShaderChunk, type Material, type Mesh, type Object3D, type Texture } from 'three';

/**
 * Text on boards and signs stays crisp when it is drawn smaller than it was painted: each point takes four samples
 * spread inside it, from a sharper copy of the picture, instead of one sample from a softened copy.
 */
const HEAD = `
vec4 crisp(sampler2D t, vec2 uv) {
  vec2 a = dFdx(uv), b = dFdy(uv);
  return 0.25 * (texture2D(t, uv + 0.125 * a + 0.375 * b, -1.0) + texture2D(t, uv - 0.125 * a - 0.375 * b, -1.0) + texture2D(t, uv + 0.375 * a - 0.125 * b, -1.0) + texture2D(t, uv - 0.375 * a + 0.125 * b, -1.0));
}
`;
const MAP = ShaderChunk.map_fragment.replace(/texture2D\(\s*map,/, 'crisp( map,'), GLOW = ShaderChunk.emissivemap_fragment.replace(/texture2D\(\s*emissiveMap,/, 'crisp( emissiveMap,');
type Drawn = Material & { map?: Texture | null; emissiveMap?: Texture | null; isMeshBasicMaterial?: boolean; isMeshStandardMaterial?: boolean };

/** Painted pictures (not repeating patterns, not photos). Returns how many materials were changed. */
export function keepCrisp(root: Object3D): number {
  const done = new Set<Material>();
  root.traverse((o) => {
    for (const m of [(o as Mesh).material ?? []].flat() as Drawn[]) {
      if (done.has(m) || !(m.isMeshBasicMaterial || m.isMeshStandardMaterial) || Object.hasOwn(m, 'onBeforeCompile')) continue;
      const drawn = (t?: Texture | null) => !!t && !!(t as Texture & { isCanvasTexture?: boolean }).isCanvasTexture && t.repeat.x === 1 && t.repeat.y === 1;
      if (!drawn(m.map) && !drawn(m.emissiveMap)) continue;
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${HEAD}`).replace('#include <map_fragment>', MAP).replace('#include <emissivemap_fragment>', GLOW); };
      m.customProgramCacheKey = () => 'crisp'; m.needsUpdate = true; done.add(m);
    }
  });
  return done.size;
}
