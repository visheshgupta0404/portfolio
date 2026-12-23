import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3, type BufferGeometry, type Material, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Content } from '../data/types';
import * as T from '../game/textures';
import { CPU, swapPicture } from '../game/paint';
import type { WallPicture } from './sharp';
import { fitDetail, type LinkWall } from './linkwall';
import { resumePicture } from './acts';
import { codeScreen, whiteboard, woodFloor } from '../workshop/textures';
import * as A from './textures';
import { DOORS, ROOMS, type RoomId } from './layout';
import { meetingLink, type AptAct } from './acts';
import { capOf, groupSkills, shownExperience, shownProjects, shownWork, station, techOf, uses } from './stack';
import type { Shell } from './shell';
import { iconOf, iconOfUrl } from '../data/icons';

type Mat = MeshStandardMaterial;
const std = (o: { color?: string; map?: Texture; rough?: number; metal?: number; emissive?: string; ei?: number; transparent?: boolean; opacity?: number }): Mat =>
  new MeshStandardMaterial({
    color: new Color(o.color ?? '#ffffff'), map: o.map ?? null, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0,
    emissive: new Color(o.emissive ?? '#000000'), emissiveIntensity: o.ei ?? 1, transparent: o.transparent ?? false, opacity: o.opacity ?? 1,
  });

export interface Clickable { key: string; obj: Object3D; label: string }
export interface Furniture {
  anchors: Record<string, Object3D>;
  clickables: Clickable[];
  /** Shared RGB material (gaming room strips, fans, keyboard): emissive = act colour. */
  led: Mat;
  rugGlow: Mat;
  neon: MeshBasicMaterial;
  /** One screen material per room; main.ts puts a canvas texture on each. */
  screens: Record<'gaming' | 'lab' | 'trophy' | 'server', MeshBasicMaterial>;
  codeTex: Texture;
  carts: { mesh: Object3D; home: Vector3 }[];
  slot: Vector3;
  /** The tech-stack keyboard: one key per skill (and which projects use it), plus the title strip above it. */
  stack: { keys: { mat: MeshBasicMaterial; mesh: Object3D; z: number; used: number[] }[]; head(text: string, color: string): void };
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
  linkWall: LinkWall;
  clock: { tex: CanvasTexture; draw(): void };
  /** Timeline entries shown on the hallway frames (also used by the Essentials page). */
  timeline: { year: string; title: string }[];
}

