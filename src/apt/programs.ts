import { BackSide, DoubleSide, FrontSide, HalfFloatType, MeshDepthMaterial, Vector3, WebGLRenderTarget, type Camera, type InstancedMesh, type Material, type Mesh, type MeshStandardMaterial, type Object3D, type Scene, type Side, type SkinnedMesh, type WebGLRenderer } from 'three';

/** An off-screen picture of the kind the effects draw into: programs made for the screen itself would be the wrong ones. */
export const tiny = new WebGLRenderTarget(32, 32, { type: HalfFloatType });
const SIDE: Record<Side, Side> = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide };
const kept = new Map<string, MeshDepthMaterial>();   // never thrown away: that would throw the program away too

/** One stand-in for every kind of thing that throws a shadow: the same shape, with the material three.js will draw its shadow with (see WebGLShadowMap.js). */
function shadowsOf(root: Object3D): Object3D[] {
  const found: Object3D[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh; if (!mesh.isMesh || !mesh.castShadow) return;
    for (const m of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as MeshStandardMaterial[]) {
      const side = m.shadowSide ?? SIDE[m.side], key = [side, !!m.map, !!m.alphaMap, m.alphaTest > 0, !!(o as SkinnedMesh).isSkinnedMesh, !!(o as InstancedMesh).isInstancedMesh, !!mesh.geometry.morphAttributes.position].join();
      if (kept.has(key)) continue;
      const dark = new MeshDepthMaterial({ side, map: m.map, alphaMap: m.alphaMap, alphaTest: m.alphaTest }); kept.set(key, dark);
      found.push(Object.create(o, { material: { value: dark as Material } }) as Object3D);
    }
  });
  return found;
}

interface Drawn { groupOrder: number; renderOrder: number; object: Object3D; material: Material; z: number; id: number }
/**
 * The order in which solid things are drawn on a computer, where the graphics card is the slow part: near things first and
 * large ones (walls, floors, the city) last, so what is hidden behind something never gets its light worked out. Saves about
 * a fifth of a frame. three.js on its own measures from the point (0, 0, 0) of a thing, which is the same one for whole rooms.
 */
export function drawNearFirst(gl: WebGLRenderer, camera: Camera) {
  const known = new WeakMap<Object3D, { x: number; y: number; z: number; r: number; frame: number; far: number; big: number }>(), at = new Vector3();
  const place = (o: Object3D) => {
    let q = known.get(o);
    if (!q) {
      const g = (o as Mesh).geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const { center: c, radius: r } = g.boundingSphere!; known.set(o, (q = { x: c.x, y: c.y, z: c.z, r, frame: -1, far: 0, big: 0 }));
    }
    const frame = gl.info.render.frame;
    if (q.frame !== frame) { q.frame = frame; q.far = at.set(q.x, q.y, q.z).applyMatrix4(o.matrixWorld).distanceTo(camera.position); q.big = q.r * o.matrixWorld.getMaxScaleOnAxis() > 3 ? 1 : 0; }
    return q;
  };
  gl.setOpaqueSort((a: Drawn, b: Drawn) => { if (a.groupOrder !== b.groupOrder || a.renderOrder !== b.renderOrder) return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder; const p = place(a.object), q = place(b.object); return p.big - q.big || p.far - q.far || a.id - b.id; });
}

/**
 * The same on a phone, where the processor is the slow part: one program after the other. Left alone, three.js goes by material,
 * and every time the program changes it sends all the lights again. That was most of the work of a frame there.
 */
export function drawByProgram(gl: WebGLRenderer) {
  const known = new WeakMap<Material, number>();
  const program = (m: Material) => { let p = known.get(m); if (p === undefined) { p = (gl.properties.get(m) as { currentProgram?: { id: number } }).currentProgram?.id; if (p === undefined) return 0; known.set(m, p); } return p; };
  gl.setOpaqueSort((a: Drawn, b: Drawn) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material === b.material ? a.z - b.z || a.id - b.id : program(a.material) - program(b.material) || a.material.id - b.material.id));
}

/**
 * Has the graphics driver make all programs a part of the scene needs, side by side, also the ones for its shadows. Left alone,
 * three.js asks for each one the moment it is first drawn, one by one, and everything waits. `into`: what will be drawn into (null: the screen).
 */
export function programsFor(gl: WebGLRenderer, root: Object3D, camera: Camera, scene: Scene, into: WebGLRenderTarget | null = tiny): Promise<unknown> {
  const was = gl.getRenderTarget(), dark = shadowsOf(root), some = { traverse: (f: (o: Object3D) => void) => dark.forEach(f), traverseVisible: () => {} } as unknown as Object3D;
  gl.setRenderTarget(into); const seen = gl.compileAsync(root, camera, scene);
  gl.setRenderTarget(tiny); const shade = dark.length && gl.shadowMap.enabled ? gl.compileAsync(some, camera, Object.create(scene, { fog: { value: null } }) as Scene) : null;   // shadows know no fog
  gl.setRenderTarget(was); return Promise.all([seen, shade]);
}
