import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, MeshPhysicalMaterial, Object3D, PlaneGeometry, PointLight,
  RectAreaLight, RepeatWrapping, Scene, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3, type BufferGeometry, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Content } from '../data/types';
import * as T from './textures';

/**
 * The workshop: a cosy room at night, built entirely in code (geometry + drawn textures).
 * Layout matches the tour in main.ts: desk (back-left), bookshelf (left wall), whiteboard +
 * project boxes (back), GitHub monitor (back-right), corkboard and window (right wall).
 */
export interface Room {
  group: Group;
  anchors: Record<string, Object3D>;
  screens: Record<string, MeshStandardMaterial>;
  setGithub(user: string, weeks: number[]): void;
  /** Objects visitors can hover/click, keyed by the tour stop they lead to. */
  clickables: { key: string; obj: Object3D; label: string }[];
  /** Project box lids (open one when the guide stands at it). */
  lids: Object3D[];
  codeTex: Texture;
}

type Mat = MeshStandardMaterial;
const std = (o: { color?: string; map?: Texture; rough?: number; metal?: number; emissive?: string; emissiveMap?: Texture; ei?: number; bump?: Texture; bumpScale?: number }): Mat =>
  new MeshStandardMaterial({
    color: new Color(o.color ?? '#ffffff'), map: o.map ?? null, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0,
    emissive: new Color(o.emissive ?? '#000000'), emissiveMap: o.emissiveMap ?? null, emissiveIntensity: o.ei ?? 1,
    bumpMap: o.bump ?? null, bumpScale: o.bumpScale ?? 1,
  });

