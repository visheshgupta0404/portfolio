import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, Scene, Color,
  AmbientLight, HemisphereLight, SpotLight, Object3D,
} from 'three';

/** Rough "blockout" of the workshop room: simple shapes only, real models come in step 2. */
export interface Room { group: Group; anchors: Record<string, Object3D>; screens: Record<string, MeshStandardMaterial> }

const mat = (color: string, extra: Partial<{ emissive: string; emissiveIntensity: number; roughness: number; metalness: number }> = {}) =>
  new MeshStandardMaterial({
    color: new Color(color), roughness: extra.roughness ?? 0.8, metalness: extra.metalness ?? 0.05,
    emissive: new Color(extra.emissive ?? '#000000'), emissiveIntensity: extra.emissiveIntensity ?? 1,
  });

function box(w: number, h: number, d: number, m: MeshStandardMaterial, x: number, y: number, z: number, parent: Object3D) {
  const b = new Mesh(new BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = b.receiveShadow = true;
  parent.add(b);
  return b;
}

export function buildRoom(scene: Scene, accent: string): Room {
  const g = new Group();
  scene.add(g);
  const anchors: Record<string, Object3D> = {};
  const anchor = (name: string, x: number, y: number, z: number) => { const o = new Object3D(); o.position.set(x, y, z); g.add(o); anchors[name] = o; };

  const wall = mat('#141a26'), floor = mat('#1b1612', { roughness: 0.9 }), wood = mat('#5a3d27', { roughness: 0.7 });
  const dark = mat('#20242c'), metal = mat('#8b93a1', { metalness: 0.6, roughness: 0.35 });

  // floor + walls (open to the front so the camera can look in)
  const fl = new Mesh(new PlaneGeometry(14, 10), floor); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  box(14, 4.2, 0.2, wall, 0, 2.1, -5, g);              // back
  box(0.2, 4.2, 10, wall, -7, 2.1, 0, g);              // left
  box(0.2, 4.2, 10, wall, 7, 2.1, 0, g);               // right (window cut-out faked below)
  // rug
  const rug = new Mesh(new PlaneGeometry(5, 3.4), mat('#2a2140')); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, -0.6); g.add(rug);

  // desk + laptop + chair (start)
  box(2.6, 0.08, 1.1, wood, -4, 0.78, -4.2, g);
  for (const [x, z] of [[-5.2, -4.65], [-2.8, -4.65], [-5.2, -3.75], [-2.8, -3.75]]) box(0.07, 0.78, 0.07, dark, x, 0.39, z, g);
  const screen = mat('#0b1220', { emissive: accent, emissiveIntensity: 0.9 });
  box(0.9, 0.04, 0.6, metal, -4, 0.84, -4.1, g);                            // laptop base
  const lid = box(0.9, 0.6, 0.03, metal, -4, 1.15, -4.42, g); lid.rotation.x = -0.25;
  box(0.82, 0.52, 0.01, screen, -4, 1.15, -4.40, g).rotation.x = -0.25;
  const lamp = new PointLight('#ffb36b', 14, 6, 2); lamp.position.set(-5, 1.6, -4.2); lamp.castShadow = true; g.add(lamp);
  box(0.1, 0.7, 0.1, dark, -5, 1.15, -4.3, g);
  box(0.36, 0.18, 0.36, mat('#3a2b1e', { emissive: '#ffb36b', emissiveIntensity: 0.6 }), -5, 1.55, -4.3, g);
  // chair
  box(0.6, 0.08, 0.6, dark, -4, 0.48, -3.15, g);
  box(0.6, 0.7, 0.08, dark, -4, 0.85, -2.85, g);
  box(0.08, 0.48, 0.08, metal, -4, 0.24, -3.15, g);
  anchor('desk', -4, 1.2, -4.2);
  // framed photo on the desk
  box(0.28, 0.34, 0.03, mat('#d9c7a8', { emissive: '#d9c7a8', emissiveIntensity: 0.15 }), -3.1, 0.99, -4.45, g).rotation.y = -0.4;

  // bookshelf on the left wall: calculator (origin) + books (fundamentals)
  box(0.5, 3, 3.6, wood, -6.7, 1.5, 0.2, g);
  for (const y of [0.55, 1.25, 1.95, 2.65]) box(0.48, 0.05, 3.5, mat('#4a3220'), -6.45, y, 0.2, g);
  box(0.12, 0.3, 0.22, mat('#c8c2b4', { emissive: '#ffe1a6', emissiveIntensity: 0.25 }), -6.3, 1.43, -1, g);   // old calculator
  box(0.12, 0.22, 0.32, mat('#3d6b4f'), -6.3, 1.39, -0.5, g);                                                      // ATM toy
  const bookCols = ['#7cc4ff', '#ff8a5b', '#b48cff', '#5bd69a', '#ffd166', '#e2e8f0'];
  for (let i = 0; i < 14; i++) box(0.3, 0.42 + (i % 3) * 0.05, 0.12, mat(bookCols[i % bookCols.length]), -6.35, 2.18 + (i % 3) * 0.02, 0.9 + i * 0.13, g);
  anchor('calculator', -6.3, 1.45, -0.8);
  anchor('books', -6.3, 2.2, 1.6);

  // whiteboard on the back wall with project cards
  box(3.2, 1.6, 0.05, mat('#e8ecf2', { roughness: 0.3 }), 0, 2, -4.88, g);
  const cardCols = ['#5bd69a', '#ffd166', '#b48cff', '#7cc4ff'];
  cardCols.forEach((c, i) => box(0.6, 0.42, 0.02, mat(c, { emissive: c, emissiveIntensity: 0.35 }), -1.1 + i * 0.73, 2.1, -4.84, g));
  // project boxes on a low cabinet under it
  box(3, 0.7, 0.6, wood, 0, 0.35, -4.5, g);
  cardCols.forEach((c, i) => box(0.42, 0.32, 0.36, mat(c, { emissive: c, emissiveIntensity: 0.25 }), -1.05 + i * 0.7, 0.86, -4.5, g));
  anchor('projects', 0, 1.6, -4.7);

  // wall monitor (GitHub)
  box(1.9, 1.1, 0.08, dark, 3.6, 2.2, -4.85, g);
  const gh = mat('#06110b', { emissive: '#5bd69a', emissiveIntensity: 0.55 });
  box(1.78, 0.98, 0.01, gh, 3.6, 2.2, -4.80, g);
  anchor('github', 3.6, 2.2, -4.8);

  // corkboard on the right wall (beyond code)
  box(0.06, 1.4, 2.2, mat('#9c7348'), 6.88, 1.9, -1.6, g);
  for (let i = 0; i < 6; i++) box(0.02, 0.3, 0.4, mat(['#ffd166', '#ff8a5b', '#7cc4ff'][i % 3]), 6.84, 1.65 + (i % 2) * 0.5, -2.3 + Math.floor(i / 2) * 0.7, g);
  anchor('beyond', 6.85, 1.9, -1.6);

  // window on the right wall with a skyline glow behind it
  box(0.05, 1.8, 2.4, mat('#0a1530', { emissive: '#1c3a7a', emissiveIntensity: 0.6 }), 6.86, 2, 2.4, g);
  for (let i = 0; i < 9; i++) box(0.03, 0.3 + ((i * 37) % 5) * 0.15, 0.18, mat('#0d1426', { emissive: '#ffcf7a', emissiveIntensity: 0.35 }), 6.83, 1.3 + (((i * 37) % 5) * 0.15) / 2, 1.4 + i * 0.25, g);
  anchor('window', 6.85, 2, 2.4);

  // lighting: cool moonlight + warm lamp + accent spill
  g.add(new AmbientLight('#8aa0ff', 0.55));
  g.add(new HemisphereLight('#8ea2d8', '#2a1e16', 0.8));
  const moon = new SpotLight('#b7c7ff', 16, 20, 0.6, 0.5); moon.position.set(6, 4, 3); moon.target.position.set(-2, 0, -2); moon.castShadow = true;
  g.add(moon, moon.target);
  const glow = new PointLight(accent, 6, 5, 2); glow.position.set(-4, 1.3, -3.7); g.add(glow);
  const cyl = new Mesh(new CylinderGeometry(0.25, 0.3, 0.5, 16), mat('#2f4a2f')); cyl.position.set(-6.2, 0.25, 3.2); g.add(cyl);   // plant pot
  return { group: g, anchors, screens: { laptop: screen, github: gh } };
}