export function furnish(shell: Shell, c: Content, acts: AptAct[]): Furniture {
  const anchors: Record<string, Object3D> = {};
  const clickables: Clickable[] = [];
  const click = (key: string, obj: Object3D, label: string) => clickables.push({ key, obj, label });
  const R = shell.rooms;
  const anchor = (name: string, x: number, y: number, z: number, parent: Object3D) => { const o = new Object3D(); o.position.set(x, y, z); parent.add(o); anchors[name] = o; };
  const add = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, parent: Object3D, shadow = true) => {
    const mesh = new Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const boxes = new Map<string, RoundedBoxGeometry>();   // identical pieces share one shape
  const rounded = (w: number, h: number, d: number, r: number) => {
    const key = `${w}|${h}|${d}|${r}`;
    let g = boxes.get(key);
    if (!g) boxes.set(key, (g = new RoundedBoxGeometry(w, h, d, 3, r)));
    return g;
  };
  const rbox = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent: Object3D, r = 0.02) =>
    add(rounded(w, h, d, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, parent);
  const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent: Object3D, shadow = true) => add(new BoxGeometry(w, h, d), m, x, y, z, parent, shadow);
  const plane = (w: number, h: number, m: Material, x: number, y: number, z: number, ry: number, parent: Object3D) => {
    const p = add(new PlaneGeometry(w, h), m, x, y, z, parent, false); p.rotation.y = ry; return p;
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
  const oak = std({ color: '#a27b52', rough: 0.6 });
  const white = std({ color: '#e9e6df', rough: 0.6 });
  const fabric = std({ color: '#3d4452', rough: 1 });
  const gold = std({ color: '#d4a531', rough: 0.25, metal: 1 });
  const glass = std({ color: '#a8c4ff', rough: 0.05, metal: 0.2, transparent: true, opacity: 0.06 });
  const accent = c.settings.accent || '#7c3aed';
  const scr = () => new MeshBasicMaterial({ color: new Color(1.1, 1.1, 1.1) });
  const screens = { gaming: scr(), lab: scr(), trophy: scr(), server: scr() };
  const projects = shownProjects(c), work = shownExperience(c), allWork = shownWork(c);
  const plant = (parent: Object3D, x: number, z: number, s = 1) => {
    add(new CylinderGeometry(0.16 * s, 0.12 * s, 0.32 * s, 16), std({ color: '#c2683d', rough: 0.8 }), x, 0.16 * s, z, parent);
    for (let i = 0; i < 5; i++) add(new SphereGeometry((0.2 + (i % 2) * 0.05) * s, 12, 10), std({ color: i % 2 ? '#2f7a3a' : '#3c8f46', rough: 0.9 }), x + Math.cos(i * 1.3) * 0.12 * s, (0.5 + i * 0.12) * s, z + Math.sin(i * 1.3) * 0.12 * s, parent);
  };
  const rug = (parent: Object3D, x: number, z: number, w: number, d: number, m: Material) => { const p = plane(w, d, m, x, 0.006, z, 0, parent); p.rotation.x = -Math.PI / 2; return p; };

  // ============ ABOUT ME ROOM (x −10.5…−3.5, z −7.25…−1.25) ============
  const G = R.gaming;
  box(6.9, 0.03, 0.03, led, -7, 3.12, -7.15, G, false);
  box(0.03, 0.03, 5.9, led, -10.4, 3.12, -4.25, G, false);
  box(0.03, 0.03, 5.9, led, -3.6, 3.12, -4.25, G, false);
  const rugGlow = new MeshStandardMaterial({ map: T.rugBase(), roughness: 1, emissive: new Color('#8b5cf6'), emissiveMap: T.rugMask(), emissiveIntensity: 1.4 });
  rug(G, -7, -4.1, 3.8, 2.6, rugGlow);
  // battle station
  const DZ = -6.75, DX = -7.4;
  rbox(2.7, 0.06, 0.9, black, DX, 0.76, DZ, G);
  for (const x of [DX - 1.3, DX + 1.3]) rbox(0.06, 0.73, 0.8, black, x, 0.365, DZ, G, 0.01);
  box(2.6, 0.02, 0.02, led, DX, 0.72, DZ + 0.44, G, false);
  box(2.8, 0.02, 0.02, led, DX, 1.3, -7.14, G, false);
  rbox(1.4, 0.006, 0.45, std({ color: '#0d0e12', rough: 1 }), DX + 0.15, 0.793, DZ + 0.25, G, 0.003);
  rbox(0.78, 0.03, 0.25, black, DX - 0.05, 0.81, DZ + 0.22, G, 0.01);
  const keys = plane(0.74, 0.21, led, DX - 0.05, 0.827, DZ + 0.22, 0, G); keys.rotation.x = -Math.PI / 2;
  rbox(0.07, 0.035, 0.12, black, DX + 0.6, 0.81, DZ + 0.25, G, 0.02);
  const codeTex = codeScreen(); codeTex.wrapT = RepeatWrapping; codeTex.repeat.set(1, 0.92);
  const status = T.tex(768, 432, (q, w, h) => {
    q.fillStyle = '#0b1020'; q.fillRect(0, 0, w, h);
    q.fillStyle = '#7cc4ff'; q.font = '800 34px ui-monospace, Consolas, monospace'; q.fillText('> CURRENTLY', 32, 64);
    q.fillStyle = '#e8ecf4'; q.font = '500 28px Inter, "Segoe UI", sans-serif';
    T.wrap(q, c.profile.openTo || c.profile.headline, 32, 130, w - 64, 38, 6);
  });
  const monitor = (x: number, ry: number, m: Material, w: number, h: number) => {
    const grp = new Group(); grp.position.set(x, 1.27, -6.98 + Math.abs(ry) * 0.18); grp.rotation.y = ry; G.add(grp);
    rbox(w + 0.04, h + 0.04, 0.035, black, 0, 0, 0, grp, 0.012);
    plane(w, h, m, 0, 0, 0.019, 0, grp);
    add(new CylinderGeometry(0.025, 0.025, 0.42, 12), metal, 0, -h / 2 - 0.17, -0.06, grp);
    rbox(0.32, 0.015, 0.2, metal, 0, -0.5, -0.04, grp, 0.007);
    return grp;
  };
  const mainMon = monitor(DX, 0, screens.gaming, 1.12, 0.63);
  monitor(DX - 1.18, 0.42, new MeshBasicMaterial({ map: codeTex }), 0.9, 0.52);
  monitor(DX + 1.18, -0.42, new MeshBasicMaterial({ map: status }), 0.9, 0.52);
  click('desk', mainMon, 'Battle station: open my terminal');
  anchor('desk', DX, 1.1, -6.9, G);
  // headset, lava lamp, energy can
  add(new CylinderGeometry(0.06, 0.08, 0.02, 20), black, DX - 1.2, 0.8, DZ + 0.2, G);
  add(new CylinderGeometry(0.012, 0.012, 0.36, 10), black, DX - 1.2, 0.98, DZ + 0.2, G);
  const hs = add(new TorusGeometry(0.1, 0.02, 10, 24, Math.PI), black, DX - 1.2, 1.12, DZ + 0.2, G); hs.rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) add(new CylinderGeometry(0.045, 0.045, 0.05, 16), led, DX - 1.2, 1.07, DZ + 0.2 + s * 0.1, G).rotation.x = Math.PI / 2;
  add(new ConeGeometry(0.06, 0.1, 16), metal, DX + 1.2, 0.84, DZ + 0.15, G);
  add(new CylinderGeometry(0.035, 0.055, 0.24, 16), std({ color: '#ff5fa2', emissive: '#ff3d7f', ei: 1.4, transparent: true, opacity: 0.85, rough: 0.1 }), DX + 1.2, 1.01, DZ + 0.15, G);
  add(new ConeGeometry(0.035, 0.06, 16), metal, DX + 1.2, 1.16, DZ + 0.15, G);
  const can = add(new CylinderGeometry(0.028, 0.028, 0.12, 16), std({ color: '#22c55e', metal: 0.8, rough: 0.3 }), DX + 0.95, 0.85, DZ + 0.35, G);
  click('can', can, '3 AM fuel');
  const pc = at(G, -9.25, -6.85);
  rbox(0.26, 0.55, 0.5, black, 0, 0.3, 0, pc, 0.01);
  for (const y of [0.18, 0.42]) add(new TorusGeometry(0.065, 0.012, 8, 24), led, 0, y, 0.2, pc, false);
  plane(0.24, 0.52, glass, 0, 0.3, 0.252, 0, pc);
  click('pc', pc, 'PC build: my stack');
  const chair = at(G, DX, -5.55);
  const seatM = std({ color: '#16171d', rough: 0.7 }), trim = std({ color: accent, rough: 0.6 });
  rbox(0.58, 0.11, 0.56, seatM, 0, 0.5, 0, chair, 0.05);
  rbox(0.56, 0.9, 0.1, seatM, 0, 1.05, 0.31, chair, 0.05).rotation.x = 0.1;
  for (const s of [-1, 1]) rbox(0.06, 0.8, 0.12, trim, s * 0.29, 1.03, 0.3, chair, 0.03).rotation.x = 0.1;
  rbox(0.26, 0.12, 0.1, trim, 0, 1.38, 0.24, chair, 0.05);
  add(new CylinderGeometry(0.03, 0.03, 0.4, 12), metal, 0, 0.27, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rbox(0.3, 0.035, 0.05, black, Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15, chair, 0.015).rotation.y = -a;
    add(new SphereGeometry(0.03, 10, 8), black, Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29, chair);
  }
  click('chair', chair, 'Back to the start');
  const neon = new MeshBasicMaterial({ map: T.neon(c.profile.name.toUpperCase()), color: new Color('#ff4fd8').multiplyScalar(2.2), transparent: true, depthWrite: false });
  plane(2.88, 0.72, neon, DX, 2.65, -7.15, 0, G);
  const ck = document.createElement('canvas'); ck.width = 512; ck.height = 192;
  const clockTex = new CanvasTexture(ck); clockTex.colorSpace = SRGBColorSpace;
  const drawClock = () => {
    const q = ck.getContext('2d', CPU)!, d = new Date();
    q.fillStyle = '#05060a'; q.fillRect(0, 0, 512, 192);
    T.clockFace(q, d);
    clockTex.needsUpdate = true;
  };
  drawClock();
  rbox(0.84, 0.34, 0.05, black, -9.65, 2.7, -7.15, G);
  plane(0.78, 0.29, new MeshBasicMaterial({ map: clockTex, color: new Color(1.6, 1.6, 1.6) }), -9.65, 2.7, -7.12, 0, G);
  const cal = plane(0.6, 0.72, std({ map: T.calendar(), rough: 0.9 }), -9.65, 1.85, -7.16, 0, G);
  click('calendar', cal, 'My timeline');
  const fridge = at(G, -10.1, -2.2, 'e');
  rbox(0.6, 0.9, 0.58, std({ color: '#e9ebf0', rough: 0.35 }), 0, 0.45, 0, fridge, 0.04);
  rbox(0.03, 0.3, 0.03, metal, 0.22, 0.55, 0.3, fridge, 0.01);
  plane(0.3, 0.15, new MeshBasicMaterial({ map: T.fridgeLogo(), color: new Color('#22d3ee').multiplyScalar(1.6), transparent: true }), -0.05, 0.62, 0.292, 0, fridge);
  click('fridge', fridge, 'Mini fridge');
  // console + cartridge rack (the chapter menu)
  rbox(0.9, 0.55, 0.45, walnut, -5.0, 0.275, -6.95, G);
  rbox(0.46, 0.1, 0.3, std({ color: '#2a2d38', rough: 0.4 }), -5.0, 0.6, -6.95, G, 0.03);
  box(0.2, 0.012, 0.04, led, -5.0, 0.652, -6.87, G, false);
  const slot = new Vector3(-5.0, 0.72, -6.95);
  const rows = Math.ceil(acts.length / 4);
  rbox(1.02, 0.42 * rows + 0.2, 0.06, walnut, -5.0, 2.45 - (rows - 1) * 0.21, -7.15, G);
  for (let r = 0; r < rows; r++) rbox(0.98, 0.025, 0.14, walnut, -5.0, 2.45 - r * 0.42 - 0.115, -7.07, G, 0.01);
  const carts: Furniture['carts'] = [];
  acts.forEach((a, i) => {
    const home = new Vector3(-5.36 + (i % 4) * 0.24, 2.45 - Math.floor(i / 4) * 0.42, -7.05);
    const cart = new Group(); cart.position.copy(home); G.add(cart);
    rbox(0.17, 0.2, 0.035, std({ color: '#262833', rough: 0.5 }), 0, 0, 0, cart, 0.012);
    plane(0.14, 0.17, std({ map: T.cartLabel(a.cart, a.color), rough: 0.6 }), 0, 0.005, 0.019, 0, cart);
    carts.push({ mesh: cart, home });
    click(`act:${i}`, cart, `${a.act} · ${a.cart}`);
  });
  // arcade cabinet on the wall shared with the study
  const arc = at(G, -3.95, -5.7, 'w');
  const arcBody = std({ color: '#1b1430', rough: 0.5 });
  rbox(0.8, 1.15, 0.75, arcBody, 0, 0.575, 0.02, arc);
  rbox(0.8, 0.8, 0.5, arcBody, 0, 1.55, -0.1, arc);
  plane(0.6, 0.46, new MeshBasicMaterial({ map: T.arcadeScreen(), color: new Color(1.3, 1.3, 1.3) }), 0, 1.52, 0.155, 0, arc).rotation.x = -0.18;
  plane(0.8, 0.2, new MeshBasicMaterial({ map: T.arcadeMarquee(), color: new Color(1.8, 1.8, 1.8) }), 0, 2.05, 0.16, 0, arc);
  rbox(0.8, 0.06, 0.32, arcBody, 0, 1.17, 0.42, arc).rotation.x = 0.25;
  ['#ef4444', '#22d3ee', '#facc15'].forEach((col, i) => add(new CylinderGeometry(0.022, 0.022, 0.02, 14), std({ color: col, emissive: col, ei: 0.8 }), 0.05 + i * 0.08, 1.22, 0.44, arc));
  for (const s of [-1, 1]) box(0.01, 1.9, 0.02, led, s * 0.405, 1.0, 0.4, arc, false);
  click('arcade', arc, 'Arcade: Guess the Stack');

  // ============ STUDY (x −3.5…3.5, z −7.25…−1.25) ============
  const S = R.study;
  rug(S, 0, -4.4, 3.2, 2.2, std({ map: A.floorTex('carpet'), rough: 1, color: '#c9a27a' }));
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
  const groups = groupSkills(c.skills).slice(0, 5);
  const BW = 3.0, BH = 1.95, HEAD = 0.36, rowH = (BH - HEAD - 0.04) / Math.max(1, groups.length), LABEL = 0.72;
  const sk = at(S, 3.4, -4.72, 'w'); sk.position.y = 1.62;
  rbox(BW + 0.08, BH + 0.08, 0.06, black, 0, 0, -0.03, sk, 0.02);
  const rowY = (r: number) => BH / 2 - HEAD - rowH * (r + 0.5);
  plane(BW, BH, std({ map: A.stackPlate(groups.map((q, r) => ({ name: q.name, y: 0.5 - rowY(r) / BH })), BW / BH), rough: 0.7, emissive: '#ffffff', ei: 0.05 }), 0, 0, 0.004, 0, sk);
  const hc2 = document.createElement('canvas'); hc2.width = 1920; hc2.height = 225; hc2.getContext('2d', CPU)!.scale(1.5, 1.5);
  const headTex = new CanvasTexture(hc2); headTex.colorSpace = SRGBColorSpace; headTex.anisotropy = 16;
  let headKey = '';
  const drawHead = (text: string, color: string) => {
    if (headKey === text + color) return; headKey = text + color;
    const q = hc2.getContext('2d')!; q.fillStyle = '#12151d'; q.fillRect(0, 0, 1280, 150);
    q.fillStyle = color; q.fillRect(20, 134, 1240, 8);
    q.fillStyle = '#fff'; q.font = '800 78px Inter, "Segoe UI", sans-serif'; q.fillText(text, 24, 98, 1230);
    headTex.needsUpdate = true;
  };
  drawHead('My tech stack', '#22d3ee');
  plane(BW - 0.04, (BW - 0.04) * 150 / 1280, new MeshBasicMaterial({ map: headTex, color: new Color(0.74, 0.74, 0.74) }), 0, BH / 2 - HEAD / 2, 0.008, 0, sk);
  const keysOut: Furniture['stack']['keys'] = [];
  let kn = 0;
  groups.forEach((q, r) => {
    const n = Math.max(5, q.tags.length), pitch = (BW - LABEL - 0.06) / n, size = Math.min(pitch - 0.05, rowH - 0.05, 0.4);
    q.tags.forEach((name, i) => {
      const [letters, col] = capOf(name, kn);
      const kg = new Group(); kg.position.set(-BW / 2 + LABEL + pitch * (i + 0.5), rowY(r), 0.05); sk.add(kg);
      rbox(size, size, 0.09, std({ color: new Color(col).multiplyScalar(0.45).getStyle(), rough: 0.7 }), 0, 0, 0, kg, 0.035);
      const map = A.keycap(letters, name, col, iconOf(name)), km = new MeshBasicMaterial({ map, color: new Color(0.6, 0.6, 0.6) });   // unlit, so the logos stay true to colour under the spotlight
      plane(size * 0.86, size * 0.86, km, 0, 0, 0.0465, 0, kg);
      const used = allWork.map((x, j) => (uses(x, name) ? j : -1)).filter((j) => j >= 0);
      keysOut.push({ mat: km, mesh: kg, z: 0.05, used });
      click(`skill:${kn++}`, kg, used.length ? `${name}: used in ${used.map((j) => allWork[j].title).join(', ')}` : name);
    });
  });
  anchor('skills', 3.35, 1.7, -4.72, S);
  // certificates, once there are some
  if (c.certificates?.length) {
    const cab = at(S, 2.45, -6.95);
    rbox(1.2, 0.9, 0.5, oak, 0, 0.45, 0, cab);
    for (let i = 0; i < 3; i++) { rbox(1.1, 0.24, 0.02, std({ color: '#8d6a45', rough: 0.6 }), 0, 0.17 + i * 0.28, 0.255, cab, 0.01); rbox(0.18, 0.025, 0.03, metal, 0, 0.17 + i * 0.28, 0.275, cab, 0.01); }
    click('drawer', cab, 'Certificate drawer');
    c.certificates.slice(0, 3).forEach((cert, i) => plane(0.34, 0.24, std({ map: A.certificate(cert.title), rough: 0.8 }), 2.05 + i * 0.4, 1.35 + (i % 2) * 0.08, -7.15, 0, S));
  } else plant(S, 0.9, -6.8, 1.15);
  const qb = at(S, -1.9, -1.36, 'n'); qb.position.y = 1.55;
  rbox(1.2, 0.84, 0.03, std({ color: '#c9ced6', metal: 0.6, rough: 0.3 }), 0, 0, 0, qb, 0.01);
  plane(1.1, 0.74, std({ map: T.quest([c.profile.openTo.split(/[·.]/)[0]?.trim() || 'Build this apartment', 'Ship the next project', 'Find my Player 2']), rough: 0.6 }), 0, 0, 0.018, 0, qb);
  plant(S, 3.0, -1.75, 0.9);
  anchor('room:study', 0, 1.4, -4.25, S);

  // ============ PROJECT ROOM (x 3.5…10.5, z −7.25…−1.25) ============
  const L = R.lab;
  const stationGlow: Mat[] = [], wallScreens: MeshBasicMaterial[] = [], sharp: Record<string, WallPicture> = {};
  /** A wall screen showing the real app (cropped to 16:10); cover art until, or unless, the picture loads. */
  const appScreen = (p: (typeof projects)[number], cover: number) => {
    const m = new MeshBasicMaterial({ color: new Color(0.3, 0.3, 0.3), map: T.gameCover(p.title, p.subtitle, p.color || accent, p.tech[0] ?? 'project', cover) });
    if (p.image) new TextureLoader().load(p.image, (loaded) => {
      const im = loaded.image as HTMLImageElement; let t: Texture = loaded; const k = im.width / im.height / 1.6;   // a tall picture is cropped at the bottom; a wide one is shown whole, with a dark strip below
      if (k > 1.01) {
        const cv = document.createElement('canvas'); cv.width = im.width; cv.height = Math.round(im.width / 1.6);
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
    q.fillStyle = '#fff'; q.font = '800 66px Inter, "Segoe UI", sans-serif'; q.textAlign = 'left'; q.fillText(text, 6, 84, tw - 12);
  }) }), x, y, z, f, parent);
  projects.forEach((p, i) => {
    const { x, k } = station(i, projects.length), col = p.color || accent;
    rbox(1.4 * k, 0.05, 0.7, std({ color: '#d9dde3', rough: 0.4, metal: 0.2 }), x, 0.76, -6.8, L);
    for (const s of [-1, 1]) box(0.04, 0.74, 0.6, metal, x + s * 0.66 * k, 0.37, -6.8, L);
    const sg = std({ color: '#000000', emissive: col, ei: 1.2 }); stationGlow.push(sg);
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
    wallScreens.push(sm);
    if (p.image) sharp[`project:${i}`] = { mesh: screen, w: SW, h: SH, src: p.image };
    titlePlate(p.title, col, SW, x, 1.95 + SH / 2 + 0.2 * k, -7.15, 0, L);
    click(`project:${i}`, screen, `${p.title}: open the full case study`);
    anchor(`poster:${i}`, x, 1.9, -7.1, L);
    add(new CylinderGeometry(0.03, 0.03, 0.1, 12), std({ color: '#f5f5f5', rough: 0.4 }), x + 0.45 * k, 0.84, -6.65, L);
  });
  // straight ahead as you walk in: work experience
  let workScreen: MeshBasicMaterial | null = null;
  if (work) {
    const xs = at(L, 10.42, -3.9, 'w'); xs.position.y = 1.62;
    rbox(2.48, 1.58, 0.05, black, 0, 0, -0.01, xs, 0.015);
    workScreen = appScreen(work, 2);
    const ws = plane(2.4, 1.5, workScreen, 0, 0, 0.02, 0, xs);
    if (work.image) sharp.experience = { mesh: ws, w: 2.4, h: 1.5, src: work.image };
    click('experience', ws, `${work.title}: open the full story`);
    titlePlate(`Experience: ${work.title}`, work.color || accent, 2.4, 0, 0.99, 0.02, 0, xs);
    anchor('experience', 10.3, 1.7, -3.9, L);
  }
  // the wall beside the study door: the Game Over screen when that story is on, else the project whiteboard
  const wb = at(L, 3.6, -4.4, 'e'); wb.position.y = 1.6;
  if (c.gameOver?.body) {
    rbox(2.5, 1.45, 0.05, black, 0, 0, 0, wb, 0.02);
    click('labscreen', plane(2.4, 1.35, screens.lab, 0, 0, 0.03, 0, wb), 'Game Over… Continue?');
    anchor('labscreen', 3.7, 1.6, -4.4, L);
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
  anchor('room:lab', 7, 1.4, -4.25, L);

  // ============ LEADERSHIP ROOM (x 3.5…10.5, z 1.25…7.25) ============
  const P = R.trophy;
  rug(P, 6.2, 4.0, 3.4, 2.4, std({ map: T.rugBase(), rough: 1, color: '#d8b46a' }));
  const items = c.beyond.items.slice(0, 6);
  const LW = 2.6, LH = LW * 0.65, tc = at(P, 7, 7.2, 'n'); tc.position.y = 1.62;
  rbox(LW + 0.08, LH + 0.08, 0.06, walnut, 0, 0, 0, tc, 0.015);
  plane(LW, LH, new MeshBasicMaterial({ map: A.rosterBoard('Teams I help run', items), color: new Color(0.76, 0.76, 0.76) }), 0, 0, 0.034, 0, tc);
  const trophies: Furniture['trophies'] = [], rosterH = (LH * (832 - 150)) / 832 / Math.max(items.length, 4);
  items.forEach((it, i) => {
    const tg = gold.clone(); tg.emissive = new Color('#ffcc55'); tg.emissiveIntensity = 0;
    const tr = new Group(); tr.position.set(-LW / 2 + 0.22, LH / 2 - (LH * 146) / 832 - rosterH * (i + 1) + 0.045, 0.1); tr.scale.setScalar(Math.min(0.8, rosterH / 0.34)); tc.add(tr);
    add(new CylinderGeometry(0.07, 0.09, 0.05, 20), black, 0, 0, 0, tr);
    add(new CylinderGeometry(0.015, 0.015, 0.1, 10), tg, 0, 0.07, 0, tr);
    add(new CylinderGeometry(0.09, 0.04, 0.14, 20), tg, 0, 0.19, 0, tr);
    for (const s of [-1, 1]) add(new TorusGeometry(0.04, 0.008, 8, 16, Math.PI), tg, s * 0.09, 0.2, 0, tr).rotation.z = s * -Math.PI / 2;
    trophies.push({ mesh: tr, glow: tg, home: tr.position.clone() });
    click(`trophy:${i}`, tr, `${it.role} · ${it.org}`);
  });
  click('coop', tc, 'Teams I help run');
  anchor('trophies', 7, 1.5, 6.9, P);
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
    const ch = at(P, x, z, f);
    rbox(0.8, 0.42, 0.75, std({ color: '#7a2e2e', rough: 0.9 }), 0, 0.3, 0, ch, 0.08);
    rbox(0.8, 0.55, 0.16, std({ color: '#7a2e2e', rough: 0.9 }), 0, 0.72, -0.3, ch, 0.08);
    for (const s of [-1, 1]) rbox(0.14, 0.3, 0.7, std({ color: '#6a2525', rough: 0.9 }), s * 0.36, 0.58, 0, ch, 0.06);
  }
  plant(P, 10.0, 6.8, 1.1);
  anchor('room:trophy', 7, 1.4, 4.25, P);

  // ============ GITHUB ROOM (x −3.5…3.5, z 1.25…7.25) ============
  const V = R.server;
  const mw = at(V, 0, 7.12, 'n'); mw.position.y = 1.68;
  rbox(3.1, 1.785, 0.06, black, 0, 0, 0, mw, 0.02);
  const mwScreen = plane(3.0, 1.6875, screens.server, 0, 0, 0.032, 0, mw);
  click('live', mwScreen, 'My GitHub contribution graph');
  for (const s of [-1, 1]) { const side = at(V, s * 2.3, 6.95, 'n'); side.position.y = 1.75; side.rotation.y += s * 0.35; rbox(1.0, 0.6, 0.04, black, 0, 0, 0, side, 0.01); plane(0.94, 0.54, new MeshBasicMaterial({ map: codeTex, color: new Color(0.9, 1.3, 0.9) }), 0, 0, 0.022, 0, side); }
  anchor('monitorwall', 0, 1.7, 7.0, V);
  const rackLeds = [0, 1, 2].map(() => new MeshBasicMaterial({ color: new Color('#22c55e').multiplyScalar(2) }));
  const stack = ['Python', 'TypeScript', 'Cloudflare', 'Databases', 'AI / ML', 'Linux'].map((s, i) => c.skills[i] ?? s);
  [-1, 1].forEach((side) => [2.6, 3.8, 5.0].forEach((z, j) => {
    const rk = at(V, side * 2.95, z, side < 0 ? 'e' : 'w');
    rbox(0.62, 2.0, 0.8, std({ color: '#111418', rough: 0.5, metal: 0.4 }), 0, 1.0, 0, rk, 0.02);
    plane(0.56, 1.9, std({ map: A.rackFace(stack[(j + (side > 0 ? 3 : 0)) % stack.length]), rough: 0.6, emissive: '#ffffff', ei: 0.1 }), 0, 1.0, 0.405, 0, rk);
    for (let k = 0; k < 8; k++) add(new BoxGeometry(0.025, 0.025, 0.01), rackLeds[(k + j) % 3], 0.2, 0.25 + k * 0.2, 0.41, rk, false);
    click('rack', rk, `Server: ${stack[(j + (side > 0 ? 3 : 0)) % stack.length]}`);
  }));
  anchor('room:server', 0, 1.4, 4.25, V);

  // ============ CONTACT ROOM (x −10.5…−3.5, z 1.25…7.25) ============
  const Lv = R.living;
  // meeting table by the big window
  rug(Lv, -8.95, 4.3, 2.9, 3.2, std({ map: T.rugBase(), rough: 1, color: '#9fb0c8' }));
  rbox(1.05, 0.05, 2.1, walnut, -8.95, 0.75, 4.3, Lv, 0.03);
  for (const z of [3.55, 5.05]) { box(0.7, 0.03, 0.08, black, -8.95, 0.02, z, Lv); box(0.08, 0.72, 0.08, black, -8.95, 0.37, z, Lv); }
  const seatC = std({ color: '#39424f', rough: 0.95 });
  for (const [x, f] of [[-9.8, 'e'], [-8.1, 'w']] as const) for (const z of [3.75, 4.85]) {
    const ch = at(Lv, x, z, f);
    rbox(0.5, 0.08, 0.48, seatC, 0, 0.47, 0, ch, 0.04); rbox(0.48, 0.46, 0.06, seatC, 0, 0.8, -0.22, ch, 0.03);
    add(new CylinderGeometry(0.025, 0.025, 0.42, 10), metal, 0, 0.23, 0, ch); add(new CylinderGeometry(0.22, 0.24, 0.025, 20), black, 0, 0.015, 0, ch);
  }
  for (const z of [3.75, 4.85]) for (const s of [-1, 1]) { const pad = plane(0.2, 0.28, white, -8.95 + s * 0.32, 0.777, z, 0, Lv); pad.rotation.x = -Math.PI / 2; }
  const spk = at(Lv, -8.95, 4.3);
  add(new CylinderGeometry(0.07, 0.08, 0.14, 24), fabric, 0, 0.845, 0, spk);
  const ring = add(new TorusGeometry(0.06, 0.008, 8, 24), new MeshBasicMaterial({ color: new Color('#38bdf8').multiplyScalar(2) }), 0, 0.92, 0, spk, false); ring.rotation.x = Math.PI / 2;
  click('speaker', spk, 'Smart speaker: ask for directions');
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
  if (pic) new TextureLoader().load(pic, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 16; swapPicture(cvM, t); }, undefined, () => { /* keep the drawn page */ });
  const sheet = plane(RW, RH, cvM, 0, 0, 0.012, 0, cv);
  if (pic) sharp.player2 = { mesh: sheet, w: RW, h: RH, src: pic };
  click('resume', sheet, pdf ? 'Read my resume' : 'Open my one-page resume');
  const tag = (text: string, z: number, w: number) => plane(w, w / 8, new MeshBasicMaterial({ map: A.wallTitle(text), transparent: true, color: new Color(0.82, 0.82, 0.82) }), -3.61, 2.43, z, -Math.PI / 2, Lv);
  const headResume = tag('My resume', RZ, RW), headLinks = tag('Find me here', TZ, 1.06);
  const handle = (u: string) => u.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
  const tiles = ([
    ['Email', c.profile.email, `mailto:${c.profile.email}`],
    ['LinkedIn', handle(c.profile.linkedin), c.profile.linkedin],
    ['GitHub', handle(c.profile.github), c.profile.github],
    ['LeetCode', handle(c.profile.leetcode ?? ''), c.profile.leetcode ?? ''],
    ['Book a meeting', 'Pick a time by email', meetingLink(c)],
  ] as const).filter((x) => x[2]);
  const measure = document.createElement('canvas').getContext('2d')!;
  const detailSize = fitDetail(tiles.map((x) => x[1]), (s, size) => { measure.font = `500 ${size}px Inter, "Segoe UI", sans-serif`; return measure.measureText(s).width; });
  // the same texts as real text, laid over the wall while the camera rests here (1000 units per metre)
  const WX = RZ - RW / 2, WW = TZ + 0.53 - WX, TOP = 2.5, WH = 1.76, wallSpot = plane(WW, WH, new MeshBasicMaterial(), -3.612, TOP - WH / 2, WX + WW / 2, -Math.PI / 2, Lv); wallSpot.visible = false; wallSpot.raycast = () => {};
  const head = (text: string, z: number) => ({ text, x: (z - 0.53 - WX) * 1000 + 4.1, y: (TOP - 2.43 - 0.06625) * 1000 + 93.2, size: 74.5 });
  const linkWall: LinkWall = { mesh: wallSpot, w: WW, h: WH, heads: [head('My resume', RZ), head('Find me here', TZ)], tiles: [], detailSize, hide: [headResume, headLinks] };
  tiles.forEach(([label, detail, url], i) => {
    const tg = at(Lv, -3.6, TZ, 'w'); tg.position.y = 1.52 + RH / 2 - 0.127 - i * 0.311;
    rbox(1.08, 0.274, 0.04, black, 0, 0, -0.01, tg, 0.01);
    const icon = iconOfUrl(url) ?? '/icons/web.svg'; linkWall.tiles.push({ x: (TZ - 0.53 - WX) * 1000, y: (TOP - tg.position.y - 0.127) * 1000, w: 1060, label, detail, icon });
    const map = A.linkTile(label, detail, icon, detailSize), tm = new MeshBasicMaterial({ map, color: new Color(0.82, 0.82, 0.82) });   // unlit: stays readable, never glows
    plane(1.06, 0.254, tm, 0, 0, 0.012, 0, tg);
    click(`link:${url}`, tg, label);
  });
  anchor('contact', -3.62, 1.5, 4.6, Lv);
  // bean bag + cat by the window, plants, coat rack by the door
  add(new SphereGeometry(0.6, 28, 20), std({ color: '#3b2a5c', rough: 0.95 }), -9.6, 0.28, 6.4, Lv).scale.set(1, 0.5, 1);
  const cat = at(Lv, -9.6, 6.3); cat.position.y = 0.56; cat.rotation.y = 0.8;
  const fur = std({ color: '#d8873e', rough: 1 });
  add(new SphereGeometry(0.12, 18, 14), fur, 0, 0.05, 0, cat).scale.set(1.6, 0.75, 1);
  add(new SphereGeometry(0.075, 16, 12), fur, 0.18, 0.08, 0.02, cat);
  for (const s of [-1, 1]) add(new ConeGeometry(0.025, 0.05, 8), fur, 0.19, 0.15, 0.02 + s * 0.04, cat);
  add(new TorusGeometry(0.1, 0.018, 8, 20, Math.PI * 1.1), fur, -0.12, 0.02, 0.06, cat).rotation.x = Math.PI / 2;
  click('cat', cat, 'The cat');
  plant(Lv, -10.05, 1.75, 1.1); plant(Lv, -5.6, 6.8, 1.15);
  const coat = at(Lv, -3.95, 6.85);
  add(new CylinderGeometry(0.025, 0.03, 1.8, 10), walnut, 0, 0.9, 0, coat);
  for (let i = 0; i < 4; i++) add(new SphereGeometry(0.035, 8, 6), walnut, Math.cos(i * 1.57) * 0.12, 1.7, Math.sin(i * 1.57) * 0.12, coat);
  add(new CylinderGeometry(0.2, 0.2, 0.03, 20), walnut, 0, 0.015, 0, coat);
  anchor('window', -10.4, 1.6, 4.3, Lv);
  const winHit = plane(4.0, 2.5, new MeshBasicMaterial(), -10.45, 1.6, 4.3, Math.PI / 2, Lv); winHit.visible = false;
  click('player2', winHit, 'The big window');
  anchor('room:living', -7, 1.4, 4.25, Lv);
  anchor('room:gaming', -7, 1.4, -4.25, G);
  // ---- outside the front door: name plate, doorbell, doormat ----
  const outside = shell.porch;
  const bell = new Group(); bell.position.set(0.75, 1.3, 0.09); outside.add(bell);
  rbox(0.08, 0.13, 0.025, white, 0, 0, 0, bell, 0.01);
  add(new CylinderGeometry(0.018, 0.018, 0.02, 16), new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(1.6) }), 0, 0.02, 0.015, bell, false).rotation.x = Math.PI / 2;
  const touch = new Mesh(new PlaneGeometry(0.34, 0.4), new MeshBasicMaterial()); touch.position.z = 0.03; touch.visible = false; touch.userData.hit = true; bell.add(touch);   // easy to hit, also with a finger
  click('doorbell', bell, 'Ring the doorbell');
  const mat = plane(1.0, 0.62, std({ map: A.doormat(), rough: 1 }), 0, 0.008, 0.6, 0, outside); mat.rotation.x = -Math.PI / 2;
  click('mat', mat, 'Welcome mat');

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
  const frames: Furniture['frames'] = [];
  const spots = [-9.3, -4.4, -2.0, 2.0, 4.4, 9.3];
  timeline.forEach((e, i) => {
    const x = spots[i]; const fr = at(H, x, -1.17); fr.position.y = 1.6;
    rbox(0.6, 0.74, 0.03, black, 0, 0, 0, fr, 0.01);
    const fm = std({ map: A.frame(e.year, e.title, ['#f59e0b', '#7c3aed', '#22d3ee', '#ef4444', '#22c55e', '#ffd28a'][i % 6], i), rough: 0.8, emissive: '#ffffff', ei: 0 });
    fm.emissiveMap = fm.map;
    plane(0.54, 0.68, fm, 0, 0, 0.018, 0, fr);
    frames.push({ mat: fm, x });
    click(`frame:${i}`, fr, `${e.year} · ${e.title}`);
  });
  const hc = plane(0.16, 1.9, std({ map: A.heightChart(timeline.map((e) => `${e.year} ${e.title.split(' ').slice(0, 2).join(' ')}`).slice(0, 4)), rough: 0.9 }), -7.72, 1.05, -1.165, 0, H);
  click('height', hc, 'Height chart: how I grew');
  const signs: Furniture['signs'] = [];
  for (const d of DOORS) {
    if (d.b !== 'hall') continue;
    const r = ROOMS.find((x) => x.id === d.a)!;
    const north = d.at < 0;
    const sm = new MeshBasicMaterial({ map: A.roomSign(r.name, r.sees), color: new Color(0.35, 0.35, 0.35) });
    plane(0.9, 0.225, sm, d.c, 2.55, north ? -1.16 : 1.16, north ? 0 : Math.PI, H);
    signs.push({ mat: sm, room: r.id });
  }
  for (let x = -9; x <= 9; x += 3) add(new CylinderGeometry(0.08, 0.1, 0.06, 16), new MeshBasicMaterial({ color: new Color('#fff1d6').multiplyScalar(1.5) }), x, 3.16, 0, H, false);
  rug(H, 0, 0, 18, 1.2, std({ map: woodFloor(), rough: 0.9, color: '#5b3a3a' }));

  // small props only receive shadows (keeps the shadow pass cheap)
  shell.group.updateMatrixWorld(true);
  shell.group.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.castShadow) return;
    m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 0) < 0.3) m.castShadow = false;
  });

  return {
    anchors, clickables, led, rugGlow, neon, screens, codeTex, carts, slot, stack: { keys: keysOut, head: drawHead }, trophies, frames, signs, rackLeds, stationGlow, wallScreens, workScreen, sharp,
    doorbell: bell, linkWall, clock: { tex: clockTex, draw: drawClock }, timeline,
  };
}
