import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3, type BufferGeometry, type Material, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Content } from '../data/types';
import * as T from '../game/textures';
import { codeScreen, whiteboard, woodFloor } from '../workshop/textures';
import * as A from './textures';
import { DOORS, ROOMS, type RoomId } from './layout';
import { SIGN, type AptAct } from './acts';
import type { Shell } from './shell';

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
  screens: Record<AptAct['screenId'], MeshBasicMaterial>;
  codeTex: Texture;
  carts: { mesh: Object3D; home: Vector3 }[];
  slot: Vector3;
  skillNodes: MeshBasicMaterial[];
  trophies: { mesh: Object3D; glow: Mat; home: Vector3 }[];
  frames: { mat: Mat; x: number }[];
  signs: { mat: MeshBasicMaterial; room: RoomId }[];
  rackLeds: MeshBasicMaterial[];
  stationGlow: Mat[];
  /** The four project wall screens; the one being shown is bright, the others wait dimmed. */
  wallScreens: MeshBasicMaterial[];
  doorbell: Object3D;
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
  const rbox = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent: Object3D, r = 0.02) =>
    add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, parent);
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
  const screens = { gaming: scr(), study: scr(), lab: scr(), trophy: scr(), server: scr(), living: scr() };
  const projects = c.projects.filter((p) => p.visible !== false).slice(0, 4);
  const plant = (parent: Object3D, x: number, z: number, s = 1) => {
    add(new CylinderGeometry(0.16 * s, 0.12 * s, 0.32 * s, 16), std({ color: '#c2683d', rough: 0.8 }), x, 0.16 * s, z, parent);
    for (let i = 0; i < 5; i++) add(new SphereGeometry((0.2 + (i % 2) * 0.05) * s, 12, 10), std({ color: i % 2 ? '#2f7a3a' : '#3c8f46', rough: 0.9 }), x + Math.cos(i * 1.3) * 0.12 * s, (0.5 + i * 0.12) * s, z + Math.sin(i * 1.3) * 0.12 * s, parent);
  };
  const rug = (parent: Object3D, x: number, z: number, w: number, d: number, m: Material) => { const p = plane(w, d, m, x, 0.006, z, 0, parent); p.rotation.x = -Math.PI / 2; return p; };

  // ============ GAMING ROOM (x −10.5…−3.5, z −7.25…−1.25) ============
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
  const neon = new MeshBasicMaterial({ map: T.neon('VISHESH.exe'), color: new Color('#ff4fd8').multiplyScalar(2.2), transparent: true, depthWrite: false });
  plane(2.4, 0.6, neon, DX, 2.65, -7.15, 0, G);
  const ck = document.createElement('canvas'); ck.width = 512; ck.height = 192;
  const clockTex = new CanvasTexture(ck); clockTex.colorSpace = SRGBColorSpace;
  const drawClock = () => {
    const q = ck.getContext('2d')!, d = new Date();
    q.fillStyle = '#05060a'; q.fillRect(0, 0, 512, 192);
    q.fillStyle = '#ff4fd8'; q.font = '700 120px ui-monospace, Consolas, monospace'; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, 256, 100);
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
  // the kid's desk with an old CRT (Act I) that later shows the RPG skill menu (Act II)
  rbox(1.4, 0.05, 0.7, oak, -2.2, 0.72, -6.8, S);
  for (const x of [-2.82, -1.58]) for (const z of [-7.08, -6.52]) box(0.05, 0.7, 0.05, oak, x, 0.35, z, S);
  const crt = at(S, -2.2, -6.85);
  rbox(0.62, 0.5, 0.5, std({ map: A.crtBezel(), rough: 0.6 }), 0, 1.0, 0, crt, 0.05);
  const crtScreen = plane(0.5, 0.38, screens.study, 0, 1.0, 0.252, 0, crt);
  click('origin', crtScreen, 'My first computer');
  const calc = at(S, -1.75, -6.6); calc.position.y = 0.75; calc.rotation.x = -1.2;
  rbox(0.16, 0.24, 0.03, std({ color: '#3d4048', rough: 0.6 }), 0, 0.12, 0, calc, 0.01);
  plane(0.12, 0.05, std({ color: '#9fe870', emissive: '#9fe870', ei: 0.6 }), 0, 0.19, 0.016, 0, calc);
  const dip = at(S, -2.2, -7.16); dip.position.y = 2.35;
  rbox(0.76, 0.56, 0.03, gold, 0, 0, 0, dip, 0.01);
  plane(0.68, 0.48, std({ map: T.diploma([c.profile.headline, c.profile.location]), rough: 0.8 }), 0, 0, 0.018, 0, dip);
  click('origin', dip, 'Education');
  // shelf of origins on the wall shared with the gaming room
  const sh = at(S, -3.28, -5.1, 'e');
  rbox(2.2, 2.2, 0.04, walnut, 0, 1.1, -0.18, sh, 0.01);
  for (const s of [-1, 1]) rbox(0.04, 2.2, 0.4, walnut, s * 1.08, 1.1, 0, sh, 0.01);
  for (const y of [0.05, 0.7, 1.3, 1.9, 2.18]) rbox(2.2, 0.035, 0.4, walnut, 0, y, 0, sh, 0.01);
  const atm = at(sh, -0.05, 0); atm.position.y = 1.33;
  rbox(0.22, 0.34, 0.18, std({ color: '#2563eb', rough: 0.5 }), 0, 0.17, 0, atm);
  plane(0.14, 0.09, std({ color: '#0b1020', emissive: '#7cc4ff', ei: 0.9 }), 0, 0.24, 0.091, 0, atm);
  let bx = -1.0;
  for (let i = 0; i < 14; i++) {
    const w = 0.04 + (i % 3) * 0.012, h = 0.24 + (i % 4) * 0.03;
    box(w, h, 0.2, std({ color: ['#7c3aed', '#0ea5e9', '#f59e0b', '#ef4444', '#22c55e', '#e5e7eb'][i % 6], rough: 0.7 }), bx, 0.735 + h / 2, 0, sh);
    bx += w + 0.008;
  }
  ['#ff4fd8', '#22d3ee', '#facc15', '#f97316'].forEach((col, i) => {
    const f = add(new CylinderGeometry(0.035, 0.045, 0.14, 12), std({ color: col, rough: 0.5 }), 0.45 + i * 0.13, 1.4, 0, sh);
    add(new SphereGeometry(0.045, 14, 10), std({ color: col, rough: 0.5 }), 0, 0.11, 0, f);
  });
  add(new SphereGeometry(0.11, 16, 12), gold, -0.7, 2.0, 0, sh);
  click('origin', sh, 'Shelf of origins');
  anchor('origins', -3.1, 1.4, -5.1, S);
  // skill-tree pegboard on the wall shared with the lab
  const { tex: skillTex, nodes } = T.skillBoard(c.skills);
  const sk = at(S, 3.4, -4.8, 'w'); sk.position.y = 1.75;
  rbox(2.62, 1.82, 0.03, black, 0, 0, -0.01, sk, 0.01);
  plane(2.56, 1.76, std({ map: skillTex, rough: 0.8, emissive: '#ffffff', ei: 0.08 }), 0, 0, 0.012, 0, sk);
  const skillNodes = nodes.map(([u, v]) => {
    const m = new MeshBasicMaterial({ color: new Color('#22d3ee').multiplyScalar(0.25) });
    add(new SphereGeometry(0.05, 16, 12), m, (u - 0.5) * 2.56, (0.5 - v) * 1.76, 0.04, sk, false);
    return m;
  });
  click('skills', sk, 'Skill tree');
  anchor('skills', 3.35, 1.75, -4.8, S);
  // certificate drawer cabinet + bookshelf + quest whiteboard
  const cab = at(S, 2.45, -6.95);
  rbox(1.2, 0.9, 0.5, oak, 0, 0.45, 0, cab);
  for (let i = 0; i < 3; i++) { rbox(1.1, 0.24, 0.02, std({ color: '#8d6a45', rough: 0.6 }), 0, 0.17 + i * 0.28, 0.255, cab, 0.01); rbox(0.18, 0.025, 0.03, metal, 0, 0.17 + i * 0.28, 0.275, cab, 0.01); }
  click('drawer', cab, 'Certificate drawer');
  (c.certificates ?? []).slice(0, 3).forEach((cert, i) => plane(0.34, 0.24, std({ map: A.certificate(cert.title), rough: 0.8 }), 2.05 + i * 0.4, 1.35 + (i % 2) * 0.08, -7.15, 0, S));
  const qb = at(S, -1.9, -1.36, 'n'); qb.position.y = 1.55;
  rbox(1.2, 0.84, 0.03, std({ color: '#c9ced6', metal: 0.6, rough: 0.3 }), 0, 0, 0, qb, 0.01);
  plane(1.1, 0.74, std({ map: T.quest([c.profile.openTo.split(/[·.]/)[0]?.trim() || 'Build this apartment', 'Ship the next project', 'Find my Player 2']), rough: 0.6 }), 0, 0, 0.018, 0, qb);
  plant(S, 3.0, -1.75, 0.9);
  anchor('room:study', 0, 1.4, -4.25, S);

  // ============ PROJECT LAB (x 3.5…10.5, z −7.25…−1.25) ============
  const L = R.lab;
  const stationGlow: Mat[] = [], wallScreens: MeshBasicMaterial[] = [];
  projects.forEach((p, i) => {
    const x = 4.75 + i * 1.65, col = p.color || accent;
    rbox(1.4, 0.05, 0.7, std({ color: '#d9dde3', rough: 0.4, metal: 0.2 }), x, 0.76, -6.8, L);
    for (const s of [-1, 1]) box(0.04, 0.74, 0.6, metal, x + s * 0.66, 0.37, -6.8, L);
    const sg = std({ color: '#000000', emissive: col, ei: 1.2 }); stationGlow.push(sg);
    box(1.36, 0.02, 0.02, sg, x, 0.73, -6.44, L, false);
    const mon = at(L, x, -6.95); mon.position.y = 1.1;
    rbox(0.66, 0.4, 0.03, black, 0, 0, 0, mon, 0.01);
    const pm = std({ map: T.gameCover(p.title, p.subtitle, col, p.tech[0] ?? 'project', i + 3), rough: 0.5, emissive: '#ffffff', ei: 0.35 });
    pm.emissiveMap = pm.map;
    plane(0.26, 0.36, pm, 0, 0, 0.017, 0, mon);
    // the real app, on a big wall screen (16:10), with a name plate above it
    const SW = 1.5, SH = SW * 0.625;
    rbox(SW + 0.05, SH + 0.05, 0.05, black, x, 1.95, -7.15, L, 0.012);
    const sm = new MeshBasicMaterial({ color: new Color(0.3, 0.3, 0.3), map: T.gameCover(p.title, p.subtitle, col, p.tech[0] ?? 'project', i + 3) });
    if (p.image) new TextureLoader().load(p.image, (t) => {
      const im = t.image as HTMLImageElement, k = im.width / im.height / 1.6;   // fill the screen, crop the rest from the bottom / right
      t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
      if (k > 1) t.repeat.set(1 / k, 1); else { t.repeat.set(1, k); t.offset.set(0, 1 - k); }
      sm.map?.dispose(); sm.map = t; sm.needsUpdate = true;
    }, undefined, () => { /* keep the cover art */ });
    const screen = plane(SW, SH, sm, x, 1.95, -7.12, 0, L);
    wallScreens.push(sm);
    const plate = T.tex(768, 128, (q, w, h) => {
      q.clearRect(0, 0, w, h); q.fillStyle = col; q.fillRect(0, h - 10, w, 6);
      q.fillStyle = '#fff'; q.font = '800 66px Inter, "Segoe UI", sans-serif'; q.textAlign = 'left'; q.fillText(p.title, 6, 84);
    });
    plane(SW, 0.25, new MeshBasicMaterial({ map: plate, transparent: true, color: new Color(0.85, 0.85, 0.85) }), x, 2.62, -7.15, 0, L);
    click(`project:${i}`, screen, `${p.title}: open the full case study`);
    anchor(`poster:${i}`, x, 1.9, -7.1, L);
    add(new CylinderGeometry(0.03, 0.03, 0.1, 12), std({ color: '#f5f5f5', rough: 0.4 }), x + 0.45, 0.84, -6.65, L);
  });
  const labScr = at(L, 10.38, -4.0, 'w'); labScr.position.y = 1.7;
  rbox(2.5, 1.45, 0.05, black, 0, 0, 0, labScr, 0.02);
  const labScreen = plane(2.4, 1.35, screens.lab, 0, 0, 0.03, 0, labScr);
  click('labscreen', labScreen, 'Game Over… Continue?');
  anchor('labscreen', 10.3, 1.6, -4.0, L);
  const wb = at(L, 3.6, -4.6, 'e'); wb.position.y = 1.6;
  rbox(2.0, 1.1, 0.03, std({ color: '#c9ced6', metal: 0.6, rough: 0.3 }), 0, 0, 0, wb, 0.01);
  plane(1.9, 1.0, std({ map: whiteboard(projects.map((p) => p.title)), rough: 0.6 }), 0, 0, 0.018, 0, wb);
  // the bug jar (a fun bonus): glowing "bugs" in a glass jar
  const jar = at(L, 9.9, -5.9);
  rbox(0.6, 0.78, 0.5, black, 0, 0.39, 0, jar);
  add(new CylinderGeometry(0.12, 0.12, 0.28, 20), glass, 0, 0.92, 0, jar);
  for (let i = 0; i < 5; i++) add(new SphereGeometry(0.018, 8, 6), new MeshBasicMaterial({ color: new Color('#a3ff6a').multiplyScalar(2) }), Math.cos(i * 2) * 0.06, 0.85 + i * 0.03, Math.sin(i * 2) * 0.06, jar, false);
  click('bugjar', jar, 'The bug jar');
  plant(L, 10.0, -1.75, 0.9);
  anchor('room:lab', 7, 1.4, -4.25, L);

  // ============ TROPHY LOUNGE (x 3.5…10.5, z 1.25…7.25) ============
  const P = R.trophy;
  rug(P, 6.2, 4.0, 3.4, 2.4, std({ map: T.rugBase(), rough: 1, color: '#d8b46a' }));
  const tc = at(P, 7, 6.9, 'n');
  rbox(1.5, 2.1, 0.06, walnut, 0, 1.05, -0.24, tc, 0.01);
  for (const s of [-1, 1]) rbox(0.06, 2.1, 0.5, walnut, s * 0.72, 1.05, -0.02, tc, 0.01);
  for (const y of [0.06, 2.07]) rbox(1.5, 0.08, 0.5, walnut, 0, y, -0.02, tc, 0.01);
  box(1.36, 1.9, 0.02, std({ color: '#0f1016', rough: 0.9 }), 0, 1.08, -0.2, tc);
  plane(1.38, 1.92, glass, 0, 1.08, 0.255, 0, tc);
  for (const y of [0.55, 1.15, 1.75]) box(1.34, 0.02, 0.4, glass, 0, y - 0.05, 0.02, tc, false);
  const items = c.beyond.items.slice(0, 6);
  const trophies: Furniture['trophies'] = [];
  items.forEach((it, i) => {
    const shelfY = [0.55, 0.55, 1.15, 1.15, 1.75, 1.75][i], x = i % 2 ? 0.33 : -0.33;
    const tg = gold.clone(); tg.emissive = new Color('#ffcc55'); tg.emissiveIntensity = 0;
    const tr = new Group(); tr.position.set(x, shelfY, 0.05); tc.add(tr);
    add(new CylinderGeometry(0.07, 0.09, 0.05, 20), black, 0, 0, 0, tr);
    add(new CylinderGeometry(0.015, 0.015, 0.1, 10), tg, 0, 0.07, 0, tr);
    add(new CylinderGeometry(0.09, 0.04, 0.14, 20), tg, 0, 0.19, 0, tr);
    for (const s of [-1, 1]) add(new TorusGeometry(0.04, 0.008, 8, 16, Math.PI), tg, s * 0.09, 0.2, 0, tr).rotation.z = s * -Math.PI / 2;
    trophies.push({ mesh: tr, glow: tg, home: tr.position.clone() });
    click(`trophy:${i}`, tr, `${it.role} · ${it.org}`);
  });
  click('coop', tc, 'Trophy case');
  anchor('trophies', 7, 1.2, 6.9, P);
  const str = add(new CylinderGeometry(0.004, 0.004, 2.4, 6), std({ color: '#ddd' }), 7, 2.75, 7.15, P, false); str.rotation.z = Math.PI / 2;
  items.slice(0, 5).forEach((it, i) => {
    const p = plane(0.34, 0.4, std({ map: T.polaroid(it.org, ['#f59e0b', '#22d3ee', '#ff4fd8', '#22c55e', '#a78bfa'][i % 5], i + 9), rough: 0.8 }), 6.1 + i * 0.45, 2.5, 7.14, Math.PI, P);
    p.rotation.z = (i % 2 ? 1 : -1) * 0.06;
  });
  items.slice(0, 2).forEach((it, i) => plane(0.5, 1.25, std({ map: A.banner(it.org.split(/[,·–—-]/)[0].trim(), ['#7c3aed', '#0ea5e9'][i]), transparent: true, rough: 0.9 }), 4.4 + i * 0.75, 2.1, 7.14, Math.PI, P));
  const lobby = at(P, 9.35, 7.12, 'n'); lobby.position.y = 1.6;
  rbox(1.7, 0.98, 0.06, black, 0, 0, 0, lobby, 0.015);
  plane(1.6, 0.9, screens.trophy, 0, 0, 0.032, 0, lobby);
  // testimonial letters on the wall shared with the server closet (shown once real quotes are added)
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

  // ============ SERVER CLOSET (x −3.5…3.5, z 1.25…7.25) ============
  const V = R.server;
  const mw = at(V, 0, 7.12, 'n'); mw.position.y = 1.75;
  rbox(2.6, 1.55, 0.06, black, 0, 0, 0, mw, 0.02);
  const mwScreen = plane(2.5, 1.4, screens.server, 0, 0, 0.032, 0, mw);
  click('live', mwScreen, 'Live GitHub dashboard');
  for (const s of [-1, 1]) { const side = at(V, s * 2.1, 7.0, 'n'); side.position.y = 1.75; side.rotation.y += s * 0.35; rbox(1.0, 0.6, 0.04, black, 0, 0, 0, side, 0.01); plane(0.94, 0.54, new MeshBasicMaterial({ map: codeTex, color: new Color(0.9, 1.3, 0.9) }), 0, 0, 0.022, 0, side); }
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

  // ============ LIVING ROOM (x −10.5…−3.5, z 1.25…7.25) ============
  const Lv = R.living;
  rug(Lv, -7.0, 4.3, 3.2, 2.4, std({ map: T.rugBase(), rough: 1, color: '#9fb0c8' }));
  const tvw = at(Lv, -3.62, 4.3, 'w'); tvw.position.y = 1.5;
  rbox(1.8, 1.04, 0.06, black, 0, 0, 0, tvw, 0.015);
  const livTV = plane(1.7, 0.95, screens.living, 0, 0, 0.032, 0, tvw);
  click('tv', livTV, 'News ticker');
  rbox(0.45, 0.45, 1.9, walnut, -3.85, 0.225, 4.3, Lv);
  // couch facing the TV (back to the big window)
  const couch = at(Lv, -8.1, 4.3, 'e');
  const cm = std({ color: '#4b5563', rough: 1 });
  rbox(2.2, 0.42, 0.9, cm, 0, 0.25, 0, couch, 0.08);
  rbox(2.2, 0.55, 0.22, cm, 0, 0.7, -0.36, couch, 0.08);
  for (const s of [-1, 1]) rbox(0.22, 0.6, 0.9, cm, s * 1.0, 0.4, 0, couch, 0.08);
  for (let i = 0; i < 3; i++) rbox(0.62, 0.14, 0.72, std({ color: '#5b6474', rough: 1 }), -0.68 + i * 0.68, 0.52, 0.05, couch, 0.06);
  rbox(0.4, 0.38, 0.12, std({ color: accent, rough: 1 }), -0.7, 0.75, -0.18, couch, 0.06).rotation.z = 0.15;
  // coffee table: résumé save file + smart speaker
  rbox(1.2, 0.05, 0.7, oak, -6.4, 0.42, 4.3, Lv);
  for (const x of [-6.9, -5.9]) for (const z of [4.05, 4.55]) box(0.04, 0.4, 0.04, black, x, 0.2, z, Lv);
  const resume = plane(0.26, 0.34, std({ map: A.saveFile(c.profile.name), rough: 0.8 }), -6.55, 0.448, 4.3, 0, Lv);
  resume.rotation.x = -Math.PI / 2; resume.rotation.z = 0.2;
  click('resume', resume, 'Résumé save file');
  const spk = at(Lv, -6.05, 4.35);
  add(new CylinderGeometry(0.07, 0.08, 0.16, 24), fabric, 0, 0.53, 0, spk);
  const ring = add(new TorusGeometry(0.06, 0.008, 8, 24), new MeshBasicMaterial({ color: new Color('#38bdf8').multiplyScalar(2) }), 0, 0.615, 0, spk, false); ring.rotation.x = Math.PI / 2;
  click('speaker', spk, 'Smart speaker: ask for directions');
  // bean bag + cat by the window, plants, coat rack by the door
  add(new SphereGeometry(0.6, 28, 20), std({ color: '#3b2a5c', rough: 0.95 }), -9.6, 0.28, 6.4, Lv).scale.set(1, 0.5, 1);
  const cat = at(Lv, -9.6, 6.3); cat.position.y = 0.56; cat.rotation.y = 0.8;
  const fur = std({ color: '#d8873e', rough: 1 });
  add(new SphereGeometry(0.12, 18, 14), fur, 0, 0.05, 0, cat).scale.set(1.6, 0.75, 1);
  add(new SphereGeometry(0.075, 16, 12), fur, 0.18, 0.08, 0.02, cat);
  for (const s of [-1, 1]) add(new ConeGeometry(0.025, 0.05, 8), fur, 0.19, 0.15, 0.02 + s * 0.04, cat);
  add(new TorusGeometry(0.1, 0.018, 8, 20, Math.PI * 1.1), fur, -0.12, 0.02, 0.06, cat).rotation.x = Math.PI / 2;
  click('cat', cat, 'The cat');
  plant(Lv, -10.05, 1.75, 1.1);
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
  const outside = shell.group;
  plane(0.42, 0.16, std({ map: A.namePlate(c.profile.name), rough: 0.3, metal: 0.6 }), -5.2, 1.62, 7.36, 0, outside);
  const bell = new Group(); bell.position.set(-4.45, 1.3, 7.34); outside.add(bell);
  rbox(0.08, 0.13, 0.025, white, 0, 0, 0, bell, 0.01);
  add(new CylinderGeometry(0.018, 0.018, 0.02, 16), new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(1.6) }), 0, 0.02, 0.015, bell, false).rotation.x = Math.PI / 2;
  click('doorbell', bell, 'Ring the doorbell');
  const mat = plane(1.0, 0.62, std({ map: A.doormat(), rough: 1 }), -5.2, 0.008, 7.85, 0, outside); mat.rotation.x = -Math.PI / 2;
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
    const sm = new MeshBasicMaterial({ map: A.roomSign(r.name, SIGN[r.id as Exclude<RoomId, 'hall'>]), color: new Color(0.35, 0.35, 0.35) });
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
    anchors, clickables, led, rugGlow, neon, screens, codeTex, carts, slot, skillNodes, trophies, frames, signs, rackLeds, stationGlow, wallScreens,
    doorbell: bell, clock: { tex: clockTex, draw: drawClock }, timeline,
  };
}
