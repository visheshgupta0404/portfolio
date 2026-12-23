import { BufferAttribute, BufferGeometry, Color, FrontSide, Matrix4, Mesh, MeshStandardMaterial, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Draw-call diet: inside one room, every static mesh that shares a material (and shadow flags)
 * becomes a single mesh. Integrated GPUs choke on draw calls (435 at the front door before this),
 * not on pixels. Anything that moves, fades, is clicked or is hidden is left alone, and material
 * animations (glows, colours, screens) still work because the material itself is shared.
 */
export function mergeStatic(room: Object3D, keep: Set<Object3D>): { before: number; after: number } {
  room.updateMatrixWorld(true);
  const inv = new Matrix4().copy(room.matrixWorld).invert();
  const groups = new Map<string, Mesh[]>();
  let before = 0;

  const visit = (o: Object3D) => {
    if (keep.has(o) || !o.visible) return;            // skip this whole subtree
    const m = o as Mesh;
    if (m.isMesh && !(m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh && !Array.isArray(m.material)) {
      before++;
      const g = m.geometry as BufferGeometry;
      const ok = g.attributes.position && g.attributes.normal && g.attributes.uv && g.drawRange.count === Infinity && m.matrixWorld.determinant() > 0;
      if (ok) {
        const key = `${(m.material as Material).uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}`;
        (groups.get(key) ?? groups.set(key, []).get(key)!).push(m);
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const c of room.children) visit(c);

  let merged = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      let g = (m.geometry as BufferGeometry).clone();
      if (g.index) g = g.toNonIndexed();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
      g.morphAttributes = {};
      return g.applyMatrix4(new Matrix4().multiplyMatrices(inv, m.matrixWorld));
    });
    const geo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const one = new Mesh(geo, list[0].material);
    one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow;
    one.name = 'merged';
    for (const m of list) m.removeFromParent();
    room.add(one);
    merged += list.length - 1;
  }
  return { before, after: before - merged };
}

/** Plain paint, plastic, metal: no picture on it, no glow, not see-through. */
const isPlain = (m: Material, special: Set<Material>): m is MeshStandardMaterial => {
  const s = m as MeshStandardMaterial & { isMeshPhysicalMaterial?: boolean };
  return !!s.isMeshStandardMaterial && !s.isMeshPhysicalMaterial && !special.has(m) && !s.map && !s.emissiveMap && !s.normalMap && !s.bumpMap && !s.alphaMap && !s.transparent && !s.vertexColors && !s.flatShading
    && s.side === FrontSide && s.emissive.getHex() === 0 && !Object.hasOwn(m, 'onBeforeCompile');
};
/** One material for all plain parts: colour, roughness and metalness come with the shape. */
const plainMaterial = () => {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 feel; varying vec2 vFeel;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeel = feel; vColor.rgb *= vColor.rgb;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFeel;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFeel.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFeel.y;');
  };
  m.customProgramCacheKey = () => 'plain'; return m;
};
let everywhere: MeshStandardMaterial | null = null;
/**
 * Joins all plain parts of a room (or of one movable thing), whatever their colours, into one shape with one material.
 * Most of the time a slow computer needs for a picture goes into the number of separate things, not into their detail.
 * `own`: a material of its own, so it can light up by itself when you point at it.
 */
export function mergePlain(root: Object3D, keep: Set<Object3D>, special: Set<Material>, own = false): number {
  root.updateMatrixWorld(true);
  const inv = new Matrix4().copy(root.matrixWorld).invert(), groups = new Map<string, Mesh[]>();
  const visit = (o: Object3D) => {
    if (keep.has(o) || !o.visible) return;
    const m = o as Mesh;
    if (m.isMesh && !Array.isArray(m.material) && isPlain(m.material, special) && !m.children.length && m.geometry.attributes.normal && m.geometry.drawRange.count === Infinity && m.matrixWorld.determinant() > 0) {
      const key = `${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}`; (groups.get(key) ?? groups.set(key, []).get(key)!).push(m);
    }
    for (const c of o.children) visit(c);
  };
  for (const c of root.children) visit(c);
  let gone = 0, mine: MeshStandardMaterial | null = null; const c = new Color();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map((m) => {
      const src = m.geometry as BufferGeometry, mat = m.material as MeshStandardMaterial, n = src.attributes.position.count, g = new BufferGeometry();
      g.setAttribute('position', src.attributes.position.clone()); g.setAttribute('normal', src.attributes.normal.clone());
      const col = new Uint8Array(n * 3), feel = new Uint8Array(n * 2); c.copy(mat.color);
      // stored like the square root, so the dark tones keep their steps
      const q = [c.r, c.g, c.b].map((v) => Math.round(Math.sqrt(Math.min(1, v)) * 255)); for (let i = 0; i < n; i++) { col.set(q, i * 3); feel[i * 2] = Math.round(mat.roughness * 255); feel[i * 2 + 1] = Math.round(mat.metalness * 255); }
      g.setAttribute('color', new BufferAttribute(col, 3, true)); g.setAttribute('feel', new BufferAttribute(feel, 2, true));
      g.setIndex(src.index ? src.index.clone() : new BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1));
      return g.applyMatrix4(new Matrix4().multiplyMatrices(inv, m.matrixWorld));
    }), false);
    if (!geo) continue;
    const one = new Mesh(geo, own ? (mine ??= plainMaterial()) : (everywhere ??= plainMaterial()));
    one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow; one.name = 'plain';
    for (const m of list) m.removeFromParent();
    root.add(one); gone += list.length - 1;
  }
  return gone;
}

/** Identical-looking materials made separately become one shared instance (so they can merge). */
export function shareMaterials(root: Object3D, live: Set<Material>): number {
  const canon = new Map<string, Material>();
  let replaced = 0;
  const sig = (m: Material) => {
    const x = m as Material & Record<string, unknown> & { color?: { getHexString(): string }; emissive?: { getHexString(): string } };
    const tex = (k: string) => (x[k] as { uuid?: string } | null)?.uuid ?? '';
    return [m.type, x.color?.getHexString(), x.emissive?.getHexString(), x.emissiveIntensity, x.roughness, x.metalness, tex('map'), tex('emissiveMap'),
      tex('alphaMap'), tex('normalMap'), m.side, m.transparent, m.opacity, m.depthWrite, m.alphaTest, x.flatShading, x.vertexColors, m.blending].join('|');
  };
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material) || live.has(mesh.material)) return;
    const k = sig(mesh.material);
    const c = canon.get(k);
    if (!c) canon.set(k, mesh.material);
    else if (c !== mesh.material) { mesh.material = c; replaced++; }
  });
  return replaced;
}

/** Every material inside a subtree. */
export function materialsIn(o: Object3D, into = new Set<Material>()): Set<Material> {
  o.traverse((c) => { const m = (c as Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) into.add(x); });
  return into;
}
