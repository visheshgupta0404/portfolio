import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, RectAreaLight, ShaderMaterial, SphereGeometry, SpotLight, Sprite, SpriteMaterial,
  SRGBColorSpace, TorusGeometry, RepeatWrapping, Vector3, AdditiveBlending, DoubleSide, type BufferGeometry, type Material, type Scene, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Content } from '../data/types';
import type { Act } from './acts';
import * as T from './textures';
import { codeScreen } from '../workshop/textures';

/**
 * The gaming room, built in code. Layout (x: -7 left … +7 right, z: -5 back wall … +5 open front):
 *  back-left: fridge, PC tower, battle station (3 monitors), neon sign, clock + calendar
 *  back-centre: console + cartridge rack, then 4 game-cover posters; back-right: trophy case + polaroids
 *  right wall: arcade cabinet, console-corner TV + bean bag + cat, window (sunset → sunrise)
 *  left wall: shelf of origins + diploma, skill-tree pegboard, current-quest whiteboard
 */
export interface GameRoom {
  group: Group;
  anchors: Record<string, Object3D>;
  clickables: { key: string; obj: Object3D; label: string }[];
  /** One shared material for every RGB strip, fan and glow: its emissive colour is the act colour. */
  led: MeshStandardMaterial;
  rugGlow: MeshStandardMaterial;
  neon: MeshBasicMaterial;
  mainScreen: MeshBasicMaterial;
  tvScreen: MeshBasicMaterial;
  codeTex: Texture;
  carts: { mesh: Object3D; home: Vector3 }[];
  slot: Vector3;
  skillNodes: MeshBasicMaterial[];
  trophyGlow: MeshStandardMaterial[];
  lights: { hemi: HemisphereLight; sun: DirectionalLight; ledLight: PointLight; spot: SpotLight; tv: RectAreaLight; win: RectAreaLight; monitor: RectAreaLight; trophy: PointLight };
  sky: { top: Color; bottom: Color; uniforms: { top: { value: Color }; bottom: { value: Color } }; sun: Sprite; moon: Sprite; windows: MeshBasicMaterial; skyline: MeshBasicMaterial };
  clock: { tex: CanvasTexture; draw(): void };
}

type Mat = MeshStandardMaterial;
const std = (o: { color?: string; map?: Texture; rough?: number; metal?: number; emissive?: string; ei?: number; transparent?: boolean; opacity?: number }): Mat =>
  new MeshStandardMaterial({
    color: new Color(o.color ?? '#ffffff'), map: o.map ?? null, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0,
    emissive: new Color(o.emissive ?? '#000000'), emissiveIntensity: o.ei ?? 1, transparent: o.transparent ?? false, opacity: o.opacity ?? 1,
  });

