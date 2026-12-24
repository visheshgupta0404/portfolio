import {
  AdditiveBlending, BackSide, BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, RepeatWrapping, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type Texture,
} from 'three';
import { DOORS, DOOR_H, ROOMS, WALL_H, WALL_T, WINDOWS, roomAt, type DoorDef, type RoomId } from './layout';
import * as T from '../game/textures';
import { woodFloor } from '../workshop/textures';
import { doorPlate, floorTex, namePlate } from './textures';
import * as Arch from './arch';

/** One fadeable wall panel: both painted faces share the fade. `axis`/`at`/`from`/`to` describe it in plan view. */
interface Panel { mats: MeshStandardMaterial[]; axis: 'x' | 'z'; at: number; from: number; to: number; fade: number }

export interface Shell {
  solids: Mesh[];
  group: Group;
  /** Everything in front of the front door. Local space: the door at the origin, +z towards the visitor. */
  porch: Group;
  rooms: Record<RoomId, Group>;
  doors: { def: DoorDef; leaf: Object3D; open: number; want: number; /** +1 or -1: every door opens away from you, into the room you are walking into. */ swing: number }[];
  /** Fade walls between the camera and what it's looking at (plan-view test). */
  fadeWalls(cam: Vector3, focus: Vector3): void;
  sky: { top: Color; bottom: Color; sun: Sprite; moon: Sprite; windows: MeshBasicMaterial; skyline: MeshBasicMaterial; dome: ShaderMaterial };
  ceilings: Mesh[];
  city: Arch.City;
  /** Sky and city: only drawn while a window can be seen. */
  view: Group;
}

