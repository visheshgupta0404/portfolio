import { NEON, NEON_LIGHT, NEON_POWER, NEON_SPILL } from '../data/gold';
import { MONO, signFont } from '../data/font';
import {
  AdditiveBlending, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3, type BufferGeometry, type Material, type Texture, type Vector4,
} from 'three';
import { boxShape, planeShape, roundedShape, type Piece } from './solids';
import { Together } from './together';
import type { Content } from '../data/types';
import * as T from '../game/textures';
import { CPU, blank, isHelper, swapPicture } from '../game/paint';
import type { WallPicture } from './sharp';
import { fitDetail, type LinkWall } from './linkwall';
import { resumePicture } from './acts';
import { codeScreen, walnut as walnutTex, whiteboard } from '../workshop/textures';
import { SHELF, armchair, buildChair, buildDesk, buildShelf, curtain, pool, wash, plant as growPlant, slatWall, type Chair, type Kit, type PlantKind } from './setup';
import * as A from './textures';
import { DOORS, ROOMS, room, type RoomId } from './layout';
import { rolesOf } from '../data/roles';
import { meeting, type AptAct } from './acts';
import { capOf, groupSkills, isFixOnce, shownExperience, shownProjects, shownWork, station, techOf, uses } from './stack';
import type { Shell } from './shell';
import { decor } from './decor';
import { iconOf, iconOfUrl } from '../data/icons';

type Mat = MeshStandardMaterial;
const std = (o: { color?: string; map?: Texture; rough?: number; metal?: number; emissive?: string; ei?: number; transparent?: boolean; opacity?: number }): Mat =>
  new MeshStandardMaterial({
    color: new Color(o.color ?? '#ffffff'), map: o.map ?? null, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0,
    emissive: new Color(o.emissive ?? '#000000'), emissiveIntensity: o.ei ?? 1, transparent: o.transparent ?? false, opacity: o.opacity ?? 1,
  });

/** Builds something in small pieces: every `yield` is a good moment to stop, so the page can answer or draw in between. */
export type Build<T = void> = Generator<void, T, void>;
export interface Clickable { key: string; obj: Object3D; label: string }
export interface Furniture {
  anchors: Record<string, Object3D>;
  clickables: Clickable[];
  /** Places he points at that are not things you can click: a row on a board, a part of a picture. */
  marks: Record<string, Vector3>;
  /** Shared RGB material (gaming room strips, fans, keyboard): emissive = act colour. */
  led: Mat;
  rugGlow: Mat;
  neon: MeshBasicMaterial;
  /** One screen material per room; main.ts puts a canvas texture on each. */
  screens: Record<'gaming' | 'lab' | 'trophy' | 'server', MeshBasicMaterial>;
  /** Which of the story screens exist (one only when its story is switched on). */
  shown: ('gaming' | 'lab')[];
  codeTex: Texture;
  /** `moved`: tells the shape they are drawn with how far each is from its place. */
  carts: { mesh: Object3D; home: Vector3; moved: Vector4 }[];
  /** Materials that must not be shared with anything else. */
  own: Material[];
  slot: Vector3;
  /** The tech-stack keyboard: one key per skill (and which projects use it), plus the title strip above it. */
  stack: { keys: { name: string; mat: MeshBasicMaterial; mesh: Object3D; z: number; used: number[] }[]; head(text: string, color: string): void };
  trophies: { mesh: Object3D; glow: Mat; home: Vector3 }[];
  frames: { mat: Mat; x: number }[];
  signs: { mat: MeshBasicMaterial; room: RoomId }[];
  rackLeds: MeshBasicMaterial[];
  stationGlow: Mat[];
  /** The four project wall screens; the one being shown is bright, the others wait dimmed. */
  wallScreens: MeshBasicMaterial[];
  /** The big work-experience screen in the project room, if there is one. */
  workScreen: MeshBasicMaterial | null;
  /** Pictures with small text, by stop: laid over the wall in full sharpness while the camera rests there. */
  sharp: Record<string, WallPicture>;
  doorbell: Object3D;
  /** What shines at the front door: the bell's button and the ring of light around it; the light under the door, on the frame's foot and on the floor. */
  door: Record<'button' | 'ring' | 'gap' | 'floor', MeshBasicMaterial>;
  /** The light switches, one per room: the part that tips, and the small lamp that shows where it is. */
  switches: { room: RoomId; rocker: Object3D; lamp: MeshBasicMaterial }[];
  /** The red button beside FixOnce that starts the simulated outage: the part that goes in, its warning lamp, and that lamp's light on the wall. */
  breaker: { cap: Object3D; lamp: MeshBasicMaterial; halo: MeshBasicMaterial } | null;
  /** What glows by itself in the project room and goes dim with the power. `k`: how bright it was set last. */
  dims: { m: MeshBasicMaterial; full: Color; k: number }[];
  /** Fetches the picture of the resume: the largest picture and the last one you get to, so it lets everything else go first. */
  loadResume: () => void;
  linkWall: LinkWall | null;
  clock: { tex: CanvasTexture; draw(): void };
  /** The chair he gets up from: the part that turns, and the wheels below it. */
  chair: Chair;
  /** Turning fans and drifting wax. */
  fans: Object3D[]; blobs: Object3D[];
  /** Builds a room. Until then its lists above are empty. The hallway comes with what stands outside the front door. */
  rooms: Record<RoomId, () => Build>;
}

/** The hallway runner: a woven border and a quiet diamond pattern. */
const hallRunner = () => T.tex(2048, 256, (g, w, h, r) => {
  g.fillStyle = '#4c2f38'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(214,170,120,.32)'; g.lineWidth = 2.5; for (let x = -h; x < w + h; x += 64) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 176, h - 40); g.moveTo(x + 176, 40); g.lineTo(x, h - 40); g.stroke(); }
  for (let i = 0; i < 26000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,230,210,.05)' : 'rgba(0,0,0,.10)'; g.fillRect(r() * w, r() * h, 1.5, 3); }
  for (const [y, t, c] of [[0, 14, '#2c1a21'], [20, 5, '#c39a64'], [32, 2.5, '#c39a64']] as const) { g.fillStyle = c; g.fillRect(0, y, w, t); g.fillRect(0, h - y - t, w, t); }
}, 9, [7.5, 1]);

