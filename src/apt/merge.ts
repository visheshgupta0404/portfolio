import { BufferGeometry, Matrix4, Mesh, type Material, type Object3D } from 'three';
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