export function buildRoom(scene: Scene, c: Content): Room {
  RectAreaLightUniformsLib.init();
  const g = new Group();
  scene.add(g);
  const anchors: Record<string, Object3D> = {};
  const clickables: Room['clickables'] = [];
  const lids: Object3D[] = [];
  const click = (key: string, obj: Object3D, label: string) => clickables.push({ key, obj, label });
  const anchor = (name: string, x: number, y: number, z: number) => { const o = new Object3D(); o.position.set(x, y, z); g.add(o); anchors[name] = o; };

  const add = (geo: BufferGeometry, m: Mat | MeshBasicMaterial | MeshPhysicalMaterial, x: number, y: number, z: number, parent: Object3D = g, shadow = true) => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rbox = (w: number, h: number, d: number, m: Mat | MeshPhysicalMaterial, x: number, y: number, z: number, r = 0.02, parent: Object3D = g) =>
    add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, parent);
  const box = (w: number, h: number, d: number, m: Mat, x: number, y: number, z: number, parent: Object3D = g) => add(new BoxGeometry(w, h, d), m, x, y, z, parent);

  // ---------- shell: floor, walls (with a real window opening), ceiling, skirting ----------
  const floorTex = T.woodFloor();
  const floor = add(new PlaneGeometry(14, 10), std({ map: floorTex, rough: 0.5, bump: floorTex, bumpScale: 0.6 }), 0, 0, 0, g, false);
  floor.rotation.x = -Math.PI / 2;
  const wallM = std({ map: T.plaster('#2a3550'), rough: 0.95 });
  const sideM = std({ map: T.plaster('#26304a'), rough: 0.95 });
  box(14, 4.2, 0.2, wallM, 0, 2.1, -5.1);
  box(0.2, 4.2, 10, sideM, -7.1, 2.1, 0);
  // right wall around the window (window: z 1.2…3.6, y 1.1…2.9)
  box(0.2, 4.2, 6.2, sideM, 7.1, 2.1, -1.9);
  box(0.2, 4.2, 1.4, sideM, 7.1, 2.1, 4.3);
  box(0.2, 1.3, 2.4, sideM, 7.1, 3.55, 2.4);
  box(0.2, 1.1, 2.4, sideM, 7.1, 0.55, 2.4);
  const ceil = add(new PlaneGeometry(14, 10), std({ color: '#141a28', rough: 1 }), 0, 4.2, 0, g, false); ceil.rotation.x = Math.PI / 2;
  const skirt = std({ color: '#e7e2d8', rough: 0.6 });
  box(14, 0.12, 0.03, skirt, 0, 0.06, -4.99); box(0.03, 0.12, 10, skirt, -6.99, 0.06, 0); box(0.03, 0.12, 10, skirt, 6.99, 0.06, 0);

  const rugM = add(new PlaneGeometry(5.2, 3.6), std({ map: T.rug(), rough: 1 }), 0.4, 0.006, -0.8, g, false); rugM.rotation.x = -Math.PI / 2;

  // ---------- desk corner ----------
  const walnut = std({ map: T.walnut(), rough: 0.45 });
  const blackMetal = std({ color: '#1c1f26', rough: 0.4, metal: 0.7 });
  const alu = std({ color: '#b9bec7', rough: 0.3, metal: 0.85 });
  rbox(2.6, 0.06, 1.1, walnut, -4, 0.78, -4.3, 0.02);
  for (const x of [-5.2, -2.8]) { rbox(0.06, 0.75, 0.06, blackMetal, x, 0.375, -3.85); rbox(0.06, 0.75, 0.06, blackMetal, x, 0.375, -4.75); rbox(0.06, 0.04, 0.96, blackMetal, x, 0.05, -4.3); }

  // laptop
  const laptop = new Group(); laptop.position.set(-4, 0.81, -4.25); g.add(laptop);
  rbox(0.9, 0.025, 0.62, alu, 0, 0.012, 0, 0.012, laptop);
  const kb = add(new PlaneGeometry(0.78, 0.28), std({ color: '#2a2d33', rough: 0.7 }), 0, 0.026, -0.06, laptop, false); kb.rotation.x = -Math.PI / 2;
  const tp = add(new PlaneGeometry(0.28, 0.17), std({ color: '#a9aeb7', rough: 0.35, metal: 0.6 }), 0, 0.026, 0.19, laptop, false); tp.rotation.x = -Math.PI / 2;
  const lid = new Group(); lid.position.set(0, 0.025, -0.31); lid.rotation.x = -0.28; laptop.add(lid);
  rbox(0.9, 0.6, 0.02, alu, 0, 0.3, 0, 0.012, lid);
  const codeTex = T.codeScreen();
  codeTex.wrapT = RepeatWrapping; codeTex.repeat.set(1, 0.92);
  const laptopScreen = std({ color: '#000000', emissive: '#ffffff', emissiveMap: codeTex, ei: 1.1, rough: 0.2 });
  add(new PlaneGeometry(0.84, 0.53), laptopScreen, 0, 0.31, 0.012, lid, false);
  // mouse, mug, headphones, notebook, photo frame
  rbox(0.07, 0.035, 0.12, std({ color: '#e5e7eb', rough: 0.35 }), -3.25, 0.82, -4.1, 0.03);
  const mugM = std({ color: '#f1ede4', rough: 0.35 });
  add(new CylinderGeometry(0.045, 0.04, 0.11, 24, 1, true), mugM, -4.85, 0.865, -3.95).material = mugM;
  add(new CylinderGeometry(0.04, 0.04, 0.005, 24), std({ color: '#3b2416', rough: 0.2 }), -4.85, 0.9, -3.95);
  add(new TorusGeometry(0.03, 0.008, 8, 16, Math.PI), mugM, -4.9, 0.865, -3.95).rotation.set(0, Math.PI / 2, -Math.PI / 2);
  const hp = add(new TorusGeometry(0.11, 0.014, 10, 32, Math.PI), blackMetal, -2.95, 0.83, -4.55); hp.rotation.set(-Math.PI / 2, 0, 0.4);
  for (const s of [-1, 1]) add(new CylinderGeometry(0.05, 0.05, 0.035, 20), std({ color: '#26272c', rough: 0.6 }), -2.95 + s * 0.1, 0.82, -4.53).rotation.z = Math.PI / 2;
  rbox(0.32, 0.02, 0.22, std({ color: '#7c2d12', rough: 0.8 }), -3.4, 0.82, -4.6, 0.01).rotation.y = 0.2;
  const frame = new Group(); frame.position.set(-4.95, 0.81, -4.62); frame.rotation.set(-0.12, 0.35, 0); g.add(frame);
  rbox(0.26, 0.32, 0.025, walnut, 0, 0.16, 0, 0.008, frame);
  const photoM = std({ color: '#ffffff', rough: 0.5 });
  add(new PlaneGeometry(0.21, 0.27), photoM, 0, 0.16, 0.014, frame, false);
  if (c.profile.photo?.startsWith('/')) new TextureLoader().load(c.profile.photo, (t) => { t.colorSpace = SRGBColorSpace; photoM.map = t; photoM.needsUpdate = true; });
  // desk lamp (arm + cone shade) with the main warm light
  const lampG = new Group(); lampG.position.set(-5.05, 0.81, -4.5); g.add(lampG);
  add(new CylinderGeometry(0.1, 0.12, 0.03, 28), blackMetal, 0, 0.015, 0, lampG);
  const arm1 = add(new CylinderGeometry(0.012, 0.012, 0.5, 10), blackMetal, 0.06, 0.25, 0.04, lampG); arm1.rotation.z = -0.25;
  const arm2 = add(new CylinderGeometry(0.012, 0.012, 0.4, 10), blackMetal, 0.25, 0.55, 0.12, lampG); arm2.rotation.set(0.3, 0, -1.1);
  const shade = add(new ConeGeometry(0.11, 0.17, 28, 1, true), std({ color: '#d9b77a', rough: 0.5, metal: 0.4 }), 0.42, 0.6, 0.2, lampG); shade.rotation.set(0.4, 0, 0.5);
  (shade.material as Mat).side = DoubleSide;
  add(new SphereGeometry(0.035, 12, 10), new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(3) }), 0.41, 0.56, 0.21, lampG, false);
  const lamp = new PointLight('#ffb36b', 9, 7, 2); lamp.position.set(-4.64, 1.32, -4.28); g.add(lamp);   // no shadow: a point-light shadow costs 6 extra renders a frame
  const screenGlow = new RectAreaLight('#8fc7ff', 2.2, 0.8, 0.5); screenGlow.position.set(-4, 1.15, -4.45); screenGlow.lookAt(-4, 1, -2.5); g.add(screenGlow);

  // office chair
  const chair = new Group(); chair.position.set(-4, 0, -3.15); g.add(chair);
  const fabric = std({ color: '#2b2f3a', rough: 0.95 });
  rbox(0.56, 0.09, 0.54, fabric, 0, 0.5, 0, 0.04, chair);
  const back = rbox(0.52, 0.66, 0.07, fabric, 0, 0.95, 0.3, 0.04, chair); back.rotation.x = 0.12;
  add(new CylinderGeometry(0.03, 0.03, 0.4, 14), alu, 0, 0.27, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = rbox(0.3, 0.035, 0.05, blackMetal, Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15, 0.015, chair); leg.rotation.y = -a;
    add(new SphereGeometry(0.03, 10, 8), blackMetal, Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29, chair);
  }
  for (const s of [-1, 1]) rbox(0.05, 0.04, 0.3, blackMetal, s * 0.3, 0.7, 0.02, 0.02, chair);
  anchor('desk', -4, 1.2, -4.2);
  click('desk', laptop, 'My desk');

  // poster above the desk
  rbox(0.62, 0.86, 0.03, std({ color: '#111', rough: 0.4 }), -5.4, 2.55, -4.98, 0.01);
  add(new PlaneGeometry(0.56, 0.8), std({ map: T.poster(), rough: 0.6 }), -5.4, 2.55, -4.96, g, false);

  // ---------- bookshelf (left wall) ----------
  const shelf = new Group(); shelf.position.set(-6.7, 0, 0.2); g.add(shelf);
  const shelfWood = std({ map: T.walnut(), rough: 0.55 });
  for (const z of [-1.8, 1.8]) rbox(0.5, 3, 0.05, shelfWood, 0.05, 1.5, z, 0.01, shelf);
  box(0.03, 3, 3.6, std({ color: '#1e1712', rough: 0.9 }), -0.2, 1.5, 0, shelf);
  for (const y of [0.08, 0.75, 1.45, 2.15, 2.85]) rbox(0.5, 0.045, 3.6, shelfWood, 0.05, y, 0, 0.01, shelf);
  const titles = [...c.skills, 'Algorithms', 'Clean Code', 'Systems', 'Networks'];
  const spineCols = ['#1e3a8a', '#7f1d1d', '#14532d', '#713f12', '#4c1d95', '#0f766e', '#831843', '#334155'];
  let bz = -1.65, bi = 0;
  const bookRow = new Group(); shelf.add(bookRow);
  click('books', bookRow, 'Fundamentals');
  for (const y of [2.19, 1.49]) {
    bz = -1.65;
    while (bz < 1.6) {
      const th = 0.06 + ((bi * 7) % 5) * 0.012, bh = 0.4 + ((bi * 3) % 4) * 0.045;
      if (y === 1.49 && bz > -1.25 && bz < -0.15) { bz = -0.1; continue; }    // gap for the calculator + ATM toy
      const m = new MeshStandardMaterial({ map: T.spine(titles[bi % titles.length], spineCols[bi % spineCols.length], bi + 3), roughness: 0.7 });
      const book = add(new BoxGeometry(0.3, bh, th), m, 0.12, y + bh / 2, bz + th / 2, bookRow);
      // map only on the spine (+x face): other faces get a plain colour
      book.material = [m, std({ color: spineCols[bi % spineCols.length] }), std({ color: '#efe6d2' }), std({ color: '#efe6d2' }), std({ color: '#efe6d2' }), std({ color: '#efe6d2' })] as unknown as Mat;
      if (bi % 9 === 4) book.rotation.x = 0.18;
      bz += th + 0.006; bi++;
    }
  }
  // origin story: old calculator + a little ATM model
  const calc = new Group(); calc.position.set(0.1, 1.5, -1); calc.rotation.set(0, Math.PI / 2, -0.35); shelf.add(calc);
  rbox(0.16, 0.24, 0.03, std({ color: '#3f3f46', rough: 0.6 }), 0, 0.12, 0, 0.01, calc);
  add(new PlaneGeometry(0.12, 0.045), std({ color: '#9fb59a', emissive: '#9fb59a', ei: 0.25, rough: 0.3 }), 0, 0.2, 0.016, calc, false);
  for (let i = 0; i < 16; i++) rbox(0.024, 0.02, 0.012, std({ color: i % 4 === 3 ? '#f97316' : '#d4d4d8', rough: 0.5 }), -0.045 + (i % 4) * 0.03, 0.05 + Math.floor(i / 4) * 0.03, 0.016, 0.004, calc);
  click('calculator', calc, 'My first calculator app');
  const atm = new Group(); atm.position.set(0.12, 1.5, -0.55); atm.rotation.y = Math.PI / 2; shelf.add(atm);
  rbox(0.2, 0.32, 0.16, std({ color: '#1d4ed8', rough: 0.5 }), 0, 0.16, 0, 0.015, atm);
  add(new PlaneGeometry(0.12, 0.08), std({ color: '#000', emissive: '#7dd3fc', ei: 0.8 }), 0, 0.22, 0.081, atm, false);
  click('calculator', atm, 'ATM simulator');
  // trophy + plant on the lower shelf
  const gold = std({ color: '#d4a63a', rough: 0.25, metal: 0.9 });
  add(new CylinderGeometry(0.05, 0.07, 0.04, 20), gold, 0.1, 0.795, 0.9, shelf);
  add(new CylinderGeometry(0.015, 0.015, 0.1, 12), gold, 0.1, 0.86, 0.9, shelf);
  add(new SphereGeometry(0.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0.1, 0.98, 0.9, shelf).rotation.x = Math.PI;
  plant(0.1, 0.78, -1.2, 0.45, shelf);
  anchor('calculator', -6.55, 1.62, -0.8);
  anchor('books', -6.55, 2.35, 1.4);

  // fairy lights along the top of the shelf and across the back wall
  const bulbs: Vector3[] = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26; bulbs.push(new Vector3(-6.6 + t * 12.9, 3.75 - Math.sin(t * Math.PI * 3) ** 2 * 0.28, -4.95)); }
  for (let i = 0; i <= 10; i++) { const t = i / 10; bulbs.push(new Vector3(-6.45, 3.0 - Math.sin(t * Math.PI * 2) ** 2 * 0.1, -1.6 + t * 3.6)); }
  const bulbMesh = new InstancedMesh(new SphereGeometry(0.03, 10, 8), new MeshBasicMaterial({ color: new Color('#ffcf85').multiplyScalar(2.6) }), bulbs.length);
  bulbs.forEach((p, i) => bulbMesh.setMatrixAt(i, new Matrix4().makeTranslation(p.x, p.y, p.z)));
  g.add(bulbMesh);
  for (const x of [-4, 0, 4]) { const fl = new PointLight('#ffc070', 1.2, 4, 2); fl.position.set(x, 3.5, -4.6); g.add(fl); }

  // ---------- back wall: whiteboard + project boxes + GitHub monitor ----------
  rbox(3.3, 1.7, 0.05, alu, 0, 2.05, -4.97, 0.02);
  add(new PlaneGeometry(3.2, 1.6), std({ map: T.whiteboard(c.projects.map((p) => p.title)), rough: 0.25 }), 0, 2.05, -4.94, g, false);
  rbox(1.2, 0.04, 0.08, alu, 0.6, 1.18, -4.92, 0.01);
  ['#1d5fd1', '#1d9a5b', '#c2410c'].forEach((col, i) => add(new CylinderGeometry(0.012, 0.012, 0.13, 10), std({ color: col, rough: 0.4 }), 0.25 + i * 0.16, 1.215, -4.9).rotation.z = Math.PI / 2);
  rbox(3.1, 0.72, 0.6, walnut, 0, 0.36, -4.62, 0.02);
  for (const x of [-0.78, 0.78]) add(new PlaneGeometry(1.4, 0.6), std({ color: '#3a2618', rough: 0.6 }), x, 0.36, -4.315, g, false);
  c.projects.slice(0, 4).forEach((p, i) => {
    const bx = new Group(); bx.position.set(-1.08 + i * 0.72, 0.72, -4.6); bx.rotation.y = (i - 1.5) * 0.06; g.add(bx);
    rbox(0.5, 0.34, 0.38, std({ color: p.color, rough: 0.7 }), 0, 0.17, 0, 0.02, bx);
    const lid = new Group(); lid.position.set(0, 0.36, -0.2); bx.add(lid); lids.push(lid);
    rbox(0.52, 0.06, 0.4, std({ color: new Color(p.color).multiplyScalar(0.7).getStyle(), rough: 0.6 }), 0, 0, 0.2, 0.02, lid);
    const inner = new PointLight(p.color, 0, 1.2, 2); inner.position.set(0, 0.3, 0); bx.add(inner); lid.userData.light = inner;
    click(`project:${i}`, bx, p.title);
    add(new PlaneGeometry(0.32, 0.16), std({ map: T.boxLabel(p.title, p.color), rough: 0.8 }), 0, 0.17, 0.192, bx, false);
  });
  anchor('projects', 0, 1.4, -4.6);

  rbox(1.95, 1.15, 0.07, std({ color: '#0b0c10', rough: 0.3, metal: 0.4 }), 3.7, 2.2, -4.96, 0.03);
  const ghScreen = std({ color: '#000000', emissive: '#ffffff', emissiveMap: T.contribScreen(c.profile.github.split('/').filter(Boolean).pop() ?? 'github', []), ei: 1, rough: 0.2 });
  const ghMesh = add(new PlaneGeometry(1.86, 1.05), ghScreen, 3.7, 2.2, -4.92, g, false);
  const ghGlow = new RectAreaLight('#7ee787', 1.6, 1.8, 1); ghGlow.position.set(3.7, 2.2, -4.85); ghGlow.lookAt(3.7, 1.6, 0); g.add(ghGlow);
  anchor('github', 3.7, 2.2, -4.9);
  click('github', ghMesh, 'Live GitHub');

  // ---------- right wall: corkboard + window with the city behind ----------
  const cb = new Group(); cb.position.set(7.0, 1.95, -1.6); cb.rotation.y = -Math.PI / 2; g.add(cb);
  rbox(2.3, 1.48, 0.05, walnut, 0, 0, 0, 0.02, cb);
  add(new PlaneGeometry(2.2, 1.38), std({ map: T.corkboard(c.beyond.items), rough: 0.95 }), 0, 0, 0.03, cb, false);
  anchor('beyond', 6.95, 1.95, -1.6);
  click('beyond', cb, 'Beyond code');

  const win = new Group(); win.position.set(7.1, 2, 2.4); win.rotation.y = -Math.PI / 2; g.add(win);
  const frameM = std({ color: '#e8e4dc', rough: 0.5 });
  for (const [w, h, x, y] of [[2.5, 0.08, 0, 0.92], [2.5, 0.08, 0, -0.92], [0.08, 1.9, -1.22, 0], [0.08, 1.9, 1.22, 0], [0.05, 1.8, 0, 0], [2.4, 0.05, 0, 0.1]] as const) rbox(w, h, 0.12, frameM, x, y, 0, 0.01, win);
  rbox(2.7, 0.06, 0.3, frameM, 0, -0.98, 0.1, 0.01, win);                                  // sill
  const glass = new MeshPhysicalMaterial({ color: '#9fb6e0', transmission: 0.92, roughness: 0.05, thickness: 0.02, transparent: true, opacity: 0.18 });
  add(new PlaneGeometry(2.36, 1.78), glass, 0, 0, -0.02, win, false);
  const city = add(new PlaneGeometry(9, 6.5), new MeshBasicMaterial({ map: T.skyline() }), 0, 0.4, -4.5, win, false);
  city.castShadow = false;
  for (const s of [-1, 1]) {                                                                 // curtains with soft folds
    const geo = new PlaneGeometry(0.75, 2.6, 24, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 26) * 0.04);
    geo.computeVertexNormals();
    const cur = add(geo, std({ color: '#3b2f55', rough: 0.95 }), s * 1.55, 0.05, 0.16, win);
    (cur.material as Mat).side = DoubleSide;
  }
  plant(0.9, -0.95, 0.12, 0.35, win);
  const winLight = new RectAreaLight('#8aa6ff', 3.2, 2.3, 1.7); winLight.position.set(6.95, 2, 2.4); winLight.lookAt(0, 1.4, 2.4); g.add(winLight);
  anchor('window', 6.95, 2, 2.4);
  click('window', win, "What's next");

  // big floor plant in the front-left corner
  plant(-6.2, 0, 3.6, 1.1);

  // ---------- light: moonlight through the window, soft sky fill ----------
  g.add(new HemisphereLight('#7f93c9', '#2b1d14', 0.5));
  const moon = new DirectionalLight('#a9bcff', 1.6);
  moon.position.set(16, 7.5, 3.4); moon.target.position.set(2, 0, 2.2);
  moon.castShadow = true; moon.shadow.mapSize.set(1536, 1536); moon.shadow.bias = -0.0008; moon.shadow.radius = 3;
  Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 40 });
  g.add(moon, moon.target);

  function plant(x: number, y: number, z: number, size: number, parent: Object3D = g) {
    const p = new Group(); p.position.set(x, y, z); p.scale.setScalar(size); parent.add(p);
    add(new CylinderGeometry(0.16, 0.12, 0.3, 24), std({ color: '#c4835a', rough: 0.85 }), 0, 0.15, 0, p);
    add(new CylinderGeometry(0.15, 0.15, 0.02, 24), std({ color: '#2a1c12', rough: 1 }), 0, 0.29, 0, p);
    const leaf = std({ color: '#2f6b3a', rough: 0.7 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, tilt = 0.5 + (i % 3) * 0.2;
      const l = add(new IcosahedronGeometry(0.12, 1), leaf, Math.cos(a) * 0.12, 0.45 + (i % 3) * 0.12, Math.sin(a) * 0.12, p);
      l.scale.set(0.5, 1.6, 0.18); l.rotation.set(Math.sin(a) * tilt, -a, Math.cos(a) * tilt);
    }
  }

  // only big objects cast shadows; small props just receive them (keeps the shadow pass cheap)
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.castShadow) return;
    m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 0) * o.getWorldScale(new Vector3()).x < 0.3) m.castShadow = false;
  });

  return {
    group: g, anchors, screens: { laptop: laptopScreen, github: ghScreen }, clickables, lids, codeTex,
    setGithub(user, weeks) { ghScreen.emissiveMap?.dispose(); ghScreen.emissiveMap = T.contribScreen(user, weeks); ghScreen.needsUpdate = true; },
  };
}