/** The things in the home. Nothing is built yet: `rooms` builds one room at a time, in small pieces, so the front door can open before the last lamp stands. */
export function furnish(shell: Shell, c: Content, acts: AptAct[]): Furniture {
  const anchors: Record<string, Object3D> = {};
  const clickables: Clickable[] = [];
  const click = (key: string, obj: Object3D, label: string) => clickables.push({ key, obj, label });
  const R = shell.rooms;
  // Where the host looks and the spotlight points: known before any of it is built.
  const anchor = (name: string, x: number, y: number, z: number) => { const o = new Object3D(); o.position.set(x, y, z); shell.group.add(o); anchors[name] = o; };
  const add = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, parent: Object3D, shadow = true) => {
    const mesh = new Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const boxes = new Map<string, BufferGeometry>();   // identical pieces share one shape
  const rounded = (w: number, h: number, d: number, r: number) => {
    const key = `${w}|${h}|${d}|${r}`;
    let g = boxes.get(key);
    if (!g) boxes.set(key, (g = roundedShape(w, h, d, 3, r)));
    return g;
  };
  const sameBox = new Map<string, ReturnType<typeof rounded>>();   // the same box is only worked out once
  const rbox = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent: Object3D, r = 0.02) => {
    const k = `${w},${h},${d},${r}`; let g = sameBox.get(k); if (!g) sameBox.set(k, g = rounded(w, h, d, Math.min(r, w / 2.1, h / 2.1, d / 2.1)));
    return add(g, m, x, y, z, parent);
  };
  const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent: Object3D, shadow = true) => add(boxShape(w, h, d), m, x, y, z, parent, shadow);
  const plane = <M extends Material>(w: number, h: number, m: M, x: number, y: number, z: number, ry: number, parent: Object3D) => {
    const p = add(planeShape(w, h), m, x, y, z, parent, false) as Mesh<BufferGeometry, M>; p.rotation.y = ry; return p;
  };
  /** A group placed at (x, z) and turned to face a direction: 'n' (−z), 's' (+z), 'e' (+x), 'w' (−x). */
  const at = (parent: Object3D, x: number, z: number, face: 'n' | 's' | 'e' | 'w' = 's') => {
    const g = new Group(); g.position.set(x, 0, z); g.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face]; parent.add(g); return g;
  };

  // ---------- shared materials ----------
  const led = std({ color: '#000000', emissive: '#8b5cf6', ei: 2.2, rough: 0.4 });
  const black = std({ color: '#121318', rough: 0.45, metal: 0.4 });
  const metal = std({ color: '#9aa1ad', rough: 0.3, metal: 0.85 });
  const walnut = std({ color: '#5a3b26', rough: 0.55 });
  const walnutM = std({ color: '#b98a66', map: walnutTex(), rough: 0.5 });
  const oak = std({ color: '#a27b52', rough: 0.6 });
  const white = std({ color: '#e9e6df', rough: 0.6 });
  const fabric = std({ color: '#3d4452', rough: 1 });
  const gold = std({ color: '#d4a531', rough: 0.25, metal: 1 });
  const glass = std({ color: '#a8c4ff', rough: 0.05, metal: 0.2, transparent: true, opacity: 0.06 });
  const accent = c.settings.accent || '#7c3aed';
  const scr = () => new MeshBasicMaterial({ color: new Color(1.1, 1.1, 1.1) });
  const screens = { gaming: scr(), lab: scr(), trophy: scr(), server: scr() };
  const projects = shownProjects(c), work = shownExperience(c), allWork = shownWork(c);
  const plant = (parent: Object3D, x: number, z: number, s = 1, kind: PlantKind = 'broad', pot = '#b9653f', seed = 1) => growPlant(add, parent, x, 0, z, s, kind, pot, seed);
  const kit: Kit = { led, black, metal, walnut: walnutM, glass, put: add };
  const rug = (parent: Object3D, x: number, z: number, w: number, d: number, m: Material) => { const p = plane(w, d, m, x, 0.006, z, 0, parent); p.rotation.x = -Math.PI / 2; return p; };

  const DX = -7.4;   // the middle of the desk
  anchor('desk', DX, 1.1, -6.9); anchor('skills', 3.35, 1.7, -4.72); anchor('experience', 10.3, 1.7, -3.9); anchor('labscreen', 3.7, 1.6, -4.4); anchor('trophies', 7, 1.5, 6.9); anchor('monitorwall', 0, 1.7, 7.0); anchor('contact', -3.62, 1.5, 4.6); anchor('window', -10.4, 1.6, 4.3);
  projects.forEach((_, i) => anchor(`poster:${i}`, station(i, projects.length).x, 1.9, -7.1));
  for (const r of ROOMS) if (r.id !== 'hall') anchor(`room:${r.id}`, (r.x0 + r.x1) / 2, 1.4, Math.sign(r.z0 + r.z1) * 4.25);
  const codeTex = codeScreen(); codeTex.wrapT = RepeatWrapping; codeTex.repeat.set(1, 0.92);   // code scrolling by: on a side monitor, the study's laptop and in the GitHub room
  const rugGlow = new MeshStandardMaterial({ map: T.rugBase(), roughness: 1, emissive: new Color('#8b5cf6'), emissiveMap: T.rugMask(), emissiveIntensity: 1.4 });
  const neon = new MeshBasicMaterial({ map: T.neon(c.profile.name.toUpperCase()), color: new Color(NEON).multiplyScalar(NEON_POWER), transparent: true, depthWrite: false });
  const ck = blank(); ck.width = 512; ck.height = 192;
  const clockTex = new CanvasTexture(ck); clockTex.colorSpace = SRGBColorSpace;
  const drawClock = () => {
    const q = ck.getContext('2d', CPU)!, d = new Date();
    q.fillStyle = '#05060a'; q.fillRect(0, 0, 512, 192);
    T.clockFace(q, d);
    clockTex.needsUpdate = true;
  };
  drawClock();
  const groups = groupSkills(c.skills).slice(0, 5);
  let dressed: ReturnType<typeof decor> | null = null; const made = () => (dressed ??= decor(kit));
  const dims = (m: MeshBasicMaterial) => { F.dims.push({ m, full: m.color.clone(), k: 1 }); F.own.push(m); };
  // Hidden light along the top of the walls in the other rooms, each in the colour of its room.
  const cove = (g: Object3D, id: 'study' | 'lab' | 'living' | 'server' | 'trophy', color: string, k: number) => {
    const r = room(id), cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, w = r.x1 - r.x0 - 0.2, d = r.z1 - r.z0 - 0.2, m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(1.15) }); let glow: MeshBasicMaterial | null = null;
    if (id === 'lab') dims(m);
    for (const [x, z, len, ry] of [[cx, r.z0 + 0.1, w, 0], [cx, r.z1 - 0.1, w, Math.PI], [r.x0 + 0.1, cz, d, Math.PI / 2], [r.x1 - 0.1, cz, d, -Math.PI / 2]] as const) {
      box(ry % Math.PI ? 0.02 : len, 0.02, ry % Math.PI ? len : 0.02, m, x, 3.13, z, g, false); const w1 = wash(g, color, k, x + Math.sin(ry) * 0.006, z + Math.cos(ry) * 0.006, len, ry, 3.12, 1.5);
      if (id === 'lab') { if (glow) w1.material = glow; else dims(glow = w1.material); }
    }
  };
  /** A wall screen showing the real app (cropped to 16:10); cover art until, or unless, the picture loads. */
  const appScreen = (p: (typeof projects)[number], cover: number) => {
    const m = new MeshBasicMaterial({ color: new Color(0.3, 0.3, 0.3), map: T.gameCover(p.title, p.subtitle, p.color || accent, p.tech[0] ?? 'project', cover) });
    if (p.image && !isHelper()) new TextureLoader().load(p.image, (loaded) => {
      const im = loaded.image as HTMLImageElement; let t: Texture = loaded; const k = im.width / im.height / 1.6;   // a tall picture is cropped at the bottom; a wide one is shown whole, with a dark strip below
      if (k > 1.01) {
        const cv = blank(); cv.width = im.width; cv.height = Math.round(im.width / 1.6);
        const g = cv.getContext('2d', CPU)!; g.fillStyle = '#05070d'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0);
        t = new CanvasTexture(cv);
      }
      t.colorSpace = SRGBColorSpace; t.anisotropy = 16;
      if (k <= 1.01) { t.repeat.set(1, Math.min(1, k)); t.offset.set(0, 1 - Math.min(1, k)); }
      swapPicture(m, t);
    }, undefined, () => { /* keep the cover art */ });
    return m;
  };
  const titlePlate = (text: string, col: string, w: number, x: number, y: number, z: number, f: number, parent: Object3D) => plane(w, w / 6, new MeshBasicMaterial({ transparent: true, color: new Color(0.74, 0.74, 0.74), map: T.tex(768, 128, (q, tw, h) => {
    q.clearRect(0, 0, tw, h); q.fillStyle = col; q.fillRect(0, h - 10, tw, 6);
    q.fillStyle = '#fff'; signFont(q, text, 64, tw - 12); q.textAlign = 'left'; q.fillText(text, 6, 84, tw - 12);
  }) }), x, y, z, f, parent);

  /** A light switch on the wall, beside what you look at in that room: a plate, a rocker, a small lamp. */
  const plate = std({ color: '#a8a49c', rough: 0.6 });
  const lightSwitch = (id: RoomId, x: number, y: number, z: number, face: 'n' | 's' | 'e' | 'w') => {
    const g = at(R[id], x, z, face), rocker = new Group(), lamp = new MeshBasicMaterial({ color: new Color('#ffb347') }); g.position.y = y; g.add(rocker); rocker.position.z = 0.012;
    rbox(0.096, 0.096, 0.012, plate, 0, 0, 0.006, g, 0.012); rbox(0.052, 0.066, 0.010, plate, 0, 0, 0, rocker, 0.006); box(0.016, 0.005, 0.002, lamp, 0, -0.020, 0.0055, rocker, false);
    const touch = new Mesh(planeShape(0.26, 0.3), new MeshBasicMaterial()); touch.position.z = 0.03; touch.visible = false; touch.userData.hit = true; g.add(touch);   // easy to hit, also with a finger
    F.switches.push({ room: id, rocker, lamp }); click(`switch:${id}`, g, 'Light switch');
  };
  /** The big red button beside the name of FixOnce: "Break the server". */
  const breaker = (parent: Object3D, right: number, y: number, SW: number) => {
    const w = SW * 0.42, hh = SW * 0.082, g = at(parent, right - w / 2 - SW * 0.085, -7.165), cap = new Group(), lamp = new MeshBasicMaterial({ color: new Color('#ff5a36').multiplyScalar(0.5) }); g.position.y = y;
    rbox(w + 0.03, hh + 0.03, 0.02, black, 0, 0, 0.004, g, 0.02); g.add(cap);
    rbox(w, hh, 0.034, std({ color: '#c81e1e', rough: 0.42 }), 0, 0, 0.022, cap, 0.022);
    plane(w * 0.94, hh * 0.8, new MeshBasicMaterial({ transparent: true, color: new Color(0.86, 0.86, 0.86), map: T.tex(768, 144, (q, tw, th) => {
      q.clearRect(0, 0, tw, th); q.fillStyle = '#ffffff'; q.font = '800 78px Inter, "Segoe UI", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('Break the server', tw / 2, th / 2 + 4, tw - 30);
    }) }), 0, 0, 0.0402, 0, cap);
    const lx = w / 2 + SW * 0.05; const ring = add(new CylinderGeometry(SW * 0.030, SW * 0.032, 0.02, 24), black, lx, 0, 0.004, g, false); ring.rotation.x = Math.PI / 2;
    const dome = add(new SphereGeometry(SW * 0.023, 20, 12), lamp, lx, 0, 0.014, g, false); dome.scale.z = 0.7;
    const halo = plane(SW * 1.7, SW * 1.1, pool('#ff2a14', 0), 0, 0, 0.018, 0, g); halo.renderOrder = 3; halo.raycast = () => {}; halo.userData.hit = true;   // light, not part of the button
    const touch = new Mesh(planeShape(w + SW * 0.13, hh + 0.08), new MeshBasicMaterial()); touch.position.set(SW * 0.03, 0, 0.05); touch.visible = false; touch.userData.hit = true; g.add(touch);
    F.breaker = { cap, lamp, halo: halo.material }; F.own.push(lamp, halo.material); click('breaker', g, 'Break the server (a simulation)');
  };
  const shine = () => new MeshBasicMaterial({ color: new Color(0, 0, 0), transparent: true, depthWrite: false, blending: AdditiveBlending });

  const F: Furniture = {
    anchors, clickables, marks: {}, led, rugGlow, neon, screens, shown: c.gameOver?.body ? ['gaming', 'lab'] : ['gaming'], codeTex, carts: [], own: [], slot: new Vector3(), stack: { keys: [], head: () => {} }, trophies: [], frames: [], signs: [], rackLeds: [], stationGlow: [],
    wallScreens: [], workScreen: null, sharp: {}, doorbell: shell.porch, door: { button: new MeshBasicMaterial(), ring: pool('#ffd9a0', 0), gap: shine(), floor: pool('#ffc98a', 0) }, switches: [], breaker: null, dims: [], loadResume: () => {}, linkWall: null, chair: { top: new Group(), base: new Group() }, fans: [], blobs: [], clock: { tex: clockTex, draw: drawClock }, rooms: { hall, gaming, study, lab, trophy, server, living },
  };

  function* gaming(): Build {
    // ============ ABOUT ME ROOM (x −10.5…−3.5, z −7.25…−1.25) ============
    const G = R.gaming;
    box(6.9, 0.03, 0.03, led, -7, 3.12, -7.15, G, false);
    box(0.03, 0.03, 5.9, led, -10.4, 3.12, -4.25, G, false);
    box(0.03, 0.03, 5.9, led, -3.6, 3.12, -4.25, G, false);
    rug(G, -7, -4.1, 3.8, 2.6, rugGlow);
    // what those strips do to the walls, the floor and the slats
    const V0 = '#8b5cf6';
    wash(G, V0, 0.42, -7, -7.142, 6.9, 0); wash(G, V0, 0.36, -3.59, -4.25, 5.9, -Math.PI / 2);
    wash(G, V0, 0.55, -7.41, -7.118, 3.3, 0, 0.86, -0.75); plane(4.6, 1.9, pool(NEON_LIGHT, NEON_SPILL), -7.4, 2.60, -7.139, 0, G);
    const spill = plane(5.6, 4.2, pool(V0, 0.20), -7, 0.011, -4.1, 0, G); spill.rotation.x = -Math.PI / 2; spill.receiveShadow = false;
    curtain(kit, G, -7.02, -6.60, -10.30, 0.03, 2.98, '#4a3f63'); curtain(kit, G, -2.84, -2.52, -10.30, 0.03, 2.98, '#4a3f63');
    add(new CylinderGeometry(0.014, 0.014, 4.7, 12), black, -10.30, 3.0, -4.75, G).rotation.x = Math.PI / 2;
    yield;
    // battle station: desk, computer, chair
    slatWall(kit, G, DX - 1.72, DX + 1.70, 0.02, 2.26, -7.168);
    const status = T.tex(768, 432, (q, w, h) => {
      q.fillStyle = '#0b1020'; q.fillRect(0, 0, w, h);
      q.fillStyle = '#7cc4ff'; q.font = `800 48px ${MONO}`; q.fillText('> CURRENTLY', 36, 82);
      q.fillStyle = '#f2f5fb'; q.font = '700 42px Inter, "Segoe UI", sans-serif';
      (c.profile.openTo || c.profile.headline).split('·').slice(0, 3).reduce((y, part) => y + T.wrap(q, part.trim(), 36, y, w - 72, 50, 3) * 50 + 16, 166);
    });
    yield; const desk = yield* buildDesk(kit, G, DX, { main: screens.gaming, code: new MeshBasicMaterial({ map: codeTex }), status: new MeshBasicMaterial({ map: status }) });
    click('desk', desk.main, 'Choose a mode'); click('code', desk.code, 'My terminal');
    lightSwitch('gaming', -9.33, 1.27, -7.168, 's');
    click('can', desk.can, '3 AM fuel');
    click('pc', desk.pc, 'PC build: my stack');
    F.fans.push(...desk.fans); F.blobs.push(...desk.blobs); yield;
    const chair = F.chair = buildChair(kit, G);
    for (const o of [chair.top, chair.base]) o.position.set(DX, 0, -5.95); chair.top.rotation.y = Math.PI;
    click('chair', chair.top, 'Back to the start');
    plane(2.88, 0.72, neon, DX, 2.6, -7.15, 0, G);
    F.marks.name = new Vector3(DX, 2.6, -7.15); F.marks.books = new Vector3(SHELF.x - 0.42, SHELF.boards[1] + 0.12, SHELF.z + 0.05);
    rbox(0.84, 0.34, 0.05, black, -9.65, 2.7, -7.15, G);
    plane(0.78, 0.29, new MeshBasicMaterial({ map: clockTex, color: new Color(1.6, 1.6, 1.6) }), -9.65, 2.7, -7.12, 0, G);
    plane(0.6, 0.72, std({ map: T.calendar(), rough: 0.9 }), -9.65, 1.85, -7.16, 0, G);
    // the shelf unit: a console the cartridges plug into, and the cartridges themselves (the chapter menu)
    yield; F.slot.copy((yield* buildShelf(kit, G)).slot); yield;
    // a mini fridge built into the shelf's cabinet: in sight from the first stop, but easy to miss
    const fridge = at(G, SHELF.x + SHELF.w / 4 - 0.006, SHELF.z + SHELF.d / 2 + 0.012);
    rbox(SHELF.w / 2 - 0.05, 0.47, 0.035, std({ color: '#c9ced8', rough: 0.35, metal: 0.35 }), 0, 0.315, 0, fridge, 0.012);
    rbox(0.022, 0.26, 0.022, metal, -0.27, 0.34, 0.032, fridge, 0.008);
    plane(0.2, 0.1, new MeshBasicMaterial({ map: T.fridgeLogo(), color: new Color('#22d3ee').multiplyScalar(1.5), transparent: true }), 0.12, 0.45, 0.019, 0, fridge);
    click('fridge', fridge, 'Mini fridge');
    // Drawn together, as one shape: 11 cartridges with a case and a label each were a sixth of the work of drawing this room.
    const kin = new Together(acts.length), cases: (Piece & { of: number })[] = [], labels: typeof cases = [], unseen = new MeshBasicMaterial(), down = Math.ceil(acts.length / 4);
    acts.forEach((a, i) => {
      const home = new Vector3(SHELF.x - 0.55 + (i % 4) * 0.215, SHELF.boards[4 - Math.min(2, Math.floor(i / 4))] + 0.103, SHELF.z + 0.03);
      const cart = new Group(); cart.position.copy(home); G.add(cart);
      const hit = new Mesh(boxShape(0.17, 0.2, 0.035), unseen); hit.visible = false; hit.userData.hit = true; cart.add(hit);   // only to point at
      cart.userData.shine = (on: boolean) => { kin.moved[i].w = on ? 1 : 0; };
      cases.push({ of: i, g: rounded(0.17, 0.2, 0.035, 0.012), m: new Matrix4().setPosition(home) });
      const face = planeShape(0.14, 0.17), uv = face.attributes.uv.clone(); for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / down);
      face.setAttribute('uv', uv); labels.push({ of: i, g: face, m: new Matrix4().makeTranslation(home.x, home.y + 0.005, home.z + 0.019) });
      F.carts.push({ mesh: cart, home, moved: kin.moved[i] });
      click(`act:${i}`, cart, a.cart);
    });
    F.own.push(std({ color: '#262833', rough: 0.5 }), std({ map: T.cartLabels(acts.map((a) => [a.cart, a.color])), rough: 0.6 }));
    G.add(kin.shape(cases, F.own[0] as Mat, 1), kin.shape(labels, F.own[1] as Mat, 1));
    yield;
    // arcade cabinet on the wall shared with the study
    const arc = at(G, -3.95, -5.7, 'w');
    const arcBody = std({ color: '#231a3d', rough: 0.4 });
    rbox(0.8, 1.15, 0.75, arcBody, 0, 0.575, 0.02, arc);
    rbox(0.8, 0.8, 0.5, arcBody, 0, 1.55, -0.1, arc);
    plane(0.6, 0.46, new MeshBasicMaterial({ map: T.arcadeScreen(), color: new Color(1.3, 1.3, 1.3) }), 0, 1.52, 0.155, 0, arc).rotation.x = -0.18;
    plane(0.8, 0.2, new MeshBasicMaterial({ map: T.arcadeMarquee(), color: new Color(1.8, 1.8, 1.8) }), 0, 2.05, 0.16, 0, arc);
    rbox(0.8, 0.06, 0.32, arcBody, 0, 1.17, 0.42, arc).rotation.x = 0.25;
    ['#ef4444', '#22d3ee', '#facc15'].forEach((col, i) => add(new CylinderGeometry(0.022, 0.022, 0.02, 14), std({ color: col, emissive: col, ei: 0.8 }), 0.05 + i * 0.08, 1.22, 0.44, arc));
    for (const s of [-1, 1]) box(0.01, 1.9, 0.02, led, s * 0.405, 1.0, 0.4, arc, false);
    click('arcade', arc, 'Arcade: Guess the Stack');
  }

  function* study(): Build {
    // ============ STUDY (x −3.5…3.5, z −7.25…−1.25) ============
    const S = R.study; cove(S, 'study', '#ffb765', 0.24); yield;
    yield* made().study(S); yield;
    // study desk by the back wall: laptop, lamp, books
    rbox(1.7, 0.05, 0.75, oak, -2.0, 0.74, -6.75, S);
    for (const x of [-2.78, -1.22]) box(0.05, 0.72, 0.66, oak, x, 0.36, -6.75, S);
    const lap = at(S, -2.0, -6.72); lap.position.y = 0.775;
    rbox(0.5, 0.02, 0.34, metal, 0, 0, 0.06, lap, 0.008);
    const lid = new Group(); lid.position.set(0, 0.01, -0.11); lid.rotation.x = -0.28; lap.add(lid);
    rbox(0.5, 0.33, 0.015, metal, 0, 0.165, 0, lid, 0.006);
    plane(0.47, 0.3, new MeshBasicMaterial({ map: codeTex }), 0, 0.165, 0.0085, 0, lid);
    add(new CylinderGeometry(0.09, 0.1, 0.02, 20), black, -2.6, 0.775, -6.85, S);
    add(new CylinderGeometry(0.012, 0.012, 0.42, 10), black, -2.6, 0.98, -6.85, S);
    add(new ConeGeometry(0.1, 0.13, 20, 1, true), new MeshStandardMaterial({ color: '#f3b04a', roughness: 0.5, side: 2, emissive: '#ffb347', emissiveIntensity: 0.7 }), -2.6, 1.2, -6.85, S);
    ['#7c3aed', '#0ea5e9', '#f59e0b'].forEach((col, i) => rbox(0.3 - i * 0.02, 0.045, 0.21, std({ color: col, rough: 0.7 }), -1.42, 0.79 + i * 0.046, -6.8, S, 0.006));
    const st = at(S, -2.0, -5.85, 'n');
    rbox(0.46, 0.06, 0.44, fabric, 0, 0.48, 0, st, 0.03); rbox(0.44, 0.42, 0.05, fabric, 0, 0.78, -0.22, st, 0.03);
    for (const x of [-0.18, 0.18]) for (const z of [-0.17, 0.17]) box(0.03, 0.46, 0.03, oak, x, 0.23, z, st);
    const dip = at(S, -2.0, -7.16); dip.position.y = 1.95;
    rbox(1.16, 0.84, 0.03, gold, 0, 0, 0, dip, 0.01);
    plane(1.06, 0.74, std({ map: T.diploma([c.profile.headline, c.profile.location]), rough: 0.8 }), 0, 0, 0.018, 0, dip);
    click('skills', dip, 'Education');
    // the tech-stack wall: a giant keyboard, one key per skill, on the wall shared with the project room
    yield;
    const BW = 3.0, BH = 1.95, HEAD = 0.36, rowH = (BH - HEAD - 0.04) / Math.max(1, groups.length), LABEL = 0.72;
    const sk = at(S, 3.4, -4.72, 'w'); sk.position.y = 1.62;
    rbox(BW + 0.08, BH + 0.08, 0.06, black, 0, 0, -0.03, sk, 0.02);
    const rowY = (r: number) => BH / 2 - HEAD - rowH * (r + 0.5);
    plane(BW, BH, std({ map: A.stackPlate(groups.map((q, r) => ({ name: q.name, y: 0.5 - rowY(r) / BH })), BW / BH), rough: 0.7, emissive: '#ffffff', ei: 0.05 }), 0, 0, 0.004, 0, sk);
    const hc2 = blank(); hc2.width = 1920; hc2.height = 225; hc2.getContext('2d', CPU)!.scale(1.5, 1.5);
    const headTex = new CanvasTexture(hc2); headTex.colorSpace = SRGBColorSpace; headTex.anisotropy = 16;
    let headKey = '';
    const drawHead = (text: string, color: string) => {
      if (headKey === text + color) return; headKey = text + color;
      const q = hc2.getContext('2d')!; q.fillStyle = '#12151d'; q.fillRect(0, 0, 1280, 150);
      q.fillStyle = color; q.fillRect(20, 134, 1240, 8);
      q.fillStyle = '#fff'; signFont(q, text, 74, 1230); q.fillText(text, 24, 98, 1230);
      headTex.needsUpdate = true;
    };
    drawHead('My tech stack', '#22d3ee'); F.stack.head = drawHead;
    plane(BW - 0.04, (BW - 0.04) * 150 / 1280, new MeshBasicMaterial({ map: headTex, color: new Color(0.74, 0.74, 0.74) }), 0, BH / 2 - HEAD / 2, 0.008, 0, sk);
    let kn = 0; F.marks.stack = new Vector3(3.4, 1.62, -4.72);
    for (const [r, q] of groups.entries()) {
      yield; const n = Math.max(5, q.tags.length), pitch = (BW - LABEL - 0.06) / n, size = Math.min(pitch - 0.05, rowH - 0.05, 0.4);
      q.tags.forEach((name, i) => {
        const [letters, col] = capOf(name, kn);
        const kg = new Group(); kg.position.set(-BW / 2 + LABEL + pitch * (i + 0.5), rowY(r), 0.05); sk.add(kg);
        rbox(size, size, 0.09, std({ color: new Color(col).multiplyScalar(0.45).getStyle(), rough: 0.7 }), 0, 0, 0, kg, 0.035);
        const map = A.keycap(letters, name, col, iconOf(name)), km = new MeshBasicMaterial({ map, color: new Color(0.6, 0.6, 0.6) });   // unlit, so the logos stay true to colour under the spotlight
        plane(size * 0.86, size * 0.86, km, 0, 0, 0.0465, 0, kg);
        const used = allWork.map((x, j) => (uses(x, name) ? j : -1)).filter((j) => j >= 0);
        F.stack.keys.push({ name, mat: km, mesh: kg, z: 0.05, used });
        click(`skill:${kn++}`, kg, used.length ? `${name}: used in ${used.map((j) => allWork[j].title).join(', ')}` : name);
      });
    }
    lightSwitch('study', 3.415, 1.25, -3.03, 'w');
    yield;
    // certificates, once there are some
    if (c.certificates?.length) {
      const cab = at(S, 2.45, -6.95);
      rbox(1.2, 0.9, 0.5, oak, 0, 0.45, 0, cab);
      for (let i = 0; i < 3; i++) { rbox(1.1, 0.24, 0.02, std({ color: '#8d6a45', rough: 0.6 }), 0, 0.17 + i * 0.28, 0.255, cab, 0.01); rbox(0.18, 0.025, 0.03, metal, 0, 0.17 + i * 0.28, 0.275, cab, 0.01); }
      click('drawer', cab, 'Certificate drawer');
      c.certificates.slice(0, 3).forEach((cert, i) => plane(0.34, 0.24, std({ map: A.certificate(cert.title), rough: 0.8 }), 2.05 + i * 0.4, 1.35 + (i % 2) * 0.08, -7.15, 0, S));
    } else growPlant(add, S, 1.75, 0, -6.75, 1.3, 'broad', '#4a4d55', 4);
    const qb = at(S, -1.9, -1.36, 'n'); qb.position.y = 1.55;
    rbox(1.2, 0.84, 0.03, std({ color: '#c9ced6', metal: 0.6, rough: 0.3 }), 0, 0, 0, qb, 0.01);
    plane(1.1, 0.74, std({ map: T.quest([c.profile.openTo.split(/[·.]/)[0]?.trim() || 'Build this apartment', 'Ship the next project', 'Find my next team']), rough: 0.6 }), 0, 0, 0.018, 0, qb);
    plant(S, 3.05, -1.55, 0.55);   // small: the door from the Project room opens in front of it
    yield;
    // the cat has the best seat: its own wall shelf above the tech stack
    const perch = at(S, 3.42, -5.72, 'w'); perch.position.y = 2.7;
    rbox(0.62, 0.028, 0.25, oak, 0, 0, 0.125, perch, 0.008); for (const s of [-1, 1]) rbox(0.02, 0.07, 0.16, black, s * 0.22, -0.045, 0.085, perch, 0.004);
    const cat = at(S, 3.28, -5.72, 'w'); cat.position.y = 2.73;
    const fur = std({ color: '#d8873e', rough: 1 });
    add(new SphereGeometry(0.12, 18, 14), fur, 0, 0.05, 0, cat).scale.set(1.6, 0.75, 1);
    add(new SphereGeometry(0.075, 16, 12), fur, 0.18, 0.08, 0.02, cat);
    for (const s of [-1, 1]) add(new ConeGeometry(0.025, 0.05, 8), fur, 0.19, 0.15, 0.02 + s * 0.04, cat);
    add(new TorusGeometry(0.1, 0.018, 8, 20, Math.PI * 1.1), fur, -0.12, 0.02, 0.06, cat).rotation.x = Math.PI / 2;
    click('cat', cat, 'The cat');
  }

  function* lab(): Build {
    // ============ PROJECT ROOM (x 3.5…10.5, z −7.25…−1.25) ============
    const L = R.lab; cove(L, 'lab', '#6aa2ff', 0.26); yield;
    for (const [i, p] of projects.entries()) {
      yield; const { x, k } = station(i, projects.length), col = p.color || accent;
      rbox(1.4 * k, 0.05, 0.7, std({ color: '#d9dde3', rough: 0.4, metal: 0.2 }), x, 0.76, -6.8, L);
      for (const s of [-1, 1]) box(0.04, 0.74, 0.6, metal, x + s * 0.66 * k, 0.37, -6.8, L);
      const sg = std({ color: '#000000', emissive: col, ei: 1.2 }); F.stationGlow.push(sg);
      box(1.36 * k, 0.02, 0.02, sg, x, 0.73, -6.44, L, false);
      const mon = at(L, x, -6.95); mon.position.y = 1.1;
      rbox(0.66, 0.4, 0.03, black, 0, 0, 0, mon, 0.01);
      const pm = std({ map: T.gameCover(p.title, p.subtitle, col, p.tech[0] ?? 'project', i + 3), rough: 0.5, emissive: '#ffffff', ei: 0.35 });
      pm.emissiveMap = pm.map;
      plane(0.26, 0.36, pm, 0, 0, 0.017, 0, mon);
      // the real app, on a big wall screen (16:10), with a name plate above it
      const SW = 1.5 * k, SH = SW * 0.625, sm = appScreen(p, i + 3);
      rbox(SW + 0.05, SH + 0.05, 0.05, black, x, 1.95, -7.15, L, 0.012);
      const screen = plane(SW, SH, sm, x, 1.95, -7.12, 0, L);
      F.wallScreens.push(sm);
      if (p.image) F.sharp[`project:${i}`] = { mesh: screen, w: SW, h: SH, src: p.image };
      dims(titlePlate(p.title, col, SW, x, 1.95 + SH / 2 + 0.2 * k, -7.15, 0, L).material);
      if (isFixOnce(p)) breaker(L, x + SW / 2, 1.95 + SH / 2 + 0.2 * k + 0.004, SW);
      click(`project:${i}`, screen, `${p.title}: open the full case study`);
      add(new CylinderGeometry(0.03, 0.03, 0.1, 12), std({ color: '#f5f5f5', rough: 0.4 }), x + 0.45 * k, 0.84, -6.65, L);
    }
    { const { x, k } = station(0, projects.length || 1); lightSwitch('lab', x + 0.75 * k + 0.1, 1.66, -7.165, 's'); }
    yield;
    // straight ahead as you walk in: work experience
    if (work) {
      const xs = at(L, 10.42, -3.9, 'w'); xs.position.y = 1.62;
      rbox(2.48, 1.58, 0.05, black, 0, 0, -0.01, xs, 0.015);
      F.workScreen = appScreen(work, 2);
      const ws = plane(2.4, 1.5, F.workScreen, 0, 0, 0.02, 0, xs);
      if (work.image) F.sharp.experience = { mesh: ws, w: 2.4, h: 1.5, src: work.image };
      click('experience', ws, `${work.title}: open the full story`);
      titlePlate(`Experience: ${work.title}`, work.color || accent, 2.4, 0, 0.99, 0.02, 0, xs);
    }
    // the wall beside the study door: the Game Over screen when that story is on, else the project whiteboard
    const wb = at(L, 3.6, -4.4, 'e'); wb.position.y = 1.6;
    if (c.gameOver?.body) {
      rbox(2.5, 1.45, 0.05, black, 0, 0, 0, wb, 0.02);
      click('labscreen', plane(2.4, 1.35, screens.lab, 0, 0, 0.03, 0, wb), 'Game Over… Continue?');
    } else {
      rbox(2.0, 1.1, 0.03, std({ color: '#c9ced6', metal: 0.6, rough: 0.3 }), 0, 0, 0, wb, 0.01);
      plane(1.9, 1.0, std({ map: whiteboard(projects.map((p) => p.title)), rough: 0.6 }), 0, 0, 0.018, 0, wb);
    }
    // the bug jar (a fun bonus): glowing "bugs" in a glass jar
    const jar = at(L, 8.9, -1.6, 'n');
    rbox(0.6, 0.78, 0.5, black, 0, 0.39, 0, jar);
    add(new CylinderGeometry(0.12, 0.12, 0.28, 20), glass, 0, 0.92, 0, jar);
    for (let i = 0; i < 5; i++) add(new SphereGeometry(0.018, 8, 6), new MeshBasicMaterial({ color: new Color('#a3ff6a').multiplyScalar(2) }), Math.cos(i * 2) * 0.06, 0.85 + i * 0.03, Math.sin(i * 2) * 0.06, jar, false);
    click('bugjar', jar, 'The bug jar');
    plant(L, 10.0, -1.75, 0.9);
    yield; yield* made().lab(L);
  }

  function* trophy(): Build {
    // ============ LEADERSHIP ROOM (x 3.5…10.5, z 1.25…7.25) ============
    const P = R.trophy; cove(P, 'trophy', '#ffc04d', 0.19); yield;
    const items = rolesOf(c.beyond.items.slice(0, 6));
    yield* made().trophy(P, items.length); F.marks.cups = new Vector3(9.55, 2.13, 6.93); yield;
    const LW = 2.6, LH = LW * 0.65, tc = at(P, 7, 7.04, 'n'); tc.position.y = 1.62;
    rbox(LW + 0.08, LH + 0.08, 0.06, walnut, 0, 0, 0, tc, 0.015);
    plane(LW, LH, new MeshBasicMaterial({ map: A.rosterBoard('Teams I help run', items), color: new Color(0.76, 0.76, 0.76) }), 0, 0, 0.034, 0, tc);
    const back = at(P, 7, 7.13, 'n'); slatWall(kit, back, -1.75, 1.75, 0.02, 2.62, 0, 0.66);
    const rosterH = (LH * (832 - 150)) / 832 / Math.max(items.length, 4);
    items.forEach((it, i) => {
      const tg = gold.clone(); tg.emissive = new Color('#ffcc55'); tg.emissiveIntensity = 0;
      const tr = new Group(); tr.position.set(-LW / 2 + 0.22, LH / 2 - (LH * 146) / 832 - rosterH * (i + 1) + 0.045, 0.1); tr.scale.setScalar(Math.min(0.8, rosterH / 0.34)); tc.add(tr);
      add(new CylinderGeometry(0.07, 0.09, 0.05, 20), black, 0, 0, 0, tr);
      add(new CylinderGeometry(0.015, 0.015, 0.1, 10), tg, 0, 0.07, 0, tr);
      add(new CylinderGeometry(0.09, 0.04, 0.14, 20), tg, 0, 0.19, 0, tr);
      for (const s of [-1, 1]) add(new TorusGeometry(0.04, 0.008, 8, 16, Math.PI), tg, s * 0.09, 0.2, 0, tr).rotation.z = s * -Math.PI / 2;
      F.trophies.push({ mesh: tr, glow: tg, home: tr.position.clone() }); tc.updateWorldMatrix(true, false); F.marks[`row:${i}`] = tc.localToWorld(new Vector3(-0.2, tr.position.y + 0.07, 0.04));
      click(`trophy:${i}`, tr, `${it.role} · ${it.org}${it.past ? ' (past)' : ''}`);
    });
    click('coop', tc, 'Teams I help run'); lightSwitch('trophy', 8.84, 1.25, 7.165, 'n');
    yield;
    // testimonial letters on the wall shared with the GitHub room (shown once real quotes are added)
    const quotes = c.testimonials ?? [];
    quotes.slice(0, 3).forEach((q, i) => {
      const fr = at(P, 3.6, 3.2 + i * 1.3, 'e'); fr.position.y = 1.6;
      rbox(0.56, 0.72, 0.03, walnut, 0, 0, 0, fr, 0.01);
      const lp = plane(0.5, 0.65, std({ map: A.letter(q.quote, q.who), rough: 0.8 }), 0, 0, 0.018, 0, fr);
      click(`letter:${i}`, lp, `Testimonial: ${q.who}`);
    });
    // armchairs + round table
    add(new CylinderGeometry(0.45, 0.45, 0.04, 28), walnut, 5.4, 0.55, 3.7, P);
    add(new CylinderGeometry(0.05, 0.08, 0.53, 12), metal, 5.4, 0.27, 3.7, P);
    for (const [x, z, f] of [[4.4, 3.7, 'e'], [6.4, 3.7, 'w']] as const) {
      armchair(kit, at(P, x, z, f), '#7a3f3a');
    }
  }

  function* server(): Build {
    // ============ GITHUB ROOM (x −3.5…3.5, z 1.25…7.25) ============
    const V = R.server; cove(V, 'server', '#35e08a', 0.11); yield;
    const mb = at(V, 0, 7.13, 'n'); slatWall(kit, mb, -1.95, 1.95, 0.02, 2.75, 0, 0.68);
    const mw = at(V, 0, 7.03, 'n'); mw.position.y = 1.68; F.marks.heat = new Vector3(0, 1.61, 7.0); F.marks.repos = new Vector3(-0.27, 1.02, 7.0);   // where board.ts draws them
    rbox(3.1, 1.785, 0.06, black, 0, 0, 0, mw, 0.02);
    const mwScreen = plane(3.0, 1.6875, screens.server, 0, 0, 0.032, 0, mw);
    click('live', mwScreen, 'Open my GitHub'); lightSwitch('server', 2.1, 1.12, 7.165, 'n');
    for (const s of [-1, 1]) { const side = at(V, s * 2.3, 6.95, 'n'); side.position.y = 1.75; side.rotation.y += s * 0.35; rbox(1.0, 0.6, 0.04, black, 0, 0, 0, side, 0.01); plane(0.94, 0.54, new MeshBasicMaterial({ map: codeTex, color: new Color(0.9, 1.3, 0.9) }), 0, 0, 0.022, 0, side); }
    yield; F.rackLeds.push(...[0, 1, 2].map(() => new MeshBasicMaterial({ color: new Color('#22c55e').multiplyScalar(2) })));
    const stack = ['Python', 'TypeScript', 'Cloudflare', 'Databases', 'AI / ML', 'Linux'].map((s, i) => c.skills[i] ?? s);
    [-1, 1].forEach((side) => [2.6, 3.8, 5.0].forEach((z, j) => {
      const rk = at(V, side * 2.95, z, side < 0 ? 'e' : 'w');
      rbox(0.62, 2.0, 0.8, std({ color: '#111418', rough: 0.5, metal: 0.4 }), 0, 1.0, 0, rk, 0.02);
      plane(0.56, 1.9, std({ map: A.rackFace(stack[(j + (side > 0 ? 3 : 0)) % stack.length]), rough: 0.6, emissive: '#ffffff', ei: 0.1 }), 0, 1.0, 0.405, 0, rk);
      for (let k = 0; k < 8; k++) add(boxShape(0.025, 0.025, 0.01), F.rackLeds[(k + j) % 3], 0.2, 0.25 + k * 0.2, 0.41, rk, false);
      click('rack', rk, `Server: ${stack[(j + (side > 0 ? 3 : 0)) % stack.length]}`);
    }));
  }

  function* living(): Build {
    // ============ CONTACT ROOM (x −10.5…−3.5, z 1.25…7.25) ============
    const Lv = R.living; cove(Lv, 'living', '#ffab66', 0.20); yield;
    yield* made().living(Lv);   // sofa, armchair, coffee table and lamp by the big window
    const spk = at(Lv, -8.85, 4.95); spk.position.y = -0.372;   // on the coffee table
    add(new CylinderGeometry(0.07, 0.08, 0.14, 24), fabric, 0, 0.845, 0, spk);
    const ring = add(new TorusGeometry(0.06, 0.008, 8, 24), new MeshBasicMaterial({ color: new Color('#38bdf8').multiplyScalar(2) }), 0, 0.92, 0, spk, false); ring.rotation.x = Math.PI / 2;
    click('speaker', spk, 'Smart speaker: ask for directions');
    yield;
    // the contact wall: resume on the left, one plaque per link on the right
    const RZ = 4.0, TZ = 5.16, RW = 1.06, RH = RW * 1.414;
    const pdf = c.profile.resume;
    const cv = at(Lv, -3.6, RZ, 'w'); cv.position.y = 1.52;
    rbox(RW + 0.08, RH + 0.08, 0.04, black, 0, 0, -0.01, cv, 0.012);
    const cvM = new MeshBasicMaterial({ color: new Color(0.8, 0.8, 0.8), map: A.resumeSheet({
      name: c.profile.name, line: c.profile.headline,
      parts: [
        { title: 'Education', lines: [c.chapters.find((x) => x.slug === 'fundamentals')?.meta ?? ''].filter(Boolean) },
        { title: 'Technical skills', lines: groups.map((q) => `${q.name}: ${q.tags.join(', ')}`) },
        { title: 'Projects', lines: projects.flatMap((x) => [`${x.title}: ${x.subtitle}`, techOf(x).join(', ')]) },
        { title: 'Leadership', lines: c.beyond.items.map((x) => `${x.role}, ${x.org}`) },
      ],
    }) });
    // an uploaded PDF may come with a picture of its first page under the same name
    const pic = resumePicture(pdf);
    F.loadResume = () => { if (pic) new TextureLoader().load(pic, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 16; swapPicture(cvM, t); }, undefined, () => { /* keep the drawn page */ }); };
    const sheet = plane(RW, RH, cvM, 0, 0, 0.012, 0, cv);
    if (pic) F.sharp.player2 = { mesh: sheet, w: RW, h: RH, src: pic };
    click('resume', sheet, pdf ? 'Read my resume' : 'Open my one-page resume');
    lightSwitch('living', -3.585, 1.88, RZ - RW / 2 - 0.13, 'w');
    const tag = (text: string, z: number, w: number) => plane(w, w / 8, new MeshBasicMaterial({ map: A.wallTitle(text), transparent: true, color: new Color(0.82, 0.82, 0.82) }), -3.61, 2.43, z, -Math.PI / 2, Lv);
    const headResume = tag('My resume', RZ, RW), headLinks = tag('Find me here', TZ, 1.06);
    const handle = (u: string) => u.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
    const tiles = ([
      ['Email', c.profile.email, `mailto:${c.profile.email}`],
      ['LinkedIn', handle(c.profile.linkedin), c.profile.linkedin],
      ['GitHub', handle(c.profile.github), c.profile.github],
      ['LeetCode', handle(c.profile.leetcode ?? ''), c.profile.leetcode ?? ''],
      [meeting(c).plaque, meeting(c).detail, meeting(c).url],
    ] as const).filter((x) => x[2]);
    const measure = blank().getContext('2d')!;
    const detailSize = fitDetail(tiles.map((x) => x[1]), (s, size) => { measure.font = `500 ${size}px Inter, "Segoe UI", sans-serif`; return measure.measureText(s).width; });
    // the same texts as real text, laid over the wall while the camera rests here (1000 units per metre)
    const WX = RZ - RW / 2, WW = TZ + 0.53 - WX, TOP = 2.5, WH = 1.76, wallSpot = plane(WW, WH, new MeshBasicMaterial(), -3.612, TOP - WH / 2, WX + WW / 2, -Math.PI / 2, Lv); wallSpot.visible = false; wallSpot.raycast = () => {};
    const head = (text: string, z: number) => ({ text, x: (z - 0.53 - WX) * 1000 + 4.1, y: (TOP - 2.43 - 0.06625) * 1000 + 93.2, size: 74.5 });
    const linkWall: LinkWall = F.linkWall = { mesh: wallSpot, w: WW, h: WH, heads: [head('My resume', RZ), head('Find me here', TZ)], tiles: [], detailSize, hide: [headResume, headLinks] };
    yield;
    tiles.forEach(([label, detail, url], i) => {
      const tg = at(Lv, -3.6, TZ, 'w'); tg.position.y = 1.52 + RH / 2 - 0.127 - i * 0.311;
      rbox(1.08, 0.274, 0.04, black, 0, 0, -0.01, tg, 0.01);
      const icon = iconOfUrl(url) ?? '/icons/web.svg'; linkWall.tiles.push({ x: (TZ - 0.53 - WX) * 1000, y: (TOP - tg.position.y - 0.127) * 1000, w: 1060, label, detail, icon });
      const map = A.linkTile(label, detail, icon, detailSize), tm = new MeshBasicMaterial({ map, color: new Color(0.82, 0.82, 0.82) });   // unlit: stays readable, never glows
      plane(1.06, 0.254, tm, 0, 0, 0.012, 0, tg);
      click(`link:${url}`, tg, label);
    });
    yield;
    // a plant and the coat rack by the door
    plant(Lv, -10.05, 1.75, 1.1);
    const coat = at(Lv, -3.95, 6.85);
    add(new CylinderGeometry(0.025, 0.03, 1.8, 10), walnut, 0, 0.9, 0, coat);
    for (let i = 0; i < 4; i++) add(new SphereGeometry(0.035, 8, 6), walnut, Math.cos(i * 1.57) * 0.12, 1.7, Math.sin(i * 1.57) * 0.12, coat);
    add(new CylinderGeometry(0.2, 0.2, 0.03, 20), walnut, 0, 0.015, 0, coat);
    const winHit = plane(4.0, 2.5, new MeshBasicMaterial(), -10.45, 1.6, 4.3, Math.PI / 2, Lv); winHit.visible = false;
    click('player2', winHit, 'The big window');
  }

  function* hall(): Build {
    // ---- outside the front door: name plate, doorbell, doormat ----
    const outside = shell.porch;
    const bell = F.doorbell = new Group(); bell.position.set(0.75, 1.3, 0.09); outside.add(bell);
    rbox(0.08, 0.13, 0.025, white, 0, 0, 0, bell, 0.01);
    add(new CylinderGeometry(0.018, 0.018, 0.02, 16), F.door.button, 0, 0.02, 0.015, bell, false).rotation.x = Math.PI / 2;
    plane(0.62, 0.62, F.door.ring, 0.75, 1.32, 0.088, 0, outside).receiveShadow = false;
    // light from inside, once he has switched it on: through the gap below the door, and over the floor in front of it
    box(1.02, 0.014, 0.01, F.door.gap, 0, 0.008, 0.05, outside, false); const over = plane(1.7, 1.1, F.door.floor, 0, 0.012, 0.42, 0, outside); over.rotation.x = -Math.PI / 2; over.receiveShadow = false;
    const touch = new Mesh(planeShape(0.34, 0.4), new MeshBasicMaterial()); touch.position.z = 0.03; touch.visible = false; touch.userData.hit = true; bell.add(touch);   // easy to hit, also with a finger
    click('doorbell', bell, 'Ring the doorbell');
    const mat = plane(1.0, 0.62, std({ map: A.doormat(), rough: 1 }), 0, 0.008, 0.6, 0, outside); mat.rotation.x = -Math.PI / 2;
    click('mat', mat, 'Welcome mat');
    yield;
    // ============ HALLWAY: timeline frames, height chart, room signs ============
    const H = R.hall;
    const proj = projects.map((p) => ({ year: 'BUILD', title: p.title }));
    const tl = c.timeline;
    const timeline = tl?.length ? tl.slice(0, 6) : [
      { year: 'START', title: c.chapters.find((x) => x.slug === 'curious')?.title ?? 'The curious kid' },
      { year: '2024', title: 'B.Tech CSE at BML Munjal University' },
      { year: 'LEARN', title: c.chapters.find((x) => x.slug === 'fundamentals')?.title ?? 'The fundamentals' },
      ...proj.slice(0, 2),
      { year: 'NOW', title: c.profile.openTo.split('·')[0].trim() },
    ].slice(0, 6);
    const spots = [-9.3, -4.4, -2.0, 2.0, 4.4, 9.3];
    timeline.forEach((e, i) => {
      const x = spots[i]; const fr = at(H, x, -1.17); fr.position.y = 1.6;
      rbox(0.6, 0.74, 0.03, black, 0, 0, 0, fr, 0.01);
      const fm = std({ map: A.frame(e.year, e.title, ['#f59e0b', '#7c3aed', '#22d3ee', '#ef4444', '#22c55e', '#ffd28a'][i % 6], i), rough: 0.8, emissive: '#ffffff', ei: 0 });
      fm.emissiveMap = fm.map;
      plane(0.54, 0.68, fm, 0, 0, 0.018, 0, fr);
      F.frames.push({ mat: fm, x });
      click(`frame:${i}`, fr, `${e.year} · ${e.title}`);
    });
    const hc = plane(0.16, 1.9, std({ map: A.heightChart(timeline.map((e) => `${e.year} ${e.title.split(' ').slice(0, 2).join(' ')}`).slice(0, 4)), rough: 0.9 }), -7.72, 1.05, -1.165, 0, H);
    click('height', hc, 'Height chart: how I grew');
    yield;
    for (const d of DOORS) {
      if (d.b !== 'hall') continue;
      const r = ROOMS.find((x) => x.id === d.a)!;
      const north = d.at < 0;
      const sm = new MeshBasicMaterial({ map: A.roomSign(r.name, r.sees), color: new Color(0.35, 0.35, 0.35) });
      plane(0.9, 0.225, sm, d.c, 2.55, north ? -1.16 : 1.16, north ? 0 : Math.PI, H);
      F.signs.push({ mat: sm, room: r.id });
    }
    lightSwitch('hall', -6.27, 1.2, -1.166, 's');
    for (let x = -9; x <= 9; x += 3) add(new CylinderGeometry(0.08, 0.1, 0.06, 16), new MeshBasicMaterial({ color: new Color('#fff1d6').multiplyScalar(1.5) }), x, 3.16, 0, H, false);
    rug(H, 0, 0, 18, 1.2, std({ map: hallRunner(), rough: 1 }));
    // panelled lower walls, wall lamps with their light on the wall, and two plants
    const panelM = std({ color: '#5f5457', rough: 0.6 }), edgeM = std({ color: '#74676a', rough: 0.5 }), warm = new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(1.7) }), onWall = pool('#ffb870', 0.34);
    for (const side of [-1, 1]) {
      yield; const z = side * 1.158;
      for (const [a, b] of [[-10.38, side < 0 ? -7.84 : -7.6], [-6.4, -0.6], [0.6, 6.4], [7.6, 10.38]] as const) {
        const w = b - a, cx = (a + b) / 2, n = Math.max(1, Math.round(w / 0.95)), pw = w / n;
        box(w, 0.92, 0.014, panelM, cx, 0.46, z, H, false); rbox(w, 0.045, 0.034, edgeM, cx, 0.94, z - side * 0.008, H, 0.01).castShadow = false; box(w, 0.12, 0.024, edgeM, cx, 0.06, z - side * 0.004, H, false);
        for (let i = 0; i < n; i++) {
          const px = a + pw * (i + 0.5), hw = pw / 2 - 0.09;
          for (const y of [0.20, 0.82]) box(hw * 2, 0.018, 0.012, edgeM, px, y, z - side * 0.011, H, false);
          for (const s of [-1, 1]) box(0.018, 0.62, 0.012, edgeM, px + s * hw, 0.51, z - side * 0.011, H, false);
        }
      }
      for (const x of side < 0 ? [-5.7, -3.2, 3.2, 5.7] : [-5.0, -1.9, 1.9, 5.0]) {
        const zz = side * 1.165, f = side < 0 ? 0 : Math.PI;
        add(new CylinderGeometry(0.036, 0.036, 0.20, 20), gold, x, 1.78, zz - side * 0.075, H, false); rbox(0.05, 0.05, 0.08, gold, x, 1.78, zz - side * 0.03, H, 0.01).castShadow = false;
        for (const s of [-1, 1]) add(new CylinderGeometry(0.030, 0.030, 0.012, 20), warm, x, 1.78 + s * 0.101, zz - side * 0.075, H, false);
        plane(1.0, 2.2, onWall, x, 1.78, zz - side * 0.012, f, H).renderOrder = 2;
      }
    }
    plant(H, -3.45, 0.93, 0.72, 'blade', '#d9d2c6', 4); plant(H, 3.45, 0.93, 0.72, 'broad', '#d9d2c6', 5);
  }

  return F;
}
