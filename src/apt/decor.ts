import {
  CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry,
  type BufferGeometry, type Material, type Object3D,
} from 'three';
import { boxShape, planeShape, roundedShape } from './solids';
import * as T from '../game/textures';
import { cable, cushion, turned, upright } from './craft';
import { armchair, contact, plant, pool, type Kit } from './setup';


const cache = new Map<string, MeshStandardMaterial>();
const std = (color: string, roughness = 0.6, metalness = 0) => { const k = `${color}${roughness}${metalness}`; let m = cache.get(k); if (!m) cache.set(k, m = new MeshStandardMaterial({ color, roughness, metalness })); return m; };
const lit = (color: string, k = 1.5) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) });
type Face = 'n' | 's' | 'e' | 'w';
const spot = (p: Object3D, x: number, z: number, f: Face = 's', turn = 0) => { const g = new Group(); g.position.set(x, 0, z); g.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[f] + turn; p.add(g); return g; };

/** The makeover of the four quieter rooms: a library, a maker's bench, glass cabinets and a lounge. Camera paths and boards stay free. */
export function decor(kit: Kit) {
  const { walnut, black, metal } = kit;
  const put = (g: Object3D, geo: BufferGeometry, m: Material, x: number, y: number, z: number, shadow = true) => kit.put(geo, m, x, y, z, g, shadow);
  const box = (g: Object3D, w: number, h: number, d: number, m: Material, x: number, y: number, z: number, shadow = true) => put(g, boxShape(w, h, d), m, x, y, z, shadow);
  const rb = (g: Object3D, w: number, h: number, d: number, m: Material, x: number, y: number, z: number, r = 0.015) => put(g, roundedShape(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z);
  const cyl = (g: Object3D, r0: number, r1: number, h: number, m: Material, x: number, y: number, z: number, n = 20, shadow = true) => put(g, new CylinderGeometry(r0, r1, h, n), m, x, y, z, shadow);
  const face = (g: Object3D, w: number, h: number, m: Material, x: number, y: number, z: number) => put(g, planeShape(w, h), m, x, y, z, false);
  const glowOn = (g: Object3D, w: number, h: number, c: string, k: number, x: number, y: number, z: number, flat = false) => { const o = face(g, w, h, pool(c, k), x, y, z); if (flat) o.rotation.x = -Math.PI / 2; o.receiveShadow = false; o.renderOrder = 2; o.raycast = () => {}; return o; };
  const brass = std('#c79a45', 0.28, 0.95), dark = std('#17181d', 0.5, 0.1), cream = std('#ece6da', 0.8);
  const shelfLight = (wood: string, light: string) => new MeshBasicMaterial({ map: T.tex(64, 256, (q, w, h) => { q.fillStyle = wood; q.fillRect(0, 0, w, h); const g = q.createLinearGradient(0, 0, 0, h); g.addColorStop(0, light); g.addColorStop(0.45, `${light}88`); g.addColorStop(1, `${light}10`); q.fillStyle = g; q.fillRect(0, 0, w, h); }) });
  const bookBack = shelfLight('#24170f', '#b0733a'), caseBack = shelfLight('#33230f', '#d39a4c');
  const warm = lit('#ffcf8f', 1.5);

  const rug = (g: Object3D, x: number, z: number, w: number, d: number, base: string, line: string, dot: string) => {
    const m = new MeshStandardMaterial({ roughness: 1, map: T.tex(1024, Math.round(1024 * d / w), (q, W, H, r) => {
    q.fillStyle = base; q.fillRect(0, 0, W, H); q.strokeStyle = line; q.lineWidth = 14; q.strokeRect(34, 34, W - 68, H - 68); q.lineWidth = 4; q.strokeRect(62, 62, W - 124, H - 124);
    const s = 92; q.lineWidth = 5; for (let i = 0; i * s < W - 200; i++) for (let j = 0; j * s < H - 200; j++) { const cx = 100 + s / 2 + i * s, cy = 100 + s / 2 + j * s, a = s * 0.42; if (cx + a > W - 80 || cy + a > H - 80) continue; q.strokeStyle = (i + j) % 2 ? line : dot; q.beginPath(); q.moveTo(cx, cy - a); q.lineTo(cx + a, cy); q.lineTo(cx, cy + a); q.lineTo(cx - a, cy); q.closePath(); q.stroke(); q.fillStyle = (i + j) % 2 ? dot : line; q.fillRect(cx - 7, cy - 7, 14, 14); }
    for (let i = 0; i < 9000; i++) { q.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; q.fillRect(r() * W, r() * H, 2, 5); }
    }) });
    const o = face(g, w, d, m, x, 0.008, z); o.rotation.x = -Math.PI / 2; return o;
  };
  const BOOKS = ['#7c2f35', '#1f4e79', '#1d6b57', '#b0793a', '#3b3b46', '#c9574b', '#335c81', '#d8c9a8', '#5a4a78', '#8a5a34', '#22556b', '#a9503c'];
  /** Rows of books, some leaning, with gaps for other things. */
  const books = (g: Object3D, x0: number, x1: number, y: number, z: number, seed: number, top = 0.3) => {
    let s = seed * 7919 + 13; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); let x = x0;
    while (x < x1 - 0.05) {
    if (rnd() < 0.07) { x += 0.05 + rnd() * 0.08; continue; }
    const w = 0.022 + rnd() * 0.028, h = top * (0.66 + rnd() * 0.3), d = 0.15 + rnd() * 0.05, c = BOOKS[rnd() * BOOKS.length | 0];
    box(g, w, h, d, std(c, 0.75), x + w / 2, y + h / 2, z, false); box(g, w + 0.001, 0.008, d + 0.002, std('#d9b978', 0.6), x + w / 2, y + h * 0.82, z, false); x += w + 0.002;
    }
  };
  /** An open bookcase with a warm light under every board. Local: centred on x, back at z 0, facing +z. */
  const bookcase = (g: Object3D, x: number, w: number, y0: number, y1: number, n: number, seed: number, d = 0.3) => {
    const h = y1 - y0, step = h / n;
    for (const s of [-1, 1]) box(g, 0.03, h, d, walnut, x + s * (w / 2 - 0.015), y0 + h / 2, d / 2);
    box(g, w, h, 0.01, std('#3b2a20', 0.8), x, y0 + h / 2, 0.006, false);
    for (let i = 0; i <= n; i++) {
    box(g, w - 0.04, 0.028, d, walnut, x, y0 + i * step, d / 2);
    if (i < n) { box(g, w - 0.09, 0.008, 0.012, warm, x, y0 + (i + 1) * step - 0.022, 0.04, false); face(g, w - 0.06, step, bookBack, x, y0 + (i + 0.5) * step, 0.014); }
    if (i < n) books(g, x - w / 2 + 0.05, x + w / 2 - (i % 3 === 1 ? 0.24 : 0.05), y0 + i * step + 0.014, d * 0.55, seed + i, Math.min(0.3, step - 0.08));
    if (i < n && i % 3 === 1) turned2(g, x + w / 2 - 0.14, y0 + i * step + 0.014, d * 0.55, i);
    }
  };
  const turned2 = (g: Object3D, x: number, y: number, z: number, i: number) => { put(g, turned(i % 2 ? [[0, 0], [0.04, 0], [0.062, 0.05], [0.05, 0.11], [0.022, 0.15], [0.03, 0.18], [0.024, 0.18], [0, 0.17]] : [[0, 0], [0.055, 0], [0.06, 0.06], [0.05, 0.12], [0, 0.12]], 24), std(i % 2 ? '#c8704a' : '#e4ddcf', 0.5), x, y, z, false); };
  const floorLamp = (g: Object3D, x: number, z: number, wallZ?: number) => {
    cyl(g, 0.14, 0.15, 0.025, dark, x, 0.013, z, 28); cyl(g, 0.011, 0.011, 1.5, brass, x, 0.77, z, 10);
    const m = new MeshStandardMaterial({ color: '#f1dcb4', roughness: 0.9, side: DoubleSide, emissive: '#ffb766', emissiveIntensity: 0.85 }); put(g, new CylinderGeometry(0.13, 0.2, 0.26, 28, 1, true), m, x, 1.6, z, false); put(g, new SphereGeometry(0.045, 14, 10), lit('#ffe2b0', 2), x, 1.58, z, false);
    glowOn(g, 2.2, 2.2, '#ffb765', 0.30, x, 0.014, z, true); if (wallZ !== undefined) glowOn(g, 2.0, 2.4, '#ffb765', 0.42, x, 1.75, wallZ); contact(g, x, 0.01, z, 0.5, 0.5);
  };
  const pillow = (g: Object3D, x: number, y: number, z: number, c: string, rz = 0) => { const o = put(g, upright(cushion({ w: 0.4, d: 0.38, h: 0.15, p: 3.4, edge: 0.07, crown: 0.02, n: 26 })), std(c, 0.95), x, y, z); o.rotation.z = rz; o.rotation.x = -0.25; return o; };
  /** A long sofa facing +z. */
  const sofa = (g: Object3D, w: number, color: string, n = 3) => {
    const c = std(color, 0.94), sw = (w - 0.36) / n; rb(g, w, 0.2, 0.86, c, 0, 0.27, 0, 0.05);
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.18 + sw * (i + 0.5); put(g, cushion({ w: sw - 0.01, d: 0.7, h: 0.19, p: 5, edge: 0.07, crown: 0.02, n: 28 }), c, x, 0.43, 0.06); put(g, upright(cushion({ w: sw - 0.01, d: 0.52, h: 0.2, p: 4.5, edge: 0.08, crown: 0.03, n: 28 })), c, x, 0.70, -0.3).rotation.x = -0.14; }
    for (const s of [-1, 1]) { rb(g, 0.18, 0.5, 0.88, c, s * (w / 2 - 0.09), 0.38, 0, 0.07); for (const z of [-0.34, 0.34]) cyl(g, 0.02, 0.013, 0.17, walnut, s * (w / 2 - 0.12), 0.085, z, 10); }
    contact(g, 0, 0.012, 0, w * 1.3, 1.5);
  };
  const mug = (g: Object3D, x: number, y: number, z: number, c = '#f2eee6') => { put(g, turned([[0, 0], [0.034, 0], [0.038, 0.01], [0.038, 0.085], [0.034, 0.085], [0.033, 0.02], [0, 0.018]], 20), std(c, 0.4), x, y, z, false); put(g, new TorusGeometry(0.022, 0.005, 6, 14), std(c, 0.4), x + 0.042, y + 0.045, z, false); };

  // ---------- STUDY ----------
  /** The study's own desk stands at x −2, on the back wall: the shelves go around it. */
  function* study(S: Object3D): Generator<void, void> {
    const back = spot(S, 0, -7.165);
    // a library around the desk
    bookcase(back, -3.17, 0.56, 0.04, 2.94, 7, 3); yield; bookcase(back, -0.87, 0.46, 0.04, 2.94, 7, 11); yield;
    bookcase(back, -2.0, 1.8, 2.5, 2.94, 1, 23);
    rug(S, 0.2, -4.4, 3.4, 2.4, '#5e2f2a', '#d3a86c', '#8f4a3a'); yield;
    const c = spot(S, 1.5, -1.95, 'n', 0.35); armchair(kit, c, '#8a4b32'); pillow(c, 0, 0.62, -0.06, '#e2c08a'); floorLamp(S, 2.25, -1.62); glowOn(spot(S, 2.25, -1.345, 'n'), 2.0, 2.4, '#ffb765', 0.42, 0, 1.75, 0);
    yield; const t = spot(S, 0.86, -1.85); cyl(t, 0.2, 0.2, 0.03, walnut, 0, 0.5, 0, 28); cyl(t, 0.018, 0.018, 0.48, brass, 0, 0.25, 0); cyl(t, 0.13, 0.14, 0.02, dark, 0, 0.01, 0); mug(t, 0.08, 0.515, 0.03); box(t, 0.17, 0.03, 0.12, std('#1f4e79', 0.7), -0.05, 0.53, -0.02).rotation.y = 0.4;
  }

  // ---------- PROJECT ROOM ----------
  const screenArt = (seed: number, c: string) => T.tex(768, 432, (q, w, h, r) => {   // lines and bars only: no claims, no numbers
    void seed; q.fillStyle = '#060b16'; q.fillRect(0, 0, w, h); q.strokeStyle = 'rgba(120,170,255,.13)'; q.lineWidth = 2; for (let x = 0; x <= w; x += 48) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, h); q.stroke(); } for (let y = 0; y <= h; y += 48) { q.beginPath(); q.moveTo(0, y); q.lineTo(w, y); q.stroke(); }
    for (let k = 0; k < 2; k++) { q.strokeStyle = k ? '#7fb0ff' : c; q.lineWidth = 6; q.beginPath(); let y = h * (0.35 + k * 0.2); for (let x = 30; x <= w - 30; x += 26) { y += (r() - 0.52) * 50; y = Math.max(50, Math.min(h * 0.72, y)); if (x === 30) q.moveTo(x, y); else q.lineTo(x, y); } q.stroke(); }
    for (let i = 0; i < 18; i++) { q.fillStyle = i % 4 ? 'rgba(127,176,255,.55)' : c; const bh = 14 + r() * 70; q.fillRect(34 + i * 39, h - 26 - bh, 22, bh); }
  });
  function* lab(L: Object3D): Generator<void, void> {
    const wall = spot(L, 5.5, -1.335, 'n');   // the bare wall left of the hallway door, seen on the way out
    box(L, 6.6, 0.012, 0.03, lit('#4f8dff', 1.6), 7, 0.008, -6.32, false); glowOn(L, 7.4, 1.2, '#4f8dff', 0.5, 7, 0.012, -6.15, true);
    // a maker's bench: tools on the wall, a 3D printer at work
    const W = 1.76;   // the open Study door needs the first metre
    rb(wall, W, 0.06, 0.62, walnut, 0, 0.88, 0.37); for (const s of [-1, 1]) { box(wall, 0.06, 0.85, 0.06, black, s * (W / 2 - 0.08), 0.43, 0.1); box(wall, 0.06, 0.85, 0.06, black, s * (W / 2 - 0.08), 0.43, 0.64); } box(wall, W - 0.2, 0.03, 0.5, black, 0, 0.22, 0.36);
    yield; rb(wall, 0.62, 0.52, 0.5, std('#2b3548', 0.5, 0.3), 0.46, 0.58, 0.36); for (let i = 0; i < 3; i++) { box(wall, 0.56, 0.14, 0.012, std('#3c4c69', 0.45, 0.3), 0.46, 0.42 + i * 0.165, 0.615); box(wall, 0.2, 0.014, 0.022, metal, 0.46, 0.46 + i * 0.165, 0.628); }
    const peg = T.tex(1024, 480, (q, w, h) => { q.fillStyle = '#c99b66'; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(60,30,10,.55)'; for (let y = 20; y < h; y += 32) for (let x = 20; x < w; x += 32) { q.beginPath(); q.arc(x, y, 4, 0, 7); q.fill(); } });
    rb(wall, W, 1.22, 0.03, new MeshStandardMaterial({ map: peg, roughness: 0.8 }), 0, 1.72, 0.02); box(wall, W - 0.1, 0.02, 0.03, lit('#ffe2b0', 1.8), 0, 2.36, 0.12, false); glowOn(wall, W * 1.15, 1.7, '#ffcf8f', 0.5, 0, 1.75, 0.04);
    yield; const red = std('#d5473b', 0.45), blu = std('#2f7de1', 0.45), yel = std('#f0b52e', 0.45);
    for (let i = 0; i < 4; i++) { const x = -0.8 + i * 0.1, m = [red, blu, yel, red][i]; put(wall, new CapsuleGeometry(0.017, 0.075, 4, 10), m, x, 1.98, 0.06, false); cyl(wall, 0.005, 0.005, 0.15 + i * 0.012, metal, x, 1.84, 0.06, 8, false); }   // screwdrivers
    for (let i = 0; i < 4; i++) { const x = -0.37 + i * 0.1, L2 = 0.3 - i * 0.04; box(wall, 0.02, L2, 0.008, metal, x, 1.95 - i * 0.01, 0.05, false); for (const e of [-1, 1]) put(wall, new TorusGeometry(0.02, 0.007, 6, 14, 4.6), metal, x, 1.95 + e * (L2 / 2 + 0.012), 0.05, false); }   // spanners
    cyl(wall, 0.016, 0.018, 0.3, std('#8a5a34'), 0.11, 1.88, 0.06, 12, false); rb(wall, 0.14, 0.05, 0.05, metal, 0.11, 2.05, 0.06);   // hammer
    for (const s of [-1, 1]) { put(wall, new CapsuleGeometry(0.011, 0.13, 4, 8), red, 0.28 + s * 0.026, 1.84, 0.06, false).rotation.z = s * 0.16; box(wall, 0.02, 0.07, 0.014, metal, 0.28 + s * 0.008, 1.97, 0.06, false); }   // pliers
    for (let i = 0; i < 3; i++) { const o = put(wall, new TorusGeometry(0.075 - i * 0.004, 0.012, 8, 28), [blu, yel, red][i], 0.44 + i * 0.17, 1.95, 0.06, false); o.scale.y = 1.15; }   // cables
    for (let i = 0; i < 6; i++) rb(wall, 0.13, 0.09, 0.1, [blu, yel, red, yel, blu, red][i], -0.8 + i * 0.16, 1.32, 0.09, 0.01);   // part bins
    yield; const pr = new Group(); pr.position.set(-0.63, 0.91, 0.36); wall.add(pr); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(pr, 0.025, 0.46, 0.025, black, sx * 0.21, 0.23, sz * 0.19); box(pr, 0.46, 0.05, 0.42, black, 0, 0.025, 0); box(pr, 0.46, 0.03, 0.42, black, 0, 0.46, 0); box(pr, 0.4, 0.014, 0.014, metal, 0, 0.32, 0.02); box(pr, 0.06, 0.07, 0.06, std('#e8762c'), 0.02, 0.31, 0.03); put(pr, new ConeGeometry(0.012, 0.03, 10), brass, 0.02, 0.26, 0.03).rotation.x = Math.PI;
    put(pr, turned([[0, 0], [0.06, 0], [0.085, 0.05], [0.07, 0.11], [0.05, 0.15], [0.056, 0.19], [0.05, 0.19], [0, 0.18]], 30), std('#38bdf8', 0.35), 0, 0.055, 0.02); box(pr, 0.38, 0.008, 0.01, lit('#bfe0ff', 1.8), 0, 0.44, 0.19, false); glowOn(pr, 0.8, 0.8, '#7fb0ff', 0.35, 0, 0.056, 0, true);
    yield; const oc = screenArt(1, '#34d399'); rb(wall, 0.46, 0.3, 0.2, std('#39404e', 0.5), -0.13, 1.06, 0.25, 0.02); face(wall, 0.28, 0.2, new MeshBasicMaterial({ map: oc, color: '#cccccc' }), -0.2, 1.07, 0.352); for (let i = 0; i < 3; i++) cyl(wall, 0.018, 0.018, 0.02, cream, 0.03, 1.0 + i * 0.065, 0.355, 14, false).rotation.x = Math.PI / 2;
    box(wall, 0.24, 0.006, 0.17, std('#136b4a', 0.5), 0.36, 0.914, 0.42); for (let i = 0; i < 5; i++) box(wall, 0.03, 0.012, 0.03, dark, 0.28 + (i % 3) * 0.07, 0.922, 0.38 + (i % 2) * 0.07, false); put(wall, cable([[0.24, 0.92, 0.42], [0.12, 0.93, 0.5], [0.0, 0.92, 0.42], [-0.02, 0.96, 0.36]], 0.004), red, 0, 0, 0, false);
    const st = spot(L, 5.35, -2.1); cyl(st, 0.18, 0.18, 0.05, std('#2b3548', 0.8), 0, 0.62, 0, 26); cyl(st, 0.025, 0.025, 0.58, metal, 0, 0.32, 0); cyl(st, 0.2, 0.22, 0.025, dark, 0, 0.013, 0, 26); contact(st, 0, 0.01, 0, 0.7, 0.7);
    contact(wall, 0, 0.01, 0.4, W * 1.2, 1.2);
  }

  // ---------- LEADERSHIP ROOM ----------
  const mic = (g: Object3D, x: number, y: number, z: number) => { put(g, new SphereGeometry(0.033, 16, 12), std('#8b9099', 0.4, 0.7), x, y, z, false); cyl(g, 0.02, 0.014, 0.12, dark, x, y - 0.075, z + 0.012, 14, false).rotation.x = -0.25; };
  function* trophy(P: Object3D, teams: number): Generator<void, void> {
    const plate = new MeshBasicMaterial({ map: T.tex(512, 77, (q, w, h) => { q.fillStyle = '#c79a45'; q.fillRect(0, 0, w, h); q.strokeStyle = '#6b4a18'; q.lineWidth = 4; q.strokeRect(5, 5, w - 10, h - 10); q.fillStyle = '#23170a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 36px Inter, "Segoe UI", sans-serif'; q.fillText('One cup per team I help run', w / 2, h / 2 + 2); }), color: '#d8d8d8' });
    // two lit glass cabinets beside the board, with the tools of running events
    for (const [cx, side] of [[4.45, -1], [9.55, 1]] as const) {
        yield; const c = spot(P, cx, 7.165, 'n'), W = 1.15, H = 2.5, D = 0.42;
        rb(c, W, 0.5, D, walnut, 0, 0.27, D / 2); for (const s of [-1, 1]) { rb(c, W / 2 - 0.03, 0.42, 0.02, walnut, s * W / 4, 0.27, D + 0.005, 0.006); cyl(c, 0.006, 0.006, 0.16, brass, s * 0.05, 0.3, D + 0.03, 8, false); }
        for (const s of [-1, 1]) for (const z of [0.02, D - 0.02]) box(c, 0.03, H - 0.5, 0.03, black, s * (W / 2 - 0.015), 0.5 + (H - 0.5) / 2, z); rb(c, W, 0.06, D, walnut, 0, H, D / 2); box(c, W - 0.04, H - 0.55, 0.012, std('#4a3420', 0.8), 0, 1.5, 0.012, false);
        for (let i = 0; i < 4; i++) { const y = 0.53 + i * 0.49; box(c, W - 0.05, 0.014, D - 0.04, i ? std('#9fb4bd', 0.1, 0.2) : walnut, 0, y, D / 2, false); box(c, W - 0.1, 0.01, 0.014, warm, 0, y + 0.465, 0.05, false); face(c, W - 0.06, 0.49, caseBack, 0, y + 0.245, 0.022); }
        yield; const pane = put(c, planeShape(W - 0.06, H - 0.56), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.07, depthWrite: false }), 0, 1.5, D, false); pane.raycast = () => {};
        const z = D * 0.55, Y = (i: number) => 0.54 + i * 0.49;
        const cup = (x: number, y: number, k: number, m: Material) => { const g = new Group(); g.position.set(x, y, z); g.scale.setScalar(k); c.add(g); box(g, 0.13, 0.05, 0.13, dark, 0, 0.025, 0, false); put(g, turned([[0, 0.05], [0.045, 0.05], [0.014, 0.08], [0.012, 0.12], [0.03, 0.14], [0.075, 0.2], [0.085, 0.29], [0.078, 0.29], [0.06, 0.2], [0, 0.16]], 30), m, 0, 0, 0, false); for (const s of [-1, 1]) { const h = put(g, new TorusGeometry(0.04, 0.008, 8, 18, Math.PI), m, s * 0.085, 0.235, 0, false); h.rotation.z = -s * Math.PI / 2; } };
        // one cup for each team on the board, and a plate that says so
    for (const [at, x, row] of [[-1, 0, 3], [-1, -0.28, 2], [-1, 0.28, 2], [1, -0.25, 3], [1, 0.25, 3], [-1, -0.36, 3]].slice(0, teams)) if (at === side) cup(x, Y(row), row === 3 && !x ? 1.25 : 1.12, brass);
    face(c, 0.44, 0.066, plate, 0, Y(3) + 0.045, D - 0.045).rotation.x = -0.2;
    yield; if (side < 0) {
          const mg = new Group(); mg.position.set(-0.1, Y(1) + 0.12, z); mg.rotation.y = 0.5; c.add(mg); put(mg, new CylinderGeometry(0.115, 0.035, 0.24, 26, 1, true), new MeshStandardMaterial({ color: '#d5473b', roughness: 0.4, side: DoubleSide }), 0.08, 0, 0, false).rotation.z = -Math.PI / 2; cyl(mg, 0.036, 0.036, 0.12, cream, -0.1, 0, 0, 18, false).rotation.z = Math.PI / 2; rb(mg, 0.03, 0.11, 0.03, dark, -0.07, -0.07, 0);
          for (let i = 0; i < 3; i++) { box(c, 0.075, 0.1, 0.006, [std('#2f7de1'), std('#34a37a'), std('#f0b52e')][i], -0.3 + i * 0.3, Y(0) + 0.14, z, false); put(c, new TorusGeometry(0.06, 0.005, 6, 22), [std('#2f7de1'), std('#34a37a'), std('#f0b52e')][i], -0.3 + i * 0.3, Y(0) + 0.25, z, false); }
        } else {
          books(c, -0.48, -0.05, Y(2), z, 31, 0.28); cyl(c, 0.05, 0.06, 0.02, dark, 0.26, Y(2) + 0.012, z, 20, false); cyl(c, 0.006, 0.006, 0.2, dark, 0.26, Y(2) + 0.12, z, 8, false); mic(c, 0.26, Y(2) + 0.28, z);
          rb(c, 0.17, 0.11, 0.08, dark, -0.2, Y(1) + 0.056, z); const l = cyl(c, 0.042, 0.042, 0.08, dark, -0.2, Y(1) + 0.056, z + 0.07, 22, false); l.rotation.x = Math.PI / 2; const l2 = cyl(c, 0.032, 0.032, 0.004, std('#5a78c8', 0.05, 0.6), -0.2, Y(1) + 0.056, z + 0.112, 20, false); l2.rotation.x = Math.PI / 2;
          for (let i = 0; i < 2; i++) { rb(c, 0.055, 0.14, 0.035, std('#22252c', 0.6), 0.14 + i * 0.16, Y(1) + 0.07, z); cyl(c, 0.006, 0.005, 0.1, dark, 0.125 + i * 0.16, Y(1) + 0.19, z, 8, false); } books(c, -0.48, 0.45, Y(0), z, 37, 0.3);
        }
        contact(c, 0, 0.01, 0.25, W * 1.3, 0.9); glowOn(c, 1.9, 1.3, '#ffc77a', 0.4, 0, 0.012, 0.95, true);
    }
    rug(P, 6.1, 3.9, 3.6, 2.5, '#5a2320', '#d8a94a', '#8a3a2c');
  }

  // ---------- CONTACT ROOM ----------
  function* living(V: Object3D): Generator<void, void> {
    // a lounge by the big window
    rug(V, -8.5, 4.4, 3.1, 3.4, '#cdbb9a', '#8a4b32', '#3f5a63');
    yield; const s1 = spot(V, -8.6, 6.55, 'n'); sofa(s1, 2.7, '#3f5a63'); pillow(s1, -0.95, 0.68, 0.0, '#d98a4a', 0.12); pillow(s1, 0.30, 0.68, 0.0, '#ecdcb8', -0.1); pillow(s1, -0.6, 0.66, 0.06, '#8a4b32', 0.15);
    yield; const a = spot(V, -9.6, 2.75, 's', 0.45); armchair(kit, a, '#c9803f');
    yield; const t = spot(V, -8.6, 4.75); cyl(t, 0.52, 0.52, 0.045, walnut, 0, 0.38, 0, 44); for (let i = 0; i < 3; i++) { const q = i * 2.094; cyl(t, 0.022, 0.016, 0.36, walnut, Math.cos(q) * 0.33, 0.18, Math.sin(q) * 0.33, 12); } mug(t, 0.2, 0.403, 0.12); mug(t, -0.12, 0.403, 0.26, '#3f5a63'); box(t, 0.26, 0.025, 0.19, std('#8a4b32', 0.7), -0.18, 0.415, -0.12).rotation.y = 0.3; box(t, 0.22, 0.02, 0.16, cream, -0.17, 0.438, -0.12).rotation.y = 0.1; plant(kit.put, t, 0.18, 0.403, -0.2, 0.3, 'blade', '#e4ddcf', 5, false); contact(t, 0, 0.012, 0, 1.5, 1.5);
    yield; floorLamp(V, -6.95, 6.75, undefined); glowOn(spot(V, -6.95, 7.16, 'n'), 2.2, 2.5, '#ffb765', 0.5, 0, 1.75, 0);
    const art = spot(V, -8.6, 7.16, 'n'); for (const [x, w, h, c] of [[-0.75, 0.56, 0.76, 0], [0, 0.72, 0.76, 1], [0.78, 0.56, 0.76, 2]] as const) { rb(art, w + 0.05, h + 0.05, 0.03, black, x, 1.85, 0.015, 0.006); face(art, w, h, new MeshStandardMaterial({ roughness: 0.9, map: T.tex(360, 480, (q, W, H) => { q.fillStyle = ['#e9dcc3', '#23404a', '#d98a4a'][c]; q.fillRect(0, 0, W, H); q.fillStyle = ['#c9574b', '#f0c070', '#f3e6cd'][c]; q.beginPath(); q.arc(W * 0.55, H * 0.36, 82, 0, 7); q.fill(); for (let i = 0; i < 4; i++) { q.fillStyle = [['#3f5a63', '#5d7b83', '#8a4b32', '#2c3e45'], ['#345b66', '#4a7680', '#1b323a', '#122329'], ['#8a4b32', '#5c2f22', '#3f5a63', '#2c3e45']][c][i]; q.beginPath(); q.moveTo(0, H); q.lineTo(0, H * (0.52 + i * 0.11)); q.bezierCurveTo(W * 0.3, H * (0.42 + i * 0.12), W * 0.6, H * (0.66 + i * 0.09), W, H * (0.5 + i * 0.12)); q.lineTo(W, H); q.fill(); } }) }), x, 1.85, 0.034); }
    plant(kit.put, V, -10.0, 0, 6.75, 1.45, 'broad', '#4a4d55', 8);
  }
  return { study, lab, trophy, living };
}
