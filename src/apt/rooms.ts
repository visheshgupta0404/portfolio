import { type Group, Mesh, PerspectiveCamera, type Material, type Object3D, type Scene, type ShaderMaterial, type Texture, type WebGLRenderer } from 'three';
import { arrived as latePictures, counted, isReplaced, paintNow } from '../game/paint';
import { keepCrisp } from './crisp';
import type { Furniture } from './furnish';
import { ROOMS, type RoomId } from './layout';
import { materialsIn, mergePlain, mergeStatic, shareMaterials } from './merge';
import type { Pictures } from './pictures';
import { programsFor, tiny } from './programs';
import type { Shell } from './shell';

/**
 * Gets the rooms ready one after another, in pieces small enough not to be noticed. The front door only waits for the
 * hallway and the first room. The others follow while you look around, in the order you will visit them.
 */
const MAPS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap'] as const;
/** The pictures a material shows. */
const picturesOf = (m: Material): Texture[] => {
  const q = m as unknown as Record<string, Texture | null | undefined>, own = (m as ShaderMaterial).uniforms as Record<string, { value: unknown }> | undefined;
  return [...MAPS.map((k) => q[k]), ...Object.values(own ?? {}).map((u) => u.value as Texture | null)].filter((t): t is Texture => !!t?.isTexture);
};
const matsOf = (o: Object3D): Material[] => { const m = (o as Mesh).material; return Array.isArray(m) ? m : m ? [m] : []; };
/** Every texture used inside a subtree. */
export const texturesIn = (root: Object3D) => { const found = new Set<Texture>(); root.traverse((o) => { for (const m of matsOf(o)) for (const t of picturesOf(m)) found.add(t); }); return found; };

/** `true`: nothing to do right now, somebody else is still at it: the graphics driver or the painter. */
type Piece = boolean | void;
export type Job = Generator<Piece, void, void>;