export function buildShell(scene: Object3D, who: { name: string; line: string }): Shell {
  const group = new Group(); scene.add(group);
  const rooms = Object.fromEntries(ROOMS.map((r) => { const g = new Group(); g.name = r.id; group.add(g); return [r.id, g]; })) as Record<RoomId, Group>;
  const panels: Panel[] = [];
  const paint = new Map<string, MeshStandardMaterial>();
  const paintFor = (id: RoomId | 'outside') => {
    const key = id;
    if (!paint.has(key)) {
      const col = id === 'outside' ? '#2b2d33' : ROOMS.find((r) => r.id === id)!.paint;
      const map = T.darkWall(col); map.name = id;   // painted together with its room
      paint.set(key, new MeshStandardMaterial({ map, color: new Color('#ffffff'), roughness: 0.95 }));
    }
    return paint.get(key)!;
  };

  // ---------- walls with openings, built per wall line and split at room boundaries ----------
  type Opening = { from: number; to: number; y0: number; y1: number };
  const lines: { axis: 'x' | 'z'; at: number; from: number; to: number }[] = [
    { axis: 'x', at: -7.25, from: -10.5, to: 10.5 }, { axis: 'x', at: 7.25, from: -10.5, to: 10.5 },
    { axis: 'x', at: -1.25, from: -10.5, to: 10.5 }, { axis: 'x', at: 1.25, from: -10.5, to: 10.5 },
    { axis: 'z', at: -10.5, from: -7.25, to: 7.25 }, { axis: 'z', at: 10.5, from: -7.25, to: 7.25 },
    { axis: 'z', at: -3.5, from: -7.25, to: -1.25 }, { axis: 'z', at: 3.5, from: -7.25, to: -1.25 },
    { axis: 'z', at: -3.5, from: 1.25, to: 7.25 }, { axis: 'z', at: 3.5, from: 1.25, to: 7.25 },
  ];
  const solids: Mesh[] = [];   // walls and doors: you cannot click through these
  const splits = (axis: 'x' | 'z') => (axis === 'x' ? [-3.5, 3.5] : [-1.25, 1.25]);
  for (const L of lines) {
    const ops: Opening[] = [
      ...DOORS.filter((d) => d.axis === L.axis && Math.abs(d.at - L.at) < 0.01 && d.c > L.from && d.c < L.to).map((d) => ({ from: d.c - d.w / 2, to: d.c + d.w / 2, y0: 0, y1: DOOR_H })),
      ...WINDOWS.filter((w) => w.axis === L.axis && Math.abs(w.at - L.at) < 0.01 && w.from >= L.from && w.to <= L.to).map((w) => ({ from: w.from, to: w.to, y0: w.y0, y1: w.y1 })),
    ].sort((a, b) => a.from - b.from);
    // break the line into spans at room boundaries so each span fades on its own
    const cuts = [L.from, ...splits(L.axis).filter((s) => s > L.from && s < L.to), L.to];
    for (let s = 0; s < cuts.length - 1; s++) {
      const a = cuts[s], b = cuts[s + 1];
      const mid = (a + b) / 2;
      // which room is on each side of this span
      const probe = (off: number): RoomId | 'outside' => (L.axis === 'x' ? roomAt(mid, L.at + off) : roomAt(L.at + off, mid)) ?? 'outside';
      const sideNeg = probe(-0.3), sidePos = probe(0.3);
      const mNeg = paintFor(sideNeg).clone(), mPos = paintFor(sidePos).clone();
      const panel: Panel = { mats: [mNeg, mPos], axis: L.axis, at: L.at, from: a, to: b, fade: 1 };
      panels.push(panel);
      // pieces: full-height between openings, plus below/above each opening
      let cur = a;
      const piece = (p0: number, p1: number, y0: number, y1: number) => {
        if (p1 - p0 < 0.01 || y1 - y0 < 0.01) return;
        for (const [off, m] of [[-WALL_T / 4, mNeg], [WALL_T / 4, mPos]] as const) {
          const len = p1 - p0, h = y1 - y0;
          const geo = L.axis === 'x' ? new BoxGeometry(len, h, WALL_T / 2) : new BoxGeometry(WALL_T / 2, h, len);
          const mesh = new Mesh(geo, m);
          const c = (p0 + p1) / 2;
          if (L.axis === 'x') mesh.position.set(c, (y0 + y1) / 2, L.at + off); else mesh.position.set(L.at + off, (y0 + y1) / 2, c);
          mesh.castShadow = true; mesh.receiveShadow = true;
          group.add(mesh); solids.push(mesh);
        }
      };
      for (const o of ops.filter((o) => o.to > a && o.from < b)) {
        piece(cur, Math.max(cur, o.from), 0, WALL_H);
        piece(Math.max(a, o.from), Math.min(b, o.to), 0, o.y0);
        piece(Math.max(a, o.from), Math.min(b, o.to), o.y1, WALL_H);
        cur = Math.min(b, o.to);
      }
      piece(cur, b, 0, WALL_H);
    }
  }

  const plates = new Map<RoomId, Texture>();   // one sign per room, shared by all its doors
  const named = (id: RoomId) => {
    let t = plates.get(id);
    if (!t) { const r = ROOMS.find((q) => q.id === id)!; t = doorPlate(r.name, r.sees, r.light); t.name = 'hall'; plates.set(id, t); }
    return t;
  };

  // ---------- floors, skirting and ceilings per room ----------
  const ceilings: Mesh[] = [];
  const ceilM = new MeshBasicMaterial({ side: DoubleSide });
  for (const r of ROOMS) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const tex: Texture = r.floor === 'wood' ? woodFloor() : floorTex(r.floor);
    tex.wrapS = tex.wrapT = RepeatWrapping; tex.repeat.set(w / 4, d / 4);
    const floor = new Mesh(new PlaneGeometry(w, d), new MeshStandardMaterial({ map: tex, roughness: r.floor === 'tile' || r.floor === 'steel' ? 0.35 : r.floor === 'dark' ? 0.42 : 0.6, metalness: r.floor === 'steel' ? 0.3 : 0 }));
    if (r.floor === 'dark') floor.material.color.setRGB(1.25, 1.1, 1.15);   // the darkest room: its boards still have to be seen
    floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, cz); floor.receiveShadow = true;
    rooms[r.id].add(floor);   // comes and goes with its room
    const ceil = new Mesh(new PlaneGeometry(w, d), ceilM);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, WALL_H, cz); ceil.visible = false;   // only stops clicks: the real one is built below
    group.add(ceil); ceilings.push(ceil);
    // round ceiling light (emissive disc; the actual light is the shared key light)
    const disc = new Mesh(new CylinderGeometry(0.28, 0.28, 0.04, 24), new MeshBasicMaterial({ color: new Color(r.light).multiplyScalar(1.4) }));
    disc.position.set(cx, Arch.ceiling(rooms[r.id], r), cz);
    rooms[r.id].add(disc);
  }
  // roof slab so the sun can only enter through windows
  const roof = new Mesh(new BoxGeometry(21.6, Arch.TRAY + 0.2, 14.8), new MeshStandardMaterial({ color: '#111', shadowSide: DoubleSide }));
  roof.position.set(0, WALL_H + 0.02 + (Arch.TRAY + 0.2) / 2, 0); roof.castShadow = true; roof.visible = true; group.add(roof);
  roof.material.colorWrite = false; roof.material.depthWrite = false;

  // ---------- doors: frame + hinged leaf ----------
  const frameM = new MeshStandardMaterial({ color: '#e9e4da', roughness: 0.5 });
  const leafM = new MeshStandardMaterial({ color: '#c8b9a2', roughness: 0.55 });
  const frontM = new MeshStandardMaterial({ color: '#232733', roughness: 0.4, metalness: 0.3 });
  const metal = new MeshStandardMaterial({ color: '#c9ced6', roughness: 0.25, metalness: 0.9 });
  const plateM = new MeshStandardMaterial({ color: '#8d94a1', roughness: 0.3, metalness: 0.85 });
  const doors: Shell['doors'] = [];
  for (const d of DOORS) {
    const g = new Group();
    if (d.axis === 'x') g.position.set(d.c, 0, d.at); else { g.position.set(d.at, 0, d.c); g.rotation.y = Math.PI / 2; }
    group.add(g);
    const fm = d.b === 'outside' ? frameM : Arch.black;
    for (const s of [-1, 1]) { const post = new Mesh(new BoxGeometry(0.07, DOOR_H + 0.07, WALL_T + 0.04), fm); post.position.set(s * (d.w / 2 + 0.031), DOOR_H / 2, 0);   // 4 mm proud of the wall's edge, or the two flicker
      g.add(post); }
    const head = new Mesh(new BoxGeometry(d.w + 0.14, 0.07, WALL_T + 0.04), fm); head.position.set(0, DOOR_H + 0.031, 0); g.add(head);
    if (d.b === 'outside') {   // light outside, beside the lobby; black inside, like every other door
      const z = WALL_T / 2 + 0.026, trim = (w: number, h: number, x: number, y: number) => { const o = new Mesh(new BoxGeometry(w, h, 0.012), Arch.black); o.position.set(x, y, z); g.add(o); };
      for (const s of [-1, 1]) trim(0.074, DOOR_H + 0.07, s * (d.w / 2 + 0.031), DOOR_H / 2); trim(d.w + 0.144, 0.074, 0, DOOR_H + 0.031);
    }
    const hinge = new Group(); hinge.position.set(-d.w / 2, 0, 0); g.add(hinge);
    const leaf = new Mesh(new BoxGeometry(d.w - 0.02, DOOR_H - 0.02, 0.045), d.b === 'outside' ? frontM : leafM);
    leaf.position.set(d.w / 2, DOOR_H / 2, 0); leaf.castShadow = true; hinge.add(leaf); solids.push(leaf);
    const knob = new Mesh(new SphereGeometry(0.03, 12, 10), metal); knob.position.set(d.w - 0.1, 1.0, 0.04); hinge.add(knob);
    const knob2 = knob.clone(); knob2.position.z = -0.04; hinge.add(knob2);
    if (d.b !== 'outside') { hinge.remove(knob, knob2); Arch.dressDoor(hinge, leaf, d); }
    // The name plate is fixed to the door itself, so it swings with it. Each side names the room behind the door.
    const plate = (side: 1 | -1, map: Texture, w: number, h: number) => {
      const back = new Mesh(new BoxGeometry(w + 0.02, h + 0.02, 0.014), plateM); back.position.set(d.w / 2, 1.58, side * 0.029); hinge.add(back);
      const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, color: new Color(0.72, 0.72, 0.72) }));
      face.position.set(d.w / 2, 1.58, side * 0.0375); if (side < 0) face.rotation.y = Math.PI; hinge.add(face);
    };
    if (d.b === 'outside') plate(-1, namePlate(who.name, who.line), 0.66, 0.234);
    else { const aSide = d.axis === 'x' ? (d.at < 0 ? -1 : 1) : -1; plate(aSide as 1 | -1, named(d.b), 0.8, 0.283); plate(-aSide as 1 | -1, named(d.a), 0.8, 0.283); }
    doors.push({ def: d, leaf: hinge, open: 0, want: 0, swing: d.axis === 'x' && d.at < 0 ? 1 : -1 });
  }

  // ---------- windows: frame, sill, glass ----------
  const glass = new MeshStandardMaterial({ color: '#bcd4ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.08, depthWrite: false });
  for (const w of WINDOWS) {
    const g = new Group(); const c = (w.from + w.to) / 2, len = w.to - w.from, h = w.y1 - w.y0;
    if (w.axis === 'x') g.position.set(c, 0, w.at); else { g.position.set(w.at, 0, c); g.rotation.y = Math.PI / 2; }
    rooms[w.room].add(g);   // comes and goes with its room
    Arch.bars(g, len, w.y0, w.y1, w.y0 > 0.5);
    const pane = new Mesh(new PlaneGeometry(len, h), glass); pane.position.set(0, (w.y0 + w.y1) / 2, 0); g.add(pane);
  }

  // ---------- outside: a small lobby in front of the door (gone once you are in, so it never blocks a window) ----------
  const porch = new Group(); porch.position.set(-10.5, 0, 0); porch.rotation.y = -Math.PI / 2; group.add(porch);
  const LW = 4.4, LD = 5;
  const tiles = floorTex('tile'); tiles.wrapS = tiles.wrapT = RepeatWrapping; tiles.repeat.set(LW / 6, LD / 4);
  const landing = new Mesh(new PlaneGeometry(LW, LD), new MeshStandardMaterial({ map: tiles, roughness: 0.4 }));
  landing.rotation.x = -Math.PI / 2; landing.position.set(0, 0, LD / 2); landing.receiveShadow = true; porch.add(landing);
  const over = new Mesh(new PlaneGeometry(LW, LD), new MeshStandardMaterial({ color: '#26282e', roughness: 1 }));
  over.rotation.x = Math.PI / 2; over.position.set(0, WALL_H, LD / 2); porch.add(over);
  const sideM = paintFor('outside').clone(); sideM.color.setRGB(1.35, 0.95, 0.72);   // the lamp's warmth, like the wall with the door
  for (const s of [-1, 1]) {
    const side = new Mesh(new PlaneGeometry(LD, WALL_H), sideM); side.position.set(s * LW / 2, WALL_H / 2, LD / 2); side.rotation.y = -s * Math.PI / 2; porch.add(side);
  }
  const lamp = new Mesh(new BoxGeometry(0.25, 0.12, 0.08), new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(2) }));
  lamp.position.set(0, 2.55, 0.11); porch.add(lamp);

  // ---------- sky dome + city ring (seen through every window) ----------
  const top = new Color('#3b2a6b'), bottom = new Color('#ff8a5b');
  const dome = new ShaderMaterial({
    uniforms: { top: { value: top }, bottom: { value: bottom } }, side: BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float k = smoothstep(-0.05, 0.6, vP.y); gl_FragColor = vec4(mix(bottom, top, k), 1.0); }',
  });
  const view = new Group(); group.add(view);
  const sky = new Mesh(new SphereGeometry(80, 32, 16), dome); view.add(sky);
  const disc = (inner: string, outer: string) => T.tex(128, 128, (q, w) => {
    const gr = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, inner); gr.addColorStop(0.35, inner); gr.addColorStop(1, outer);
    q.fillStyle = gr; q.fillRect(0, 0, w, w);
  });
  const sun = new Sprite(new SpriteMaterial({ map: disc('#fff1c9', 'rgba(255,170,90,0)'), color: new Color(1.6, 1.6, 1.6), depthWrite: false, blending: AdditiveBlending, transparent: true }));
  sun.scale.setScalar(14); sun.position.set(-60, 6, 10); view.add(sun);
  const moon = new Sprite(new SpriteMaterial({ map: disc('#eef3ff', 'rgba(160,180,255,0)'), depthWrite: false, blending: AdditiveBlending, transparent: true, opacity: 0 }));
  moon.scale.setScalar(6); moon.position.set(-55, 22, -10); view.add(moon);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blds: [number, number, number][] = [];
  for (let x = 0; x < 2048;) { const w = 30 + rnd() * 70, h = 80 + rnd() * 300; blds.push([x, w, h]); x += w + 3; }
  const skylineTex = T.tex(2048, 512, (q) => { q.clearRect(0, 0, 2048, 512); q.fillStyle = '#fff'; blds.forEach(([x, w, h]) => q.fillRect(x, 512 - h, w, h)); });
  const winTex = T.tex(2048, 512, (q) => {
    q.clearRect(0, 0, 2048, 512);
    blds.forEach(([x, w, h]) => { for (let y = 512 - h + 8; y < 500; y += 14) for (let xx = x + 5; xx < x + w - 6; xx += 10) if (rnd() < 0.33) { q.fillStyle = rnd() < 0.8 ? '#ffcf85' : '#9fd4ff'; q.fillRect(xx, y, 5, 7); } });
  });
  skylineTex.name = winTex.name = 'gaming';   // seen through its window first, not from the front door
  skylineTex.wrapS = winTex.wrapS = 1000; skylineTex.repeat.x = winTex.repeat.x = 3;
  const skyline = new MeshBasicMaterial({ map: skylineTex, color: new Color('#0a0c16'), transparent: true, side: BackSide, depthWrite: false });
  const windows = new MeshBasicMaterial({ map: winTex, transparent: true, opacity: 0.2, side: BackSide, depthWrite: false, blending: AdditiveBlending, color: new Color(1.5, 1.5, 1.5) });
  for (const m of [skyline, windows]) { const ring = new Mesh(new CylinderGeometry(45, 45, 22, 48, 1, true), m); ring.scale.set(1.72, 1.35, 1.72); ring.position.y = -2; view.add(ring); }
  const city = Arch.city(view);
  // each side glows with the light of the room behind it
  Arch.glassWall(rooms.gaming, -3.5, -5.05, -3.05, -1, '#ffb765'); Arch.glassWall(rooms.study, -3.5, -5.05, -3.05, 1, '#8b5cf6');

  const fadeWalls = (cam: Vector3, focus: Vector3) => {
    for (const p of panels) {
      let hit = false;
      if (p.axis === 'x') {
        const a = cam.z - p.at, b = focus.z - p.at;
        if (a * b < 0) { const t = a / (a - b); const x = cam.x + (focus.x - cam.x) * t; hit = x > p.from - 0.3 && x < p.to + 0.3; }
      } else {
        const a = cam.x - p.at, b = focus.x - p.at;
        if (a * b < 0) { const t = a / (a - b); const z = cam.z + (focus.z - cam.z) * t; hit = z > p.from - 0.3 && z < p.to + 0.3; }
      }
      const want = hit ? 0.12 : 1;
      p.fade += (want - p.fade) * 0.15;
      for (const m of p.mats) {
        const faded = p.fade < 0.99;
        if (m.transparent !== faded) { m.transparent = faded; m.depthWrite = !faded; m.needsUpdate = true; }
        m.opacity = p.fade;
      }
    }
  };

  return { group, porch, rooms, doors, fadeWalls, solids, sky: { top, bottom, sun, moon, windows, skyline, dome }, ceilings, city, view };
}