export function buildGameRoom(scene: Scene, c: Content, acts: Act[]): GameRoom {
  RectAreaLightUniformsLib.init();
  const g = new Group(); scene.add(g);
  const anchors: Record<string, Object3D> = {};
  const clickables: GameRoom['clickables'] = [];
  const click = (key: string, obj: Object3D, label: string) => clickables.push({ key, obj, label });
  const anchor = (name: string, x: number, y: number, z: number) => { const o = new Object3D(); o.position.set(x, y, z); g.add(o); anchors[name] = o; };

  const add = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, parent: Object3D = g, shadow = true) => {
    const mesh = new Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const rbox = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, r = 0.02, parent: Object3D = g) =>
    add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, parent);
  const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent: Object3D = g, shadow = true) => add(new BoxGeometry(w, h, d), m, x, y, z, parent, shadow);
  const plane = (w: number, h: number, m: Material, x: number, y: number, z: number, ry = 0, parent: Object3D = g) => {
    const p = add(new PlaneGeometry(w, h), m, x, y, z, parent, false); p.rotation.y = ry; return p;
  };

  // ---------- materials ----------
  const led = std({ color: '#000000', emissive: '#8b5cf6', ei: 2.2, rough: 0.4 });
  const black = std({ color: '#121318', rough: 0.45, metal: 0.4 });
  const metal = std({ color: '#9aa1ad', rough: 0.3, metal: 0.85 });
  const walnut = std({ color: '#5a3b26', rough: 0.55 });
  const gold = std({ color: '#d4a531', rough: 0.25, metal: 1 });
  const glass = std({ color: '#a8c4ff', rough: 0.05, metal: 0.2, transparent: true, opacity: 0.06 });
  const accent = c.settings.accent || '#7c3aed';

  // ---------- shell ----------
  const floor = plane(14, 10, std({ map: T.darkFloor(), rough: 0.35, metal: 0.05 }), 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const wallM = std({ map: T.darkWall('#1a1d2b'), rough: 0.95 });
  const sideM = std({ map: T.darkWall('#171a27'), rough: 0.95 });
  box(14, 4.2, 0.2, wallM, 0, 2.1, -5.1, g, false);
  box(0.2, 4.2, 10, sideM, -7.1, 2.1, 0, g, false);
  // right wall with a window opening (z 1.2…3.6, y 1.1…2.9)
  box(0.2, 4.2, 6.2, sideM, 7.1, 2.1, -1.9, g, false);
  box(0.2, 4.2, 1.4, sideM, 7.1, 2.1, 4.3, g, false);
  box(0.2, 1.3, 2.4, sideM, 7.1, 3.55, 2.4, g, false);
  box(0.2, 1.1, 2.4, sideM, 7.1, 0.55, 2.4, g, false);
  const ceil = plane(14, 10, std({ color: '#0c0d13', rough: 1 }), 0, 4.2, 0); ceil.rotation.x = Math.PI / 2;
  // RGB strips along the top of the walls
  box(14, 0.03, 0.03, led, 0, 4.12, -4.98, g, false);
  box(0.03, 0.03, 10, led, -6.98, 4.12, 0, g, false);
  box(0.03, 0.03, 10, led, 6.98, 4.12, 0, g, false);
  // rug with a glowing border
  const rugGlow = new MeshStandardMaterial({ map: T.rugBase(), roughness: 1, emissive: new Color('#8b5cf6'), emissiveMap: T.rugMask(), emissiveIntensity: 1.4 });
  const rug = plane(5.6, 3.8, rugGlow, 0.6, 0.006, -0.9); rug.rotation.x = -Math.PI / 2;
  anchor('center', 0.6, 0.5, -0.9);

  // ---------- battle station ----------
  rbox(3.1, 0.06, 1.0, black, -3.8, 0.76, -4.35, 0.02);
  for (const x of [-5.25, -2.35]) rbox(0.06, 0.73, 0.9, black, x, 0.365, -4.35, 0.01);
  box(3.0, 0.02, 0.02, led, -3.8, 0.72, -3.86, g, false);                       // under-desk glow
  box(3.2, 0.02, 0.02, led, -3.8, 1.3, -4.98, g, false);                        // bias light behind monitors
  rbox(1.5, 0.006, 0.5, std({ color: '#0d0e12', rough: 1 }), -3.65, 0.793, -4.05, 0.003);   // mouse pad
  rbox(0.78, 0.03, 0.25, black, -3.85, 0.81, -4.08, 0.01);                       // keyboard
  const keys = plane(0.74, 0.21, led, -3.85, 0.827, -4.08); keys.rotation.x = -Math.PI / 2; keys.scale.y = 1;
  rbox(0.07, 0.035, 0.12, black, -3.2, 0.81, -4.05, 0.02);                       // mouse
  // monitors: left (code), middle (act screen), right (current status)
  const mainScreen = new MeshBasicMaterial({ color: new Color(1.15, 1.15, 1.15) });
  const codeTex = codeScreen();
  codeTex.wrapT = RepeatWrapping; codeTex.repeat.set(1, 0.92);
  const status = T.tex(768, 432, (q, w, h) => {
    q.fillStyle = '#0b1020'; q.fillRect(0, 0, w, h);
    q.fillStyle = '#7cc4ff'; q.font = '800 34px ui-monospace, Consolas, monospace'; q.fillText('> CURRENTLY', 32, 64);
    q.fillStyle = '#e8ecf4'; q.font = '500 28px Inter, "Segoe UI", sans-serif';
    T.wrap(q, c.profile.openTo || c.profile.headline, 32, 130, w - 64, 38, 6);
  });
  const monitor = (x: number, ry: number, m: MeshBasicMaterial | Mat, w: number, h: number) => {
    const grp = new Group(); grp.position.set(x, 1.27, -4.55 + Math.abs(ry) * 0.18); grp.rotation.y = ry; g.add(grp);
    rbox(w + 0.04, h + 0.04, 0.035, black, 0, 0, 0, 0.012, grp);
    plane(w, h, m, 0, 0, 0.019, 0, grp);
    add(new CylinderGeometry(0.025, 0.025, 0.42, 12), metal, 0, -h / 2 - 0.17, -0.06, grp);
    rbox(0.32, 0.015, 0.2, metal, 0, -0.5, -0.04, 0.007, grp);
    return grp;
  };
  const mainMon = monitor(-3.8, 0, mainScreen, 1.12, 0.63);
  monitor(-4.98, 0.42, new MeshBasicMaterial({ map: codeTex }), 0.9, 0.52);
  monitor(-2.62, -0.42, new MeshBasicMaterial({ map: status }), 0.9, 0.52);
  click('desk', mainMon, 'Battle station');
  anchor('desk', -3.8, 1.1, -4.4);
  const monitorLight = new RectAreaLight('#9fb8ff', 3, 1.8, 0.6); monitorLight.position.set(-3.8, 1.25, -4.45); monitorLight.lookAt(-3.8, 1.1, -2.5); g.add(monitorLight);
  // headset on a stand, lava lamp, energy drink
  add(new CylinderGeometry(0.06, 0.08, 0.02, 20), black, -5.0, 0.8, -4.15);
  add(new CylinderGeometry(0.012, 0.012, 0.36, 10), black, -5.0, 0.98, -4.15);
  const hs = add(new TorusGeometry(0.1, 0.02, 10, 24, Math.PI), black, -5.0, 1.12, -4.15); hs.rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) add(new CylinderGeometry(0.045, 0.045, 0.05, 16), led, -5.0, 1.07, -4.15 + s * 0.1).rotation.x = Math.PI / 2;
  add(new ConeGeometry(0.06, 0.1, 16), metal, -2.45, 0.84, -4.2);
  const lavaGlass = std({ color: '#ff5fa2', emissive: '#ff3d7f', ei: 1.4, transparent: true, opacity: 0.85, rough: 0.1 });
  add(new CylinderGeometry(0.035, 0.055, 0.24, 16), lavaGlass, -2.45, 1.01, -4.2);
  add(new ConeGeometry(0.035, 0.06, 16), metal, -2.45, 1.16, -4.2);
  const can = add(new CylinderGeometry(0.028, 0.028, 0.12, 16), std({ color: '#22c55e', metal: 0.8, rough: 0.3 }), -2.85, 0.85, -3.98);
  click('can', can, '3 AM fuel');
  // PC tower with a glass front and RGB fans
  const pc = new Group(); pc.position.set(-5.75, 0, -4.5); g.add(pc);
  rbox(0.26, 0.55, 0.5, black, 0, 0.3, 0, 0.01, pc);
  for (const y of [0.18, 0.42]) { const f = add(new TorusGeometry(0.065, 0.012, 8, 24), led, 0, y, 0.2, pc, false); f.rotation.x = 0; }
  plane(0.24, 0.52, glass, 0, 0.3, 0.252, 0, pc);
  click('pc', pc, 'PC build: my stack');
  // gaming chair
  const chair = new Group(); chair.position.set(-3.8, 0, -3.15); g.add(chair);
  const seatM = std({ color: '#16171d', rough: 0.7 }), trim = std({ color: accent, rough: 0.6 });
  rbox(0.58, 0.11, 0.56, seatM, 0, 0.5, 0, 0.05, chair);
  const back = rbox(0.56, 0.9, 0.1, seatM, 0, 1.05, 0.31, 0.05, chair); back.rotation.x = 0.1;
  for (const s of [-1, 1]) { const w = rbox(0.06, 0.8, 0.12, trim, s * 0.29, 1.03, 0.3, 0.03, chair); w.rotation.x = 0.1; }
  rbox(0.26, 0.12, 0.1, trim, 0, 1.38, 0.24, 0.05, chair);
  add(new CylinderGeometry(0.03, 0.03, 0.4, 12), metal, 0, 0.27, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = rbox(0.3, 0.035, 0.05, black, Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15, 0.015, chair); leg.rotation.y = -a;
    add(new SphereGeometry(0.03, 10, 8), black, Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29, chair);
  }
  for (const s of [-1, 1]) rbox(0.06, 0.04, 0.3, black, s * 0.32, 0.72, 0.02, 0.02, chair);
  click('chair', chair, 'Back to the start');
  // neon sign
  const neon = new MeshBasicMaterial({ map: T.neon('VISHESH.exe'), color: new Color('#ff4fd8').multiplyScalar(2.2), transparent: true, depthWrite: false });
  plane(2.6, 0.65, neon, -3.8, 3.35, -4.97);
  // clock, calendar, fridge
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
  rbox(0.84, 0.34, 0.05, black, -6.15, 3.35, -4.97, 0.02);
  plane(0.78, 0.29, new MeshBasicMaterial({ map: clockTex, color: new Color(1.6, 1.6, 1.6) }), -6.15, 3.35, -4.94);
  const cal = plane(0.6, 0.72, std({ map: T.calendar(), rough: 0.9 }), -6.15, 2.45, -4.98);
  click('calendar', cal, 'My timeline');
  const fridge = new Group(); fridge.position.set(-6.35, 0, -4.45); g.add(fridge);
  rbox(0.6, 0.9, 0.58, std({ color: '#e9ebf0', rough: 0.35 }), 0, 0.45, 0, 0.04, fridge);
  rbox(0.03, 0.3, 0.03, metal, 0.22, 0.55, 0.3, 0.01, fridge);
  plane(0.3, 0.15, new MeshBasicMaterial({ map: T.fridgeLogo(), color: new Color('#22d3ee').multiplyScalar(1.6), transparent: true }), -0.05, 0.62, 0.292, 0, fridge);
  click('fridge', fridge, 'Mini fridge');

  // ---------- console + cartridge rack ----------
  rbox(0.9, 0.55, 0.45, walnut, -1.3, 0.275, -4.6, 0.02);
  rbox(0.46, 0.1, 0.3, std({ color: '#2a2d38', rough: 0.4 }), -1.3, 0.6, -4.6, 0.03);
  box(0.2, 0.012, 0.04, led, -1.3, 0.652, -4.52, g, false);
  const slot = new Vector3(-1.3, 0.72, -4.6);
  rbox(1.02, 1.3, 0.06, walnut, -1.3, 2.2, -4.96, 0.02);
  const carts: GameRoom['carts'] = [];
  const shelfRows = Math.ceil(acts.length / 4);
  for (let r = 0; r < shelfRows; r++) rbox(0.98, 0.025, 0.14, walnut, -1.3, 2.75 - r * 0.42 - 0.115, -4.88, 0.01);
  acts.forEach((a, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const cart = new Group();
    const home = new Vector3(-1.66 + col * 0.24, 2.75 - row * 0.42, -4.86);
    cart.position.copy(home); g.add(cart);
    rbox(0.17, 0.2, 0.035, std({ color: '#262833', rough: 0.5 }), 0, 0, 0, 0.012, cart);
    plane(0.14, 0.17, std({ map: T.cartLabel(a.cart, a.color), rough: 0.6 }), 0, 0.005, 0.019, 0, cart);
    carts.push({ mesh: cart, home });
    click(`act:${i}`, cart, `${a.act} · ${a.cart}`);
  });

  // ---------- game-cover posters (one per project) ----------
  const projects = c.projects.filter((p) => p.visible !== false).slice(0, 4);
  projects.forEach((p, i) => {
    const x = 0.6 + i * 1.15;
    rbox(0.98, 1.34, 0.04, black, x, 2.3, -4.97, 0.01);
    const pm = std({ map: T.gameCover(p.title, p.subtitle, p.color || accent, p.tech[0] ?? 'project', i + 3), rough: 0.5, emissive: '#ffffff', ei: 0.12 });
    pm.emissiveMap = pm.map;
    const poster = plane(0.92, 1.28, pm, x, 2.3, -4.945);
    click(`project:${i}`, poster, p.title);
    anchor(`poster:${i}`, x, 2.3, -4.95);
  });

  // ---------- trophy case + polaroid wall ----------
  const tc = new Group(); tc.position.set(5.6, 0, -4.6); g.add(tc);
  rbox(1.5, 2.1, 0.5, walnut, 0, 1.05, -0.02, 0.02, tc);
  const caseInner = std({ color: '#0f1016', rough: 0.9 });
  box(1.36, 1.9, 0.02, caseInner, 0, 1.08, 0.2, tc);
  plane(1.38, 1.92, glass, 0, 1.08, 0.255, 0, tc);
  const trophyGlow: Mat[] = [];
  for (const y of [0.55, 1.15, 1.75]) { box(1.34, 0.02, 0.4, glass, 0, y - 0.05, 0.02, tc, false); }
  const items = c.beyond.items.slice(0, 4);
  items.forEach((it, i) => {
    const shelfY = [0.55, 0.55, 1.15, 1.15][i] ?? 1.75, x = i % 2 ? 0.33 : -0.33;
    const tg = gold.clone(); tg.emissive = new Color('#ffcc55'); tg.emissiveIntensity = 0; trophyGlow.push(tg);
    add(new CylinderGeometry(0.07, 0.09, 0.05, 20), black, x, shelfY, 0.05, tc);
    add(new CylinderGeometry(0.015, 0.015, 0.1, 10), tg, x, shelfY + 0.07, 0.05, tc);
    add(new CylinderGeometry(0.09, 0.04, 0.14, 20), tg, x, shelfY + 0.19, 0.05, tc);
    for (const s of [-1, 1]) { const h = add(new TorusGeometry(0.04, 0.008, 8, 16, Math.PI), tg, x + s * 0.09, shelfY + 0.2, 0.05, tc); h.rotation.z = s * -Math.PI / 2; }
    void it;
  });
  add(new SphereGeometry(0.1, 16, 12), gold, 0, 1.78, 0.05, tc);                  // a gold orb on top shelf
  const trophyLight = new PointLight('#ffcc66', 1.5, 2.6, 2); trophyLight.position.set(5.6, 1.9, -4.35); g.add(trophyLight);
  click('coop', tc, 'Trophy case');
  anchor('trophies', 5.6, 1.2, -4.6);
  const string = add(new CylinderGeometry(0.004, 0.004, 1.8, 6), std({ color: '#ddd' }), 5.6, 3.25, -4.96, g, false); string.rotation.z = Math.PI / 2;
  items.forEach((it, i) => {
    const p = plane(0.34, 0.4, std({ map: T.polaroid(it.org, ['#f59e0b', '#22d3ee', '#ff4fd8', '#22c55e'][i % 4], i + 9), rough: 0.8 }), 4.95 + i * 0.44, 2.98, -4.95);
    p.rotation.z = (i % 2 ? 1 : -1) * 0.06;
  });

  // ---------- arcade cabinet (right wall) ----------
  const arc = new Group(); arc.position.set(6.45, 0, -3.0); arc.rotation.y = -Math.PI / 2; g.add(arc);
  const arcBody = std({ color: '#1b1430', rough: 0.5 });
  rbox(0.8, 1.15, 0.75, arcBody, 0, 0.575, 0.02, 0.02, arc);
  rbox(0.8, 0.8, 0.5, arcBody, 0, 1.55, -0.1, 0.02, arc);
  const screen = plane(0.6, 0.46, new MeshBasicMaterial({ map: T.arcadeScreen(), color: new Color(1.3, 1.3, 1.3) }), 0, 1.52, 0.155, 0, arc);
  screen.rotation.x = -0.18;
  plane(0.8, 0.2, new MeshBasicMaterial({ map: T.arcadeMarquee(), color: new Color(1.8, 1.8, 1.8) }), 0, 2.05, 0.16, 0, arc);
  rbox(0.8, 0.06, 0.32, arcBody, 0, 1.17, 0.42, 0.02, arc).rotation.x = 0.25;
  add(new CylinderGeometry(0.01, 0.01, 0.08, 8), metal, -0.15, 1.24, 0.43, arc);
  add(new SphereGeometry(0.025, 12, 10), std({ color: '#ef4444' }), -0.15, 1.29, 0.43, arc);
  ['#ef4444', '#22d3ee', '#facc15'].forEach((col, i) => add(new CylinderGeometry(0.022, 0.022, 0.02, 14), std({ color: col, emissive: col, ei: 0.8 }), 0.05 + i * 0.08, 1.22, 0.44, arc));
  for (const s of [-1, 1]) box(0.01, 1.9, 0.02, led, s * 0.405, 1.0, 0.4, arc, false);
  click('arcade', arc, 'Arcade: Guess the Stack');

  // ---------- console corner: TV, bean bag, cat ----------
  rbox(0.45, 0.4, 1.9, walnut, 6.7, 0.2, -0.4, 0.02);
  rbox(0.08, 1.02, 1.78, black, 6.93, 1.55, -0.4, 0.015);
  const tvScreen = new MeshBasicMaterial({ color: new Color(0.08, 0.08, 0.08) });
  const tv = plane(1.7, 0.95, tvScreen, 6.885, 1.55, -0.4, -Math.PI / 2);
  click('live', tv, 'Live GitHub');
  anchor('tv', 6.9, 1.55, -0.4);
  const tvLight = new RectAreaLight('#4ade80', 0, 1.7, 0.95); tvLight.position.set(6.86, 1.55, -0.4); tvLight.lookAt(4, 1.2, -0.4); g.add(tvLight);
  const bag = add(new SphereGeometry(0.62, 28, 20), std({ color: '#3b2a5c', rough: 0.95 }), 5.7, 0.28, 0.15); bag.scale.set(1, 0.5, 1);
  const cat = new Group(); cat.position.set(5.6, 0.56, 0.1); cat.rotation.y = 0.8; g.add(cat);
  const fur = std({ color: '#d8873e', rough: 1 });
  add(new SphereGeometry(0.12, 18, 14), fur, 0, 0.05, 0, cat).scale.set(1.6, 0.75, 1);
  add(new SphereGeometry(0.075, 16, 12), fur, 0.18, 0.08, 0.02, cat);
  for (const s of [-1, 1]) add(new ConeGeometry(0.025, 0.05, 8), fur, 0.19, 0.15, 0.02 + s * 0.04, cat);
  const tail = add(new TorusGeometry(0.1, 0.018, 8, 20, Math.PI * 1.1), fur, -0.12, 0.02, 0.06, cat); tail.rotation.x = Math.PI / 2;
  click('cat', cat, 'The cat');

  // ---------- left wall: shelf of origins, diploma, skill tree, whiteboard ----------
  const sh = new Group(); sh.position.set(-6.78, 0, -1.5); sh.rotation.y = Math.PI / 2; g.add(sh);
  rbox(2.2, 2.4, 0.04, walnut, 0, 1.2, -0.18, 0.01, sh);
  for (const s of [-1, 1]) rbox(0.04, 2.4, 0.4, walnut, s * 1.08, 1.2, 0, 0.01, sh);
  for (const y of [0.05, 0.7, 1.3, 1.9, 2.38]) rbox(2.2, 0.035, 0.4, walnut, 0, y, 0, 0.01, sh);
  box(2.1, 0.015, 0.015, led, 0, 2.33, 0.17, sh, false);
  // calculator + ATM (origin items)
  const calc = new Group(); calc.position.set(-0.5, 1.33, 0.02); calc.rotation.x = -0.35; sh.add(calc);
  rbox(0.16, 0.24, 0.03, std({ color: '#3d4048', rough: 0.6 }), 0, 0.12, 0, 0.01, calc);
  plane(0.12, 0.05, std({ color: '#9fe870', emissive: '#9fe870', ei: 0.6 }), 0, 0.19, 0.016, 0, calc);
  const atm = new Group(); atm.position.set(-0.05, 1.33, 0); sh.add(atm);
  rbox(0.22, 0.34, 0.18, std({ color: '#2563eb', rough: 0.5 }), 0, 0.17, 0, 0.02, atm);
  plane(0.14, 0.09, std({ color: '#0b1020', emissive: '#7cc4ff', ei: 0.9 }), 0, 0.24, 0.091, 0, atm);
  click('origin', sh, 'Shelf of origins');
  // "manual" books (certificates) and figures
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
  add(new SphereGeometry(0.12, 12, 10), std({ color: '#2f7a3a', rough: 0.9 }), 0.7, 0.85, 0, sh);
  add(new CylinderGeometry(0.08, 0.06, 0.14, 14), std({ color: '#c2683d', rough: 0.8 }), 0.7, 0.75, 0, sh);
  add(new SphereGeometry(0.11, 16, 12), gold, -0.7, 2.0, 0, sh);
  anchor('origins', -6.6, 1.45, -1.5);
  const dip = new Group(); dip.position.set(-6.97, 3.2, -1.5); dip.rotation.y = Math.PI / 2; g.add(dip);
  rbox(0.76, 0.56, 0.03, gold, 0, 0, 0, 0.01, dip);
  plane(0.68, 0.48, std({ map: T.diploma([c.profile.headline, c.profile.location]), rough: 0.8 }), 0, 0, 0.018, 0, dip);
  click('origin', dip, 'Education');
  // skill tree pegboard
  const { tex: skillTex, nodes } = T.skillBoard(c.skills);
  const sk = new Group(); sk.position.set(-6.97, 2.0, 1.7); sk.rotation.y = Math.PI / 2; g.add(sk);
  rbox(2.62, 1.82, 0.03, black, 0, 0, -0.01, 0.01, sk);
  plane(2.56, 1.76, std({ map: skillTex, rough: 0.8, emissive: '#ffffff', ei: 0.08 }), 0, 0, 0.012, 0, sk);
  const skillNodes = nodes.map(([u, v]) => {
    const m = new MeshBasicMaterial({ color: new Color('#22d3ee').multiplyScalar(0.25) });
    add(new SphereGeometry(0.05, 16, 12), m, (u - 0.5) * 2.56, (0.5 - v) * 1.76, 0.04, sk, false);
    return m;
  });
  click('skills', sk, 'Skill tree');
  anchor('skills', -6.95, 2.0, 1.7);
  plane(1.1, 0.74, std({ map: T.quest([c.profile.openTo.split(/[·.]/)[0]?.trim() || 'Build this room', 'Ship the next project', 'Find my Player 2']), rough: 0.6 }), -6.98, 1.85, 3.95, Math.PI / 2);

  // ---------- window: frame, sill, curtains, sky outside ----------
  const frameM = std({ color: '#e7e2d8', rough: 0.5 });
  box(0.12, 0.08, 2.5, frameM, 7.0, 2.94, 2.4); box(0.16, 0.06, 2.6, frameM, 6.95, 1.08, 2.4);
  box(0.12, 1.86, 0.08, frameM, 7.0, 2.0, 1.16); box(0.12, 1.86, 0.08, frameM, 7.0, 2.0, 3.64); box(0.1, 1.86, 0.05, frameM, 7.0, 2.0, 2.4);
  const curtain = std({ color: '#2a1f3d', rough: 1 });
  for (const z of [0.85, 3.95]) { const cu = box(0.06, 2.9, 0.55, curtain, 6.86, 2.4, z); cu.castShadow = false; }
  anchor('window', 7.0, 2.0, 2.4);
  const uniforms = { top: { value: new Color('#3b2a6b') }, bottom: { value: new Color('#ff8a5b') } };
  const skyMat = new ShaderMaterial({
    uniforms, depthWrite: false, side: DoubleSide,
    vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float vY; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(0.0,1.0,vY)), 1.0); }',
  });
  const skyPlane = plane(30, 16, skyMat, 13, 4, 2.4, -Math.PI / 2); skyPlane.castShadow = false;
  const disc = (inner: string, outer: string) => T.tex(128, 128, (q, w) => {
    const gr = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, inner); gr.addColorStop(0.35, inner); gr.addColorStop(1, outer);
    q.fillStyle = gr; q.fillRect(0, 0, w, w);
  });
  const sun = new Sprite(new SpriteMaterial({ map: disc('#fff1c9', 'rgba(255,170,90,0)'), color: new Color(1.6, 1.6, 1.6), depthWrite: false, blending: AdditiveBlending }));
  sun.scale.setScalar(3); sun.position.set(12.5, 2.2, 3.4); g.add(sun);
  const moon = new Sprite(new SpriteMaterial({ map: disc('#eef3ff', 'rgba(160,180,255,0)'), depthWrite: false, blending: AdditiveBlending, transparent: true, opacity: 0 }));
  moon.scale.setScalar(1.3); moon.position.set(12.5, 6.2, 1.4); g.add(moon);
  // city: dark silhouettes + a separate layer of lit windows that brightens at night
  const cityRand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const buildings: [number, number, number][] = [];
  for (let x = 0; x < 1024;) { const w = 40 + cityRand() * 80, h = 120 + cityRand() * 300; buildings.push([x, w, h]); x += w + 4; }
  const skylineTex = T.tex(1024, 512, (q) => { q.clearRect(0, 0, 1024, 512); q.fillStyle = '#fff'; buildings.forEach(([x, w, h]) => q.fillRect(x, 512 - h, w, h)); });
  const windowTex = T.tex(1024, 512, (q) => {
    q.clearRect(0, 0, 1024, 512);
    buildings.forEach(([x, w, h]) => { for (let y = 512 - h + 10; y < 500; y += 16) for (let xx = x + 6; xx < x + w - 8; xx += 12) if (cityRand() < 0.35) { q.fillStyle = cityRand() < 0.8 ? '#ffcf85' : '#9fd4ff'; q.fillRect(xx, y, 6, 8); } });
  });
  const skyline = new MeshBasicMaterial({ map: skylineTex, color: new Color('#0a0c16'), transparent: true, depthWrite: false });
  const windows = new MeshBasicMaterial({ map: windowTex, transparent: true, opacity: 0.2, depthWrite: false, blending: AdditiveBlending, color: new Color(1.5, 1.5, 1.5) });
  plane(16, 8, skyline, 11.5, 2.2, 2.4, -Math.PI / 2);
  plane(16, 8, windows, 11.45, 2.2, 2.4, -Math.PI / 2);
  click('player2', skyPlane, 'The window');

  // ---------- lights ----------
  const hemi = new HemisphereLight('#9aa8d0', '#1a1420', 0.6); g.add(hemi);
  const sunLight = new DirectionalLight('#ffb070', 2.2);
  sunLight.position.set(13, 4.2, 2.6); sunLight.target.position.set(0, 0, 1.2); g.add(sunLight, sunLight.target);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(1536, 1536); sunLight.shadow.bias = -0.0005; sunLight.shadow.normalBias = 0.02;
  Object.assign(sunLight.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 26 });
  const ledLight = new PointLight('#8b5cf6', 7, 16, 1.6); ledLight.position.set(0, 3.7, -1.5); g.add(ledLight);
  const spot = new SpotLight('#ffffff', 0, 12, 0.42, 0.7, 1.4); spot.position.set(-3, 4, -1); g.add(spot, spot.target);
  const winLight = new RectAreaLight('#ffb070', 2, 2.4, 1.8); winLight.position.set(6.95, 2, 2.4); winLight.lookAt(0, 1.6, 2.4); g.add(winLight);

  // small props only receive shadows (keeps the shadow pass cheap)
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.castShadow) return;
    m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 0) < 0.25) m.castShadow = false;
  });

  return {
    group: g, anchors, clickables, led, rugGlow, neon, mainScreen, tvScreen, codeTex, carts, slot, skillNodes, trophyGlow,
    lights: { hemi, sun: sunLight, ledLight, spot, tv: tvLight, win: winLight, monitor: monitorLight, trophy: trophyLight },
    sky: { top: uniforms.top.value, bottom: uniforms.bottom.value, uniforms, sun, moon, windows, skyline },
    clock: { tex: clockTex, draw: drawClock },
  };
}