export function createRooms(shell: Shell, F: Furniture, scene: Scene, camera: PerspectiveCamera, order: RoomId[], pictures: Pictures) {
  const live = new Set<Material>(materialsIn(scene)), byGroup = new Map<Object3D, RoomId>(ROOMS.map((r) => [shell.rooms[r.id], r.id]));   // walls, floors, sky: they fade one by one, so they are never shared
  for (const m of [F.led, F.rugGlow, F.neon, ...Object.values(F.screens)]) live.add(m);
  const roomOf = (o: Object3D | null) => { for (; o; o = o.parent) { const id = byGroup.get(o); if (id) return id; } return null; };
  const built = new Set<RoomId>(), done = new Set<RoomId>(), queue = [...order], jobs = new Map<RoomId, Job>();
  /** Walls and sky painted together with a room: left out of the picture until then. */
  const hidden = new Map<RoomId, Object3D[]>(), extra = new Map<RoomId, Texture[]>();
  let gl: WebGLRenderer | null = null, last = '';
  const above = new PerspectiveCamera(60, 1, 0.1, 200);
  above.position.set(0, 30, 0.01); above.lookAt(0, 0, 0); above.updateMatrixWorld();

  /** Everything that stands still and shares a material becomes one shape. What moves, fades or is clicked stays by itself. */
  function* tidy(id: RoomId): Job {
    last = `tidy ${id}`;
    const g = shell.rooms[id], first = id === 'hall', root = first ? shell.group : g;
    const all = new Set<Object3D>([
      ...shell.doors.map((d) => d.leaf), ...F.clickables.map((c) => c.obj), ...shell.ceilings,
      ...F.trophies.map((t) => t.mesh), ...F.stack.keys.map((q) => q.mesh), ...F.carts.map((c) => c.mesh), F.chair.top, F.chair.base, ...F.fans, ...F.blobs, ...F.switches.map((s) => s.rocker), ...(F.breaker ? [F.breaker.cap] : []),
    ]), mine = [...all].filter((o) => { const r = roomOf(o); return r === id || (first && !r); });   // the doors and the porch come with the hallway
    // Small things only receive shadows: that keeps drawing the shadows cheap.
    root.updateMatrixWorld(true);
    root.traverse((o) => { const m = o as Mesh; if (!m.isMesh || !m.castShadow) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if ((m.geometry.boundingSphere?.radius ?? 0) < 0.3) m.castShadow = false; });
    // Materials that change, fade or glow when you point at them keep their own instance.
    for (const m of [...F.stationGlow, ...F.rackLeds, ...F.frames.map((f) => f.mat), ...F.signs.map((f) => f.mat), ...F.trophies.map((t) => t.glow), ...F.switches.map((s) => s.lamp), ...Object.values(F.door), ...F.own]) live.add(m);
    const but = (o: Object3D) => new Set([...all].filter((x) => x !== o));
    yield; mergePlain(g, all, live); yield;
    for (const o of mine) mergePlain(o, but(o), live, true);
    mine.forEach((o) => materialsIn(o, live)); shareMaterials(g, live); yield;
    mergeStatic(g, all); yield;
    for (const o of mine) mergeStatic(o, but(o));
    keepCrisp(root);
    // What stands still for good is not worked out anew in every frame, and groups that have become empty go.
    const rest = (o: Object3D) => {
      for (const c of [...o.children]) {
        rest(c); if (all.has(c)) continue;
        if ((c as Group).isGroup && !c.children.length) c.removeFromParent(); else { c.updateMatrix(); c.matrixAutoUpdate = false; }
      }
    };
    for (const o of first ? shell.group.children.filter((c) => c === g || (!byGroup.has(c) && c !== shell.view)) : [g]) rest(o);
  }
  /** The processor's part. Always in the same order, one room after the other: the painter does the same, and the order tells which picture is which. */
  const builder = (function* (): Job { for (const id of order) { for (const b = F.rooms[id](); last = `build ${id}`, !counted(() => b.next()).done;) yield; yield* tidy(id); built.add(id); yield; } })();
  function* build(id: RoomId): Job { while (!built.has(id)) { builder.next(); yield; } }

  /** Hands pictures to the graphics card: the painter's in strips of about 1 MB, so no frame waits for a whole one; the others are painted here and now. */
  function* hand(list: Iterable<Texture>): Job {
    const left = new Set(list); pictures.need(left);
    while (left.size) {
      let tx: Texture | undefined; for (const t of left) if (isReplaced(t) || !pictures.soon(t)) { tx = t; break; }
      if (!tx) { yield true; continue; }   // whichever is finished first
      left.delete(tx); if (isReplaced(tx)) continue;
      const p = pictures.take(tx);
      if (!p) { last = 'picture painted here'; if (paintNow(tx)) tx.needsUpdate = true; gl!.initTexture(tx); yield; continue; }
      const { width: w, height: h, data } = p, GL = gl!.getContext() as WebGL2RenderingContext, rows = Math.max(1, Math.floor(1e6 / (w * 4)));
      last = `picture ${w}×${h}`; tx.image = p; tx.flipY = false; tx.source.dataReady = false; tx.needsUpdate = true; gl!.initTexture(tx);   // room for it, still empty
      const state = gl!.state, own = (gl!.properties.get(tx) as { __webglTexture: WebGLTexture }).__webglTexture;
      for (let y = 0; y < h; y += rows) {
        state.bindTexture(GL.TEXTURE_2D, own); state.pixelStorei(GL.UNPACK_FLIP_Y_WEBGL, false); state.pixelStorei(GL.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); state.pixelStorei(GL.UNPACK_ALIGNMENT, 4);
        GL.texSubImage2D(GL.TEXTURE_2D, 0, 0, y, w, Math.min(rows, h - y), GL.RGBA, GL.UNSIGNED_BYTE, data, y * w * 4);
        if (y + rows >= h) { GL.generateMipmap(GL.TEXTURE_2D); tx.image = null; }   // the graphics card has all of it now
        state.unbindTexture(); yield;
      }
    }
  }
  const programs = (root: Object3D) => programsFor(gl!, root, camera, scene);
  /** Draws one room into the tiny picture, so its shapes reach the graphics card before you walk in. */
  const preview = (id: RoomId) => {
    const was = ROOMS.map((r) => shell.rooms[r.id].visible);
    ROOMS.forEach((r) => { shell.rooms[r.id].visible = r.id === id; });
    gl!.setRenderTarget(tiny); gl!.render(scene, above); gl!.setRenderTarget(null);
    ROOMS.forEach((r, i) => { shell.rooms[r.id].visible = was[i]; });
  };
  /** The graphics card's part of a room. */
  function* load(id: RoomId, asked?: Promise<unknown>): Job {
    last = `programs ${id}`; let made = false; const g = shell.rooms[id]; (asked ?? programs(g)).then(() => { made = true; }, () => { made = true; }); yield;
    while (!made && !asked) yield true;   // pictures would only queue up behind the programs
    yield* hand(new Set([...(extra.get(id) ?? []), ...texturesIn(g)]));
    hidden.get(id)?.forEach((o) => { o.visible = true; }); hidden.delete(id); extra.delete(id);
    while (!made) yield true;
    last = `preview ${id}`; preview(id); done.add(id); const i = queue.indexOf(id); if (i >= 0) queue.splice(i, 1);
  }

  return {
    ready: (id: RoomId) => done.has(id),
    /** For tests: what the last piece of work was. */
    get last() { return last; },
    get left() { return queue.length + latePictures.length; },
    /** For the start: the two halves of a room by themselves. The first needs no graphics card yet. */
    build, load, hand, texturesIn, programs,
    /** The graphics card is there. Returns the pictures seen before any room, without those that belong to one. */
    connect(renderer: WebGLRenderer): Texture[] {
      gl = renderer; const now = new Set<Texture>(), rooms = new Set<Object3D>(Object.values(shell.rooms));
      const owner = (t: Texture) => (t.name !== 'hall' && t.name in shell.rooms ? t.name as RoomId : null);
      const visit = (o: Object3D) => {
        if (rooms.has(o)) return;
        const seen = matsOf(o).flatMap(picturesOf), owners = new Set(seen.map(owner));
        for (const t of seen) { const id = owner(t); if (id) extra.set(id, [...(extra.get(id) ?? []), t]); else now.add(t); }
        // Not painted yet means not in sight yet: leave it out until its room is ready.
        const [id] = owners; if (o.visible && owners.size === 1 && id) { o.visible = false; hidden.set(id, [...(hidden.get(id) ?? []), o]); }
        o.children.forEach(visit);
      };
      visit(scene); return [...now];
    },
    /** This one is needed next. */
    first(id: RoomId) { const i = queue.indexOf(id); if (i < 0) return; if (i > 0) { queue.splice(i, 1); queue.unshift(id); } pictures.next(id); },
    /**
     * Works for about `ms`; at least one piece is done, whatever its size. `card`: may the graphics card be given something to do?
     * Returns whether it was, so the next piece for it can wait until it has finished this one.
     */
    work(ms: number, card = true): boolean {
      const until = performance.now() + ms; let gave = false;
      do {
        const pic = card && latePictures.shift(); if (pic) { last = 'late picture'; if (paintNow(pic)) pic.needsUpdate = true; gl!.initTexture(pic); gave = true; continue; }
        let moved = false;
        for (const id of [...queue]) {
          if (!built.has(id)) { moved = !builder.next().done; break; }
          if (!card) continue;
          let j = jobs.get(id); if (!j) jobs.set(id, j = load(id));
          const r = j.next(); if (r.done || r.value !== true) { moved = gave = true; break; }   // otherwise it waits: go on with the next room
        }
        if (!moved) break;
      } while (performance.now() < until);
      return gave;
    },
  };
}
export type Rooms = ReturnType<typeof createRooms>;
