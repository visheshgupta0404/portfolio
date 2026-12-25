import { AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D, type Texture } from 'three';
import { boxShape, planeShape, roundedShape } from './solids';
import * as T from '../game/textures';
import { cable, cushion, joined, keycaps, leaves, loft, outline, placed, turned, upright } from './craft';

/** The desk and everything on it, the chair and the shelf. Real measurements, in metres. */
export type Put = (geo: BufferGeometry, m: Material, x: number, y: number, z: number, parent: Object3D, shadow?: boolean) => Mesh;
export interface Kit { led: MeshStandardMaterial; black: Material; metal: Material; walnut: MeshStandardMaterial; glass: Material; put: Put }

const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const std = (color: string, rough = 0.6, metal = 0, map: Texture | null = null) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, map });
const freshRounded = (w: number, h: number, d: number, r = 0.006, seg = 2) => roundedShape(w, h, d, seg, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
/** The same box is only worked out once. */
const boxes = new Map<string, BufferGeometry>();
const rounded = (w: number, h: number, d: number, r = 0.006, seg = 2): BufferGeometry => { const k = `${w},${h},${d},${r},${seg}`; let g = boxes.get(k); if (!g) boxes.set(k, g = freshRounded(w, h, d, r, seg)); return g; };

// ---------- light that lies on things: soft pools and soft shadows ----------
let soft: Texture | null = null;
const softTex = () => soft ??= T.tex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  for (let i = 0; i <= 10; i++) { const k = i / 10; gr.addColorStop(k, `rgba(255,255,255,${((1 - k) ** 2 * (1 + 2 * k)).toFixed(3)})`); }
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
/** A pool of light on a surface. Lies flat unless turned. */
export const pool = (color: string, k: number) => new MeshBasicMaterial({ map: softTex(), color: new Color(color).multiplyScalar(k), transparent: true, depthWrite: false, blending: AdditiveBlending });
const dark = () => new MeshBasicMaterial({ map: softTex(), color: '#000000', transparent: true, opacity: 0.62, depthWrite: false });
let darkM: MeshBasicMaterial | null = null;
/** The soft shadow every object leaves where it touches the floor or a shelf. */
export const contact = (parent: Object3D, x: number, y: number, z: number, w: number, d: number) => {
  const p = new Mesh(planeShape(w, d), darkM ??= dark()); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.renderOrder = 1; p.raycast = () => {}; parent.add(p); return p;
};
const flat = (parent: Object3D, m: Material, x: number, y: number, z: number, w: number, d: number) => { const p = new Mesh(planeShape(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.renderOrder = 2; p.raycast = () => {}; parent.add(p); return p; };

// ---------- plants ----------
let leafM: MeshStandardMaterial | null = null, stemM: MeshStandardMaterial | null = null, soilM: MeshStandardMaterial | null = null;
const leafMat = () => leafM ??= new MeshStandardMaterial({
  roughness: 0.42, side: DoubleSide, map: T.tex(128, 256, (g, w, h, r) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2c6b38'); gr.addColorStop(0.47, '#3f8f4b'); gr.addColorStop(0.5, '#a7d08c'); gr.addColorStop(0.53, '#357f43'); gr.addColorStop(1, '#25602f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let y = -40; y < h; y += 16) for (const s of [-1, 1]) { g.strokeStyle = `rgba(170,215,150,${0.16 + r() * 0.12})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(w / 2, y + 40); g.quadraticCurveTo(w / 2 + s * 30, y + 24, w / 2 + s * 64, y); g.stroke(); }
  }),
});
export type PlantKind = 'broad' | 'blade' | 'vine';
export function plant(put: Put, parent: Object3D, x: number, y: number, z: number, size: number, kind: PlantKind, pot: string, seed = 1, shade = true) {
  const R = kind === 'vine' ? 0.075 : 0.15 * Math.min(1.1, size), H = R * (kind === 'vine' ? 1.5 : 1.9), g = new Group(); g.position.set(x, y, z); parent.add(g);
  put(turned([[0, 0], [R * 0.70, 0], [R * 0.74, H * 0.04], [R * 0.97, H * 0.86], [R * 1.05, H * 0.88], [R * 1.05, H], [R * 0.95, H], [R * 0.92, H * 0.88], [0, H * 0.88]]), std(pot, 0.55), 0, 0, 0, g);
  put(new CylinderGeometry(R * 0.92, R * 0.92, 0.01, 20), soilM ??= std('#2a1c12', 1), 0, H * 0.89, 0, g, false);
  const { leaf, stem } = leaves(kind, kind === 'broad' ? 33 : kind === 'blade' ? 15 : 60, size, seed);
  put(leaf, leafMat(), 0, H * 0.88, 0, g); if (stem) put(stem, stemM ??= std('#5a4630', 0.9), 0, H * 0.88, 0, g, false);
  if (shade) contact(parent, x, y + 0.004, z, R * 4.2, R * 4.2);
  return g;
}

// ---------- the chair ----------
export interface Chair { top: Group; base: Group }
export function buildChair(k: Kit, parent: Object3D): Chair {
  const { put } = k, top = new Group(), base = new Group(); parent.add(base, top);
  const leatherTex = (back: boolean) => T.tex(1024, 512, (g, w, h, r) => {
    g.fillStyle = '#23242c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.09)'; g.fillRect(r() * w, r() * h, 2, 2); }
    const seam = (pts: [number, number][], col = 'rgba(178,140,255,.95)') => {   // a sewn seam: the fold, then the stitches
      const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
      g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 7; path(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2; g.save(); g.translate(4, 0); path(); g.stroke(); g.restore();
      g.setLineDash([9, 6]); g.strokeStyle = col; g.lineWidth = 2.4; path(); g.stroke(); g.setLineDash([]);
    };
    const side = (x0: number, x1: number) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#4a2a96'); gr.addColorStop(0.5, '#6a40cf'); gr.addColorStop(1, '#44268a'); g.fillStyle = gr; g.fillRect(x0, 0, x1 - x0, h); };
    // front half: ribbed centre, violet side bolsters
    side(56, 100); side(412, 456);
    for (let y = 40; y < h - 20; y += 42) { const gr = g.createLinearGradient(0, y, 0, y + 42); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(0.18, 'rgba(255,255,255,.07)'); gr.addColorStop(0.6, 'rgba(255,255,255,.02)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(150, y, 212, 42); }
    seam([[150, 0], [150, h]]); seam([[362, 0], [362, h]]); seam([[102, 0], [102, h]], 'rgba(20,14,40,.9)'); seam([[410, 0], [410, h]], 'rgba(20,14,40,.9)');
    if (back) {
      // rear half: plain shell with a stitched frame, two violet stripes and the initials
      side(512 + 84, 512 + 104); side(512 + 408, 512 + 428);
      seam([[600, 60], [936, 60]]); seam([[600, 470], [936, 470]]);
      g.textAlign = 'center'; g.fillStyle = '#c9b6ff'; g.font = `900 84px ${FONT}`; g.fillText('VG', 768, 170); g.fillStyle = 'rgba(201,182,255,.55)'; g.fillRect(728, 190, 80, 4);
      for (let x = 660; x <= 876; x += 24) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 240); g.lineTo(x, 440); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 4, 240); g.lineTo(x + 4, 440); g.stroke(); }
    }
  });
  const skin = (back: boolean) => std('#ffffff', 0.5, 0, leatherTex(back)), padM = std('#17181e', 0.55), plasticM = std('#1a1b20', 0.5, 0.1), alu = std('#8d93a0', 0.34, 0.85), pillow = std('#5b36bd', 0.7);
  const g3 = (t: number, a: number, s: number) => Math.exp(-(((t - a) / s) ** 2));
  // seat: raised sides, a rounded front edge that lets the legs hang
  put(cushion({ w: 0.56, d: 0.54, h: 0.10, p: 5, edge: 0.045, crown: 0.012, warp: (v) => { const u = Math.abs(v.x) / 0.28, f = Math.max(0, v.z / 0.27); v.y += 0.030 * u ** 4 * (1 - 0.55 * f) - 0.034 * f ** 3; v.x *= 1 - 0.07 * Math.max(0, -v.z / 0.27); } }), skin(false), 0, 0.485, 0.01, top);
  put(rounded(0.44, 0.03, 0.42, 0.012), plasticM, 0, 0.425, 0, top);
  // back: narrow waist, wide shoulders, sides that hold you, a curve for the spine
  const tall = 0.80, backG = cushion({ w: 0.55, d: tall, h: 0.075, p: 4.4, edge: 0.036, crown: 0.010, n: 56, warp: (v) => {
    const t = v.z / tall, u = Math.abs(v.x) / 0.275;   // t: −0.5 at the seat … 0.5 at the top
    v.x *= 0.88 + 0.13 * g3(t, 0.16, 0.20) - 0.09 * g3(t, -0.20, 0.13) - 0.26 * Math.max(0, t - 0.26) / 0.24;
    v.y += 0.052 * u ** 3 * (g3(t, 0.10, 0.20) + 0.8 * g3(t, -0.34, 0.16)) + 0.030 * g3(t, -0.20, 0.16) - 0.045 * Math.max(0, t) ** 2 * 4 * 0.5;
  } });
  const back = new Group(); back.position.set(0, 0.93, -0.275); back.rotation.x = -0.13; top.add(back);
  put(upright(backG), skin(true), 0, 0, 0, back);
  put(upright(cushion({ w: 0.27, d: 0.15, h: 0.08, p: 3.4, edge: 0.04, crown: 0.012 })), pillow, 0, 0.28, 0.050, back);
  put(upright(cushion({ w: 0.33, d: 0.17, h: 0.07, p: 3.4, edge: 0.034, crown: 0.012 })), pillow, 0, -0.17, 0.062, back);
  for (const s of [-1, 1]) {
    put(cable([[s * 0.21, 0.42, -0.06], [s * 0.245, 0.43, -0.19], [s * 0.25, 0.53, -0.27], [s * 0.235, 0.66, -0.285]], 0.017, 14), plasticM, 0, 0, 0, top);
    put(turned([[0, 0], [0.036, 0], [0.036, 0.022], [0.028, 0.028], [0, 0.028]], 20), plasticM, s * 0.262, 0.535, -0.262, top).rotation.z = -s * Math.PI / 2;
    // armrest: bracket, sliding post, soft pad
    put(cable([[s * 0.17, 0.435, 0.0], [s * 0.29, 0.43, 0.0], [s * 0.325, 0.47, 0.0], [s * 0.325, 0.56, 0.0]], 0.014, 12), alu, 0, 0, 0, top);
    put(rounded(0.034, 0.13, 0.062, 0.010), plasticM, s * 0.325, 0.60, 0, top);
    put(cushion({ w: 0.088, d: 0.25, h: 0.028, p: 4, edge: 0.014, crown: 0.004, n: 28 }), padM, s * 0.322, 0.676, 0.025, top);
  }
  put(rounded(0.17, 0.05, 0.21, 0.014), plasticM, 0, 0.392, -0.01, top);
  put(cable([[0.08, 0.392, 0.03], [0.17, 0.390, 0.04], [0.235, 0.382, 0.04]], 0.006, 8), alu, 0, 0, 0, top); put(rounded(0.05, 0.012, 0.028, 0.005), plasticM, 0.245, 0.381, 0.04, top);
  // gas spring, five-armed base, twin wheels
  put(turned([[0.0, 0.10], [0.030, 0.10], [0.030, 0.24], [0.026, 0.25], [0.0, 0.25]], 20), plasticM, 0, 0, 0, base); put(new CylinderGeometry(0.014, 0.014, 0.16, 16), alu, 0, 0.31, 0, base);
  put(turned([[0, 0.062], [0.044, 0.066], [0.050, 0.10], [0.036, 0.125], [0, 0.125]], 24), alu, 0, 0, 0, base);
  const arm = loft([0, 0.25, 0.6, 0.9, 1].map((u) => outline(16, 0.040 - 0.014 * u, 0.050 - 0.022 * u, 4).map((v) => new Vector3(v.x, 0.098 - 0.030 * u ** 1.6 + v.z, 0.03 + u * 0.27))));
  const wheel = turned([[0, -0.009], [0.021, -0.009], [0.0265, -0.005], [0.0265, 0.005], [0.021, 0.009], [0, 0.009]], 18), hood = new TorusGeometry(0.024, 0.0085, 8, 14, Math.PI);
  const arms: BufferGeometry[] = [], wheels: BufferGeometry[] = [], hoods: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, x = Math.sin(a) * 0.295, z = Math.cos(a) * 0.295, spin = a + 0.7 + i * 0.5;
    arms.push(placed(arm, 0, 0, 0, 0, a));
    for (const s of [-1, 1]) wheels.push(placed(wheel, x + Math.cos(spin) * s * 0.0145, 0.0265, z - Math.sin(spin) * s * 0.0145, 0, spin, Math.PI / 2));
    hoods.push(placed(hood, x, 0.029, z, 0, spin + Math.PI / 2));
  }
  put(joined(arms), alu, 0, 0, 0, base); put(joined(wheels), std('#0f1014', 0.6), 0, 0, 0, base); put(joined(hoods), plasticM, 0, 0, 0, base);
  contact(base, 0, 0.010, 0, 0.95, 0.95);
  return { top, base };
}

// ---------- the desk ----------
const ROWS: [string, number][][] = [
  [['Esc', 1], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], ['Del', 1], ['', -1]],
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['←', 2], ['Hm', 1]],
  [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5], ['PU', 1]],
  [['Caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['Enter', 2.25], ['PD', 1]],
  [['Shift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['Shift', 1.75], ['↑', 1], ['End', 1]],
  [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['', 6.25], ['Fn', 1], ['Ctrl', 1], ['←', 1], ['↓', 1], ['→', 1]],
];
export interface DeskArt { main: Material; code: Material; status: Material }
export interface Desk { main: Group; code: Group; can: Object3D; pc: Group; fans: Object3D[]; blobs: Object3D[] }

export function* buildDesk(k: Kit, parent: Object3D, DX: number, art: DeskArt): Generator<void, Desk> {
  const { put, led, black, walnut, glass } = k, TOP = 0.79, plastic = std('#17181d', 0.55, 0.1), rubber = std('#0d0e11', 0.95), alu = std('#a4a9b4', 0.32, 0.8), Z0 = -6.725;
  // top: one walnut slab with a soft front edge, steel lifting legs, a cable tray
  put(rounded(2.74, 0.034, 0.85, 0.012, 3), walnut, DX, TOP - 0.017, Z0, parent);
  for (const s of [-1, 1]) {
    put(rounded(0.085, 0.42, 0.062, 0.006), black, DX + s * 1.10, 0.25, Z0 - 0.02, parent); put(rounded(0.066, 0.36, 0.046, 0.005), alu, DX + s * 1.10, 0.575, Z0 - 0.02, parent);
    put(rounded(0.085, 0.034, 0.72, 0.012), black, DX + s * 1.10, 0.022, Z0, parent); put(rounded(0.075, 0.022, 0.62, 0.006), black, DX + s * 1.10, 0.745, Z0, parent);
    contact(parent, DX + s * 1.10, 0.008, Z0, 0.36, 1.15);
  }
  put(rounded(2.1, 0.05, 0.07, 0.008), black, DX, 0.72, Z0 - 0.16, parent); put(rounded(1.5, 0.012, 0.16, 0.004), black, DX, 0.655, Z0 - 0.30, parent);
  put(boxShape(2.66, 0.010, 0.012), led, DX, TOP - 0.040, Z0 + 0.405, parent, false);   // light strip under the front edge
  contact(parent, DX, 0.007, Z0, 3.2, 1.35);
  yield;
  // desk mat: contour lines, a sewn edge
  const mat = T.tex(1536, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1b1430'); gr.addColorStop(0.55, '#15121f'); gr.addColorStop(1, '#221a3f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const f = (x: number, y: number) => Math.sin(x * 0.0042 + Math.sin(y * 0.006) * 1.3) + Math.cos(y * 0.0078 - x * 0.0021) + Math.sin((x + y) * 0.0031 + 1);
    const S = 8, nx = Math.ceil(w / S) + 1, F = new Float64Array(nx * (Math.ceil(h / S) + 1)); for (let i = 0; i < F.length; i++) F[i] = f((i % nx) * S, Math.floor(i / nx) * S); g.lineWidth = 1.7;
    for (let L = -2.6; L < 2.8; L += 0.26) {
      g.strokeStyle = Math.abs(((L + 2.6) / 0.26) % 4) < 0.5 ? 'rgba(170,130,255,.75)' : 'rgba(120,90,200,.38)'; g.beginPath();
      for (let y = 0; y < h; y += S) for (let x = 0; x < w; x += S) {
        const at = (y / S) * nx + x / S, a = F[at] - L, b = F[at + 1] - L, c = F[at + nx + 1] - L, d = F[at + nx] - L;
        if ((a > 0) === (b > 0) && (b > 0) === (c > 0) && (c > 0) === (d > 0)) continue;   // no line crosses this square
        const p: [number, number][] = [];
        if (a * b < 0) p.push([x + (S * a) / (a - b), y]); if (b * c < 0) p.push([x + S, y + (S * b) / (b - c)]); if (d * c < 0) p.push([x + (S * d) / (d - c), y + S]); if (a * d < 0) p.push([x, y + (S * a) / (a - d)]);
        if (p.length > 1) { g.moveTo(...p[0]); g.lineTo(...p[1]); }
      }
      g.stroke();
    }
    g.setLineDash([10, 5]); g.strokeStyle = '#8b5cf6'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18);
  });
  put(rounded(0.98, 0.004, 0.40, 0.002), rubber, DX + 0.12, TOP + 0.002, -6.515, parent, false);
  const matP = flat(parent, new MeshStandardMaterial({ map: mat, roughness: 0.95 }), DX + 0.12, TOP + 0.0046, -6.515, 0.972, 0.392); matP.receiveShadow = true; matP.renderOrder = 0;
  yield;
  // keyboard: 75 %, aluminium case, real keys
  const U = 0.0205, W = 16.2 * U, D = 6.3 * U, keys: { x: number; z: number; w: number; d: number }[] = [], names: { t: string; x: number; z: number; w: number }[] = [];
  ROWS.forEach((row, j) => { let x = -8.05 * U; const z = (j - 2.5) * U * (j ? 1 : 1.03) - (j ? 0 : 0.003); row.forEach(([t, w]) => { if (w < 0) return; keys.push({ x: x + (w * U) / 2, z, w: w * U - 0.0019, d: U - 0.0019 }); names.push({ t, x: x + (w * U) / 2, z, w: w * U }); x += w * U; if ((j === 0 && ['Esc', 'F4', 'F8', 'F12'].includes(t))) x += U * 0.32; }); });
  const caps = T.tex(1536, Math.round((1536 * D) / W), (g, w, h) => {
    const s = w / W; g.fillStyle = '#26272e'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    names.forEach(({ t, x, z, w: kw }) => {
      const cx = w / 2 + x * s, cy = h / 2 + z * s, special = kw > U * 1.1 || ['Hm', 'PU', 'PD', 'End', 'Del', 'Fn', 'Ctrl'].includes(t), hot = t === 'Esc' || t === 'Enter', arrow = ['↑', '↓', '→'].includes(t) || (t === '←' && kw < U * 1.1);
      g.fillStyle = hot ? '#8b5cf6' : arrow ? '#4c2fa0' : special && t ? '#33343e' : '#e4e1ea'; g.fillRect(cx - (kw * s) / 2, cy - (U * s) / 2, kw * s, U * s);
      g.fillStyle = hot || arrow || (special && t) ? '#ffffff' : '#25262d'; g.font = `700 ${t.length > 1 ? 25 : 40}px ${FONT}`; g.fillText(t, cx, cy + 2);
    });
  });
  const kb = new Group(); kb.position.set(DX - 0.03, TOP + 0.006, -6.452); kb.rotation.x = 0.055; parent.add(kb);
  put(rounded(W + 0.014, 0.017, D + 0.014, 0.006, 3), alu, 0, 0.009, 0, kb); put(boxShape(W + 0.002, 0.002, D + 0.002), led, 0, 0.0178, 0, kb, false);
  put(keycaps(keys, W, D), new MeshStandardMaterial({ map: caps, roughness: 0.62 }), 0, 0.0195, 0, kb, false);
  put(turned([[0, 0], [0.0085, 0], [0.0085, 0.012], [0.0072, 0.0135], [0, 0.0135]], 24), alu, 7.35 * U, 0.018, -2.6 * U, kb, false);
  put(cable([[0.03, 0.01, -D / 2], [0.05, 0.012, -0.13], [0.02, 0.006, -0.22], [0.08, 0.004, -0.38]], 0.0026, 20), rubber, 0, 0, 0, kb, false);
  yield;
  // mouse: a palm-shaped shell, split buttons, wheel, light line
  const mouse = new Group(); mouse.position.set(DX + 0.37, TOP + 0.005, -6.450); mouse.rotation.y = -0.10; parent.add(mouse);
  put(cushion({ w: 0.066, d: 0.122, h: 0.026, p: 3, edge: 0.020, crown: 0.012, n: 36, warp: (v, up) => { const t = v.z / 0.122; v.x *= 1 - 0.14 * Math.exp(-(((t - 0.02) / 0.18) ** 2)); if (up) v.y += Math.max(0, v.y) * 0.5 * Math.exp(-(((t - 0.12) / 0.30) ** 2)); v.y = Math.max(v.y, -0.012); } }), std('#e9e7ee', 0.38), 0, 0.0135, 0, mouse);
  put(boxShape(0.0013, 0.004, 0.050), rubber, 0, 0.0308, -0.034, mouse, false).rotation.x = -0.20; put(placed(new CylinderGeometry(0.0085, 0.0085, 0.0065, 18), 0, 0, 0, 0, 0, Math.PI / 2), rubber, 0, 0.0285, -0.034, mouse, false);
  put(placed(new TorusGeometry(0.031, 0.0013, 6, 30, Math.PI), 0, 0, 0, Math.PI / 2), led, 0, 0.0105, 0.028, mouse, false);

  yield;
  // ---------- monitors ----------
  const screen = (w: number, h: number, m: Material, x: number, y: number, z: number, ry: number) => {
    const g = new Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    put(rounded(w + 0.016, h + 0.026, 0.014, 0.005, 3), plastic, 0, -0.005, -0.004, g); put(rounded(w * 0.72, h * 0.62, 0.030, 0.012, 3), plastic, 0, -0.01, -0.024, g);
    put(planeShape(w, h), m, 0, 0, 0.0036, g, false); put(boxShape(w + 0.004, 0.0016, 0.0012), alu, 0, -h / 2 - 0.0085, 0.0034, g, false); put(boxShape(0.010, 0.0018, 0.0014), led, w / 2 - 0.03, -h / 2 - 0.0135, 0.0034, g, false);
    return g;
  };
  const main = screen(1.10, 0.619, art.main, DX, 1.285, -6.955, 0);
  // the main one on its own stand
  put(loft([0, 0.5, 1].map((u) => outline(20, 0.075 - 0.012 * u, 0.026, 5).map((v) => new Vector3(v.x, TOP + 0.012 + u * 0.40, -7.03 + v.z + u * 0.03)))), alu, 0, 0, 0, parent).position.x = DX;
  put(rounded(0.30, 0.012, 0.21, 0.006, 3), alu, DX, TOP + 0.006, -7.0, parent); contact(parent, DX, TOP + 0.0015, -6.98, 0.46, 0.34);
  // a light bar on top of it, and the pool of light it makes
  put(placed(new CylinderGeometry(0.0115, 0.0115, 0.46, 18), 0, 0, 0, 0, 0, Math.PI / 2), black, 0, 0.331, 0.022, main); put(boxShape(0.42, 0.003, 0.006), new MeshBasicMaterial({ color: new Color('#fff0d8').multiplyScalar(1.5) }), 0, 0.3205, 0.026, main, false); put(rounded(0.05, 0.034, 0.036, 0.006), black, 0, 0.322, -0.004, main);
  // the side ones on jointed arms clamped to the desk
  let code = main;
  for (const [s, m] of [[-1, art.code], [1, art.status]] as const) {
    const x = DX + s * 1.075, ry = -s * 0.42, z = -6.86, side = screen(0.89, 0.50, m, x, 1.30, z, ry); if (s < 0) code = side;
    const px = DX + s * 0.92, pz = -7.09, bx = x + Math.sin(ry) * -0.05, bz = z - Math.cos(ry) * 0.05;
    put(new CylinderGeometry(0.0165, 0.0165, 0.42, 18), alu, px, TOP + 0.21, pz, parent); put(rounded(0.09, 0.05, 0.08, 0.008), black, px, TOP + 0.012, pz + 0.01, parent); put(new CylinderGeometry(0.026, 0.026, 0.05, 18), black, px, TOP + 0.36, pz, parent);
    put(cable([[px, TOP + 0.36, pz], [(px + bx) / 2 - s * 0.03, TOP + 0.44, pz + 0.015], [bx, 1.30, bz]], 0.0165, 12), alu, 0, 0, 0, parent); put(rounded(0.11, 0.11, 0.014, 0.006), black, bx, 1.30, bz + 0.012, parent).rotation.y = ry;
  }
  // light from the screens and the bar on the desk
  const glow = pool('#7f86ff', 0.30); flat(parent, glow, DX, TOP + 0.0056, -6.66, 1.7, 0.75); flat(parent, pool('#ffe3bd', 0.20), DX, TOP + 0.0060, -6.52, 1.0, 0.55);

  yield;
  // ---------- speakers ----------
  const cone = turned([[0.0, 0.004], [0.012, 0.007], [0.020, 0.002], [0.040, 0.012], [0.046, 0.015], [0.050, 0.012], [0.053, 0.012], [0.054, 0.0]], 28), dome = turned([[0, 0.007], [0.007, 0.005], [0.011, 0.001], [0.018, 0.004], [0.020, 0.0]], 20);
  for (const s of [-1, 1]) {
    const g = new Group(); g.position.set(DX + s * 0.665, TOP, -6.90); g.rotation.y = -s * 0.22; parent.add(g);
    put(rounded(0.125, 0.215, 0.15, 0.008, 3), walnut, 0, 0.1125, 0, g); put(rounded(0.118, 0.207, 0.008, 0.004), plastic, 0, 0.1125, 0.074, g);
    put(placed(cone, 0, 0, 0, Math.PI / 2), rubber, 0, 0.075, 0.076, g, false); put(placed(new TorusGeometry(0.0525, 0.0022, 8, 32)), alu, 0, 0.075, 0.079, g, false); put(placed(dome, 0, 0, 0, Math.PI / 2), alu, 0, 0.170, 0.077, g, false);
    contact(parent, DX + s * 0.665, TOP + 0.0014, -6.89, 0.24, 0.26);
  }

  yield;
  // ---------- headphones on their stand ----------
  const hp = new Group(); hp.position.set(DX - 0.98, TOP, -6.50); hp.rotation.y = 0.55; parent.add(hp);
  put(turned([[0, 0], [0.062, 0], [0.066, 0.004], [0.064, 0.012], [0.016, 0.016], [0, 0.016]], 30), walnut, 0, 0, 0, hp); put(new CylinderGeometry(0.0075, 0.0085, 0.25, 16), alu, 0, 0.138, 0, hp); put(cushion({ w: 0.085, d: 0.042, h: 0.020, p: 3, edge: 0.010, n: 24 }), walnut, 0, 0.268, 0, hp);
  const band = (r0: number, w: number, t: number, lift: number) => loft(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 1.06 - 0.03 * Math.PI; return outline(12, t, w, 3).map((v) => new Vector3(Math.cos(a) * (r0 + v.x) * 0.94, lift + Math.sin(a) * (r0 + v.x) * 1.12, v.z)); }));
  put(band(0.094, 0.030, 0.0050, 0.178), plastic, 0, 0, 0, hp); put(band(0.0875, 0.036, 0.0120, 0.180), std('#34353e', 0.85), 0, 0, 0, hp);
  const cup = cushion({ w: 0.076, d: 0.096, h: 0.034, p: 2.5, edge: 0.013, crown: 0.004, n: 32 }), pad = new TorusGeometry(0.030, 0.0125, 12, 30);
  for (const s of [-1, 1]) {
    const c = new Group(); c.position.set(s * 0.096, 0.142, 0); c.rotation.set(0, 0, s * -0.07); hp.add(c);
    put(placed(cup, 0, 0, 0, 0, 0, 0).rotateX(Math.PI / 2).rotateY(s * Math.PI / 2), plastic, s * 0.006, 0, 0, c);
    const soft = placed(pad, 0, 0, 0).scale(1, 1.28, 1).rotateY(Math.PI / 2); put(soft, std('#3a3b46', 0.9), -s * 0.017, 0, 0, c);
    put(placed(new TorusGeometry(0.0215, 0.0017, 8, 30), 0, 0, 0).scale(1, 1.2, 1).rotateY(Math.PI / 2), led, s * 0.0262, 0, 0, c, false);
    put(cable([[s * -0.002, 0.055, 0.018], [s * 0.012, 0.030, 0.045], [s * 0.012, -0.002, 0.049]], 0.0035, 10), alu, 0, 0, 0, c, false); put(cable([[s * -0.002, 0.055, -0.018], [s * 0.012, 0.030, -0.045], [s * 0.012, -0.002, -0.049]], 0.0035, 10), alu, 0, 0, 0, c, false);
  }
  contact(parent, DX - 0.98, TOP + 0.0014, -6.50, 0.24, 0.24);

  yield;
  // ---------- can, mug, notebook, small plant ----------
  const canTex = T.tex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0f2a18'); gr.addColorStop(1, '#12a150'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#d9ffe6'; g.textAlign = 'center'; for (const x of [w * 0.25, w * 0.75]) { g.font = `900 120px ${FONT}`; g.fillText('3AM', x, 260); g.font = `700 40px ${FONT}`; g.fillText('FUEL', x, 320); } });
  const can = new Group(); can.position.set(DX + 0.76, TOP, -6.52); can.rotation.y = -1.25; parent.add(can);
  put(new CylinderGeometry(0.0265, 0.0265, 0.104, 26, 1, true), new MeshStandardMaterial({ map: canTex, metalness: 0.6, roughness: 0.3 }), 0, 0.064, 0, can); put(turned([[0, 0.003], [0.019, 0], [0.0265, 0.012]], 26), alu, 0, 0, 0, can); put(turned([[0.0265, 0], [0.0225, 0.010], [0.0215, 0.007], [0, 0.007]], 26), alu, 0, 0.116, 0, can);
  const mug = new Group(); mug.position.set(DX - 0.50, TOP, -6.56); parent.add(mug); const clay = std('#efe9df', 0.35);
  put(turned([[0, 0], [0.034, 0], [0.039, 0.006], [0.041, 0.09], [0.0385, 0.092], [0.0365, 0.012], [0, 0.010]], 30), clay, 0, 0, 0, mug); put(new CylinderGeometry(0.037, 0.037, 0.002, 24), std('#2a150a', 0.15), 0, 0.078, 0, mug, false); put(placed(new TorusGeometry(0.024, 0.0052, 10, 20, Math.PI), 0, 0, 0, 0, 0, -Math.PI / 2), clay, 0.040, 0.047, 0, mug); mug.rotation.y = -0.6;
  put(turned([[0, 0], [0.046, 0], [0.048, 0.003], [0, 0.004]], 26), std('#7a5233', 0.8), DX - 0.50, TOP, -6.56, parent, false); contact(parent, DX - 0.50, TOP + 0.0014, -6.56, 0.15, 0.15);
  put(rounded(0.15, 0.014, 0.21, 0.003), std('#1d2b4a', 0.75), DX + 1.0, TOP + 0.007, -6.50, parent).rotation.y = 0.28; put(rounded(0.145, 0.010, 0.204, 0.002), std('#f1ecdf', 0.9), DX + 1.0015, TOP + 0.0072, -6.4985, parent, false).rotation.y = 0.28; put(placed(new CylinderGeometry(0.0038, 0.0038, 0.135, 10), 0, 0, 0, Math.PI / 2, 0.75), alu, DX + 1.0, TOP + 0.018, -6.49, parent, false);
  plant(put, parent, DX + 1.27, TOP, -6.58, 0.20, 'blade', '#e6e0d5', 5).scale.set(1.35, 1.1, 1.35);
  yield;
  // lava lamp: glass, warm wax
  const lava = new Group(); lava.position.set(DX - 1.26, TOP, -6.60); parent.add(lava);
  put(turned([[0, 0], [0.052, 0], [0.054, 0.006], [0.036, 0.085], [0, 0.085]], 26), alu, 0, 0, 0, lava); put(turned([[0.026, 0.275], [0.017, 0.33], [0, 0.332]], 26), alu, 0, 0, 0, lava);
  put(turned([[0.036, 0.085], [0.049, 0.13], [0.046, 0.19], [0.026, 0.275]], 26), new MeshStandardMaterial({ color: '#ff9ad0', emissive: '#c2277a', emissiveIntensity: 0.55, transparent: true, opacity: 0.42, roughness: 0.08, depthWrite: false }), 0, 0, 0, lava, false).renderOrder = 3;
  const wax = new MeshBasicMaterial({ color: new Color('#ff6fae').multiplyScalar(1.5) }), blobs = [[0.024, 0.115], [0.015, 0.165], [0.011, 0.215], [0.017, 0.245]].map(([r, y], i) => { const b = put(new SphereGeometry(r, 16, 12), wax, (i % 2 ? 1 : -1) * 0.006, y, 0, lava, false); b.userData = { y, r, i }; return b; });
  flat(parent, pool('#ff4f9a', 0.30), DX - 1.26, TOP + 0.0052, -6.60, 0.5, 0.5);

  yield;
  // ---------- the computer: glass case on a low stand ----------
  const pc = new Group(); pc.position.set(DX - 1.80, 0, -6.72); pc.rotation.y = -0.50; parent.add(pc);
  for (const y of [0.02, 0.30]) put(rounded(0.36, 0.022, 0.50, 0.006), walnut, 0, y, 0, pc);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(new CylinderGeometry(0.009, 0.009, 0.28, 10), black, sx * 0.155, 0.16, sz * 0.225, pc);
  put(rounded(0.15, 0.16, 0.20, 0.006), std('#3b3f4a', 0.9), -0.06, 0.112, 0.08, pc); put(rounded(0.05, 0.19, 0.16, 0.003), std('#7c3aed', 0.7), 0.075, 0.127, 0.10, pc); put(rounded(0.035, 0.17, 0.15, 0.003), std('#e0a33e', 0.7), 0.122, 0.117, 0.10, pc);
  contact(parent, DX - 1.80, 0.008, -6.72, 0.85, 0.95);
  const box = new Group(); box.position.y = 0.315; pc.add(box); const inner = std('#1c1e25', 0.6, 0.3), CH = 0.47, CD = 0.45, CW = 0.25;
  for (const y of [0.012, CH]) put(rounded(CW, 0.018, CD, 0.006), plastic, 0, y, 0, box);
  put(rounded(0.012, CH - 0.02, CD - 0.01, 0.003), inner, -CW / 2 + 0.008, CH / 2, 0, box); put(rounded(CW - 0.02, CH - 0.02, 0.012, 0.003), inner, 0, CH / 2, -CD / 2 + 0.008, box); put(new CylinderGeometry(0.004, 0.004, CH - 0.02, 8), alu, CW / 2 - 0.007, CH / 2, CD / 2 - 0.007, box);
  put(rounded(CW - 0.03, 0.075, CD - 0.03, 0.004), plastic, -0.006, 0.060, 0, box);
  const board = T.tex(768, 768, (g, w, h, r) => {
    g.fillStyle = '#14161d'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(110,140,220,.28)'; g.lineWidth = 2;
    for (let i = 0; i < 90; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 4; q++) { if (r() > 0.5) x += (r() - 0.5) * 200; else y += (r() - 0.5) * 200; g.lineTo(x, y); } g.stroke(); }
    const chip = (x: number, y: number, a: number, b: number, c = '#2b2f3b') => { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x + 5, y + 6, a, b); const gr = g.createLinearGradient(x, y, x + a, y + b); gr.addColorStop(0, '#4a5060'); gr.addColorStop(0.3, c); gr.addColorStop(1, '#1b1e27'); g.fillStyle = gr; g.fillRect(x, y, a, b); };
    chip(60, 40, 130, 330); chip(210, 40, 330, 80); chip(430, 520, 250, 160); chip(80, 520, 300, 46); chip(80, 640, 300, 46); for (let i = 0; i < 12; i++) chip(206 + i * 27, 126, 18, 26, '#596072'); for (let i = 0; i < 8; i++) { g.fillStyle = '#8d96aa'; g.beginPath(); g.arc(620 + (i % 2) * 46, 380 + (i >> 1) * 32, 11, 0, 7); g.fill(); }
    g.fillStyle = '#aab6d8'; g.font = `800 34px ${FONT}`; g.fillText('VG · Z99', 455, 606);
  });
  const boardP = put(planeShape(0.29, 0.31), new MeshStandardMaterial({ map: board, roughness: 0.5, metalness: 0.3, emissive: '#ffffff', emissiveMap: board, emissiveIntensity: 0.40 }), -0.108, 0.285, -0.062, box, false); boardP.rotation.y = Math.PI / 2;
  yield;
  // memory, graphics card, cooler with its little display
  for (let i = 0; i < 4; i++) { put(boxShape(0.034, 0.105, 0.005), inner, -0.088, 0.335, 0.012 + i * 0.012, box, false); put(boxShape(0.007, 0.105, 0.0055), led, -0.069, 0.335, 0.012 + i * 0.012, box, false); }
  put(rounded(0.125, 0.042, 0.275, 0.008, 3), std('#d8dae2', 0.32, 0.5), -0.035, 0.193, -0.062, box); put(rounded(0.118, 0.006, 0.262, 0.002), plastic, -0.035, 0.2165, -0.062, box, false); put(boxShape(0.002, 0.006, 0.235), led, 0.0285, 0.196, -0.062, box, false);
  const face = T.tex(256, 256, (g, w) => { g.fillStyle = '#05060a'; g.fillRect(0, 0, w, w); g.lineWidth = 16; g.strokeStyle = '#2a2350'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.strokeStyle = '#a78bfa'; g.beginPath(); g.arc(128, 128, 104, 2.4, 5.4); g.stroke(); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `800 84px ${FONT}`; g.fillText('42°', 134, 150); g.fillStyle = '#b9a8ff'; g.font = `700 28px ${FONT}`; g.fillText('CPU', 128, 190); });
  put(placed(new CylinderGeometry(0.036, 0.038, 0.045, 30), 0, 0, 0, 0, 0, Math.PI / 2), plastic, -0.082, 0.335, -0.070, box); const lcd = put(planeShape(0.058, 0.058), new MeshBasicMaterial({ map: face }), -0.0585, 0.335, -0.070, box, false); lcd.rotation.y = Math.PI / 2;
  for (const s of [0, 1]) put(cable([[-0.070, 0.352, -0.098 - s * 0.006], [-0.030 + s * 0.012, 0.375, -0.125 - s * 0.012], [-0.025 + s * 0.012, 0.415, -0.110 - s * 0.012], [-0.050, 0.448, -0.080 - s * 0.012]], 0.0062, 14), rubber, 0, 0, 0, box, false);
  put(rounded(0.13, 0.026, 0.30, 0.004), inner, -0.045, 0.448, -0.02, box);
  for (let i = 0; i < 5; i++) put(cable([[-0.10, 0.205, 0.060 + i * 0.006], [-0.030, 0.190, 0.085 + i * 0.006], [0.0, 0.140, 0.080 + i * 0.006], [-0.01, 0.095, 0.070 + i * 0.006]], 0.0024, 10), i % 2 ? pinkCable : whiteCable, 0, 0, 0, box, false);
  yield;
  // three fans, glowing rings, turning blades
  const vane = loft([0, 0.5, 1].map((u) => outline(8, 0.024 + 0.012 * u, 0.0014, 2).map((v) => { const a = 0.62 - 0.12 * u; return new Vector3(v.x * Math.cos(a) + u * 0.012, 0.016 + u * 0.034, v.x * Math.sin(a) + v.z); }))), blades = joined([...Array.from({ length: 7 }, (_, i) => placed(vane, 0, 0, 0, 0, 0, (i / 7) * Math.PI * 2)), placed(turned([[0, 0.007], [0.015, 0.007], [0.018, 0.002], [0.018, -0.007], [0, -0.007]], 20), 0, 0, 0, Math.PI / 2)]);
  const fanM = std('#b9bdd0', 0.5), ringG = new TorusGeometry(0.0545, 0.0030, 8, 40), fans: Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const f = new Group(); f.position.set(-0.070, 0.165 + i * 0.125, 0.155); f.rotation.y = Math.PI / 2; box.add(f);
    put(new TorusGeometry(0.058, 0.0045, 6, 40), plastic, 0, 0, 0, f, false); put(ringG, led, 0, 0, 0.004, f, false); const b = put(blades, fanM, 0, 0, 0, f, false); fans.push(b);
  }
  put(planeShape(CD - 0.02, CH - 0.02), glass, CW / 2 - 0.004, CH / 2, 0, box, false).rotation.y = Math.PI / 2; put(planeShape(CW - 0.02, CH - 0.02), glass, 0, CH / 2, CD / 2 - 0.004, box, false);
  put(new CylinderGeometry(0.008, 0.008, 0.004, 16), led, 0.07, CH + 0.010, 0.17, box, false);
  put(cable([[DX - 1.75, 0.60, -7.0], [DX - 1.45, 0.42, -7.08], [DX - 1.15, 0.52, -7.08], [DX - 0.9, 0.66, -7.05]], 0.006, 24), rubber, 0, 0, 0, parent, false); put(cable([[DX - 1.75, 0.56, -7.02], [DX - 1.40, 0.34, -7.09], [DX - 1.05, 0.48, -7.09], [DX - 0.8, 0.66, -7.05]], 0.0045, 24), rubber, 0, 0, 0, parent, false);
  return { main, code, can, pc, fans, blobs };
}
const whiteCable = std('#e8e6f2', 0.8), pinkCable = std('#8b5cf6', 0.8);

// ---------- the shelf unit: cabinet below, lit shelves above ----------
export const SHELF = { x: -4.93, w: 1.42, z: -7.0, d: 0.32, boards: [0.58, 1.02, 1.36, 1.70, 2.04, 2.38] };
/** Books standing on a shelf: rounded spines with titles. Returns the width used. */
function books(put: Put, parent: Object3D, x: number, y: number, z: number, list: { t: string; c: string; h: number; w: number }[], leanLast = false) {
  let at = x; const paper = std('#e9e2d0', 0.95);
  const spine = T.tex(1024, 512, (g, w, h, r) => {
    const n = list.length, cw = w / n;
    list.forEach((b, i) => {
      const x0 = i * cw, gr = g.createLinearGradient(x0, 0, x0 + cw, 0); g.fillStyle = b.c; g.fillRect(x0, 0, cw, h); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(0.25, 'rgba(255,255,255,.14)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gr; g.fillRect(x0, 0, cw, h);
      g.fillStyle = 'rgba(255,240,200,.75)'; g.fillRect(x0, 40, cw, 7); g.fillRect(x0, h - 56, cw, 7); if (r() > 0.4) g.fillRect(x0, 58, cw, 3);
      g.save(); g.translate(x0 + cw / 2, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff8e6'; g.font = `800 ${Math.min(62, cw * 0.55)}px ${FONT}`; g.fillText(b.t, 0, 2, h - 130); g.restore();
    });
  }), cover = new MeshStandardMaterial({ map: spine, roughness: 0.7 });
  const covers: BufferGeometry[] = [], pages: BufferGeometry[] = [];
  list.forEach((b, i) => {
    const d = 0.155 + (i % 3) * 0.012, g = freshRounded(b.w, b.h, d, 0.004, 2), uv = g.attributes.uv, p = g.attributes.position, lean = leanLast && i === list.length - 1 ? 0.16 : 0;
    for (let q = 0; q < uv.count; q++) uv.setXY(q, (i + 0.5 + (p.getX(q) / b.w) * 0.94) / list.length, 0.5 + (p.getY(q) / b.h) * 0.98);
    covers.push(placed(g, at + b.w / 2 + lean * b.h * 0.5, y + b.h / 2 - (lean ? 0.002 : 0), z - (i % 2) * 0.006, 0, 0, lean)); pages.push(placed(boxShape(b.w * 0.72, 0.004, d - 0.012), at + b.w / 2 + lean * b.h * 0.05, y + b.h + 0.0005, z, 0, 0, lean)); at += b.w + 0.0015;
  });
  put(joined(covers), cover, 0, 0, 0, parent); put(joined(pages), paper, 0, 0, 0, parent, false);
  return at - x;
}

export function* buildShelf(k: Kit, parent: Object3D): Generator<void, { slot: Vector3 }> {
  const { put, led, black, walnut } = k, S = SHELF, g = new Group(); g.position.set(S.x, 0, S.z); parent.add(g);
  const alu = std('#b9bdc8', 0.3, 0.85), brass = std('#c79a45', 0.28, 0.95), matte = std('#17181d', 0.5, 0.1), top = S.boards[5], W = S.w, D = S.d;
  // frame, back panel with the light of the strips already in it
  for (const s of [-1, 1]) put(rounded(0.028, top, D, 0.005), walnut, s * (W / 2 - 0.014), top / 2, 0, g);
  S.boards.forEach((y, i) => put(rounded(W - 0.03, i === 5 ? 0.030 : 0.024, D, 0.005), walnut, 0, y - 0.012, 0, g));
  const inside = T.tex(1024, 1024, (q, w, h, r) => {
    q.fillStyle = '#3a2a20'; q.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { q.strokeStyle = `rgba(${r() > 0.5 ? '20,10,5' : '150,105,70'},${0.05 + r() * 0.10})`; q.beginPath(); const x = r() * w; q.moveTo(x, 0); q.bezierCurveTo(x + r() * 14 - 7, h * 0.3, x + r() * 14 - 7, h * 0.7, x, h); q.stroke(); }
    S.boards.slice(0, 5).forEach((y, i) => { const y0 = (1 - (S.boards[i + 1] - 0.02) / top) * h, y1 = (1 - y / top) * h, gr = q.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgba(255,196,120,.85)'); gr.addColorStop(0.25, 'rgba(255,176,96,.42)'); gr.addColorStop(1, 'rgba(255,160,80,.05)'); q.fillStyle = gr; q.fillRect(0, y0, w, y1 - y0); });
  });
  const inM = new MeshStandardMaterial({ map: inside, roughness: 0.75, emissive: '#ffffff', emissiveMap: inside, emissiveIntensity: 0.42 });
  put(planeShape(W - 0.05, top), inM, 0, top / 2, -D / 2 + 0.008, g, false);
  const strip = new MeshBasicMaterial({ color: new Color('#ffcf8f').multiplyScalar(1.5) }); for (let i = 1; i < 6; i++) put(boxShape(W - 0.09, 0.006, 0.010), strip, 0, S.boards[i] - 0.028, -D / 2 + 0.030, g, false);
  yield;
  // cabinet: two doors with a gap, brass pulls, plinth
  for (const s of [-1, 1]) { put(rounded(W / 2 - 0.036, 0.455, 0.020, 0.005), walnut, s * (W / 4 - 0.006), 0.315, D / 2 - 0.004, g); put(placed(new CylinderGeometry(0.0055, 0.0055, 0.15, 12), 0, 0, 0), brass, s * 0.045, 0.40, D / 2 + 0.022, g); for (const y of [0.34, 0.46]) put(placed(new CylinderGeometry(0.004, 0.004, 0.022, 8), 0, 0, 0, Math.PI / 2), brass, s * 0.045, y, D / 2 + 0.012, g, false); }
  put(rounded(W - 0.08, 0.07, D - 0.05, 0.004), black, 0, 0.035, 0, g); contact(parent, S.x, 0.008, S.z + 0.05, W * 1.35, 0.95);

  yield;
  // row 0: a small console (cartridges plug in here), a controller, vinyl-size box
  const con = new Group(); con.position.set(-0.05, S.boards[0], 0.0); g.add(con);
  put(rounded(0.36, 0.050, 0.22, 0.014, 4), std('#e8e5ee', 0.38), 0, 0.031, 0, con); put(rounded(0.362, 0.010, 0.222, 0.004), matte, 0, 0.031, 0, con); put(rounded(0.20, 0.010, 0.052, 0.004), matte, 0, 0.057, -0.03, con); put(boxShape(0.11, 0.0035, 0.002), led, -0.08, 0.042, 0.1105, con, false);
  for (const x of [0.10, 0.135]) put(turned([[0, 0], [0.011, 0], [0.011, 0.004], [0, 0.005]], 18), std('#8b5cf6', 0.45), x, 0.056, 0.065, con, false); contact(g, -0.05, S.boards[0] + 0.002, 0, 0.52, 0.34);
  const pad = new Group(); pad.position.set(0.34, S.boards[0] + 0.024, 0.045); pad.rotation.set(0.16, -0.45, 0); g.add(pad);
  put(cushion({ w: 0.150, d: 0.098, h: 0.028, p: 2.6, edge: 0.014, crown: 0.006, n: 48, warp: (v) => { const u = Math.abs(v.x) / 0.075; if (v.z > 0) v.z *= 0.45 + 1.15 * Math.max(0, u - 0.30); v.y -= 0.010 * Math.max(0, v.z / 0.05) * u; } }), std('#2a2b33', 0.5), 0, 0, 0, pad);
  for (const [x, z] of [[-0.040, -0.012], [0.022, 0.012]] as const) { put(turned([[0.004, 0], [0.004, 0.007], [0.0095, 0.009], [0.0095, 0.011], [0.0070, 0.0105], [0, 0.010]], 18), matte, x, 0.018, z, pad, false); } for (const [x, z, c] of [[0.045, -0.022, '#facc15'], [0.056, -0.011, '#ef4444'], [0.034, -0.011, '#38bdf8'], [0.045, 0.0, '#22c55e']] as const) put(new SphereGeometry(0.0046, 12, 8), std(c, 0.3), x, 0.0185, z, pad, false);
  contact(g, 0.34, S.boards[0] + 0.002, 0.045, 0.24, 0.18);
  plant(put, g, -0.53, S.boards[0], 0.0, 0.24, 'blade', '#d8b48a', 9).scale.set(1.2, 1.05, 1.2);
  yield;
  // row 1: books, a cube puzzle, a lens
  const y1 = S.boards[1]; books(put, g, -0.665, y1, -0.03, [{ t: 'CLEAN CODE', c: '#1f4e79', h: 0.235, w: 0.036 }, { t: 'ALGORITHMS', c: '#8c2f39', h: 0.25, w: 0.050 }, { t: 'SYSTEM DESIGN', c: '#1d6b57', h: 0.225, w: 0.034 }, { t: 'PYTHON', c: '#c98a1b', h: 0.24, w: 0.040 }, { t: 'JAVA', c: '#6b3fa0', h: 0.215, w: 0.038 }, { t: 'DATABASES', c: '#27303f', h: 0.245, w: 0.044 }, { t: 'NETWORKS', c: '#a4472c', h: 0.23, w: 0.034 }], true);
  const cube: BufferGeometry[][] = [[], [], []], cols = ['#e2483d', '#2f7de1', '#f3c22b']; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const u = (a - 1) * 0.0205, v = (b - 1) * 0.0205; cube[(a + b) % 3].push(placed(rounded(0.0175, 0.0175, 0.002, 0.003), u, v, 0.0310)); cube[(a * 2 + b) % 3].push(placed(rounded(0.002, 0.0175, 0.0175, 0.0009), 0.0310, u, v)); cube[(a + b * 2 + 1) % 3].push(placed(rounded(0.0175, 0.002, 0.0175, 0.0009), u, 0.0310, v)); }
  const cb = new Group(); cb.position.set(0.02, y1 + 0.031, 0.05); cb.rotation.y = -0.55; g.add(cb); put(rounded(0.062, 0.062, 0.062, 0.006), matte, 0, 0, 0, cb); cube.forEach((l, i) => put(joined(l), std(cols[i], 0.4), 0, 0, 0, cb, false)); contact(g, 0.02, y1 + 0.002, 0.05, 0.13, 0.13);
  const cam = new Group(); cam.position.set(0.25, y1, 0.02); cam.rotation.y = -0.28; g.add(cam); put(rounded(0.128, 0.078, 0.052, 0.010, 3), matte, 0, 0.041, 0, cam); put(rounded(0.128, 0.018, 0.050, 0.005), alu, 0, 0.083, 0, cam); put(rounded(0.042, 0.020, 0.036, 0.004), alu, -0.004, 0.100, 0, cam);
  put(placed(turned([[0.0, 0], [0.033, 0], [0.033, 0.024], [0.0355, 0.026], [0.0355, 0.040], [0.031, 0.042], [0.027, 0.034], [0, 0.030]], 30), 0, 0, 0, Math.PI / 2), matte, 0.006, 0.041, 0.024, cam); put(placed(new SphereGeometry(0.028, 20, 8, 0, Math.PI * 2, 0, 0.85), 0, 0, 0, Math.PI / 2, 0, 0, 1), std('#20305e', 0.05, 0.4), 0.006, 0.041, 0.034, cam, false); put(turned([[0, 0], [0.009, 0], [0.009, 0.008], [0, 0.008]], 18), alu, 0.045, 0.092, 0, cam, false); contact(g, 0.25, y1 + 0.002, 0.03, 0.22, 0.17);
  books(put, g, 0.42, y1, -0.02, [{ t: 'SQL', c: '#35506b', h: 0.21, w: 0.034 }, { t: 'REACT', c: '#1a7f8e', h: 0.225, w: 0.036 }, { t: 'LINUX', c: '#3b3b3b', h: 0.20, w: 0.032 }, { t: 'AI', c: '#7a2a68', h: 0.23, w: 0.044 }]);
  yield;
  // right of the cartridges: a globe lamp, more books, a plant that hangs over the edge
  const y2 = S.boards[2]; put(turned([[0, 0], [0.036, 0], [0.038, 0.006], [0.012, 0.014], [0.010, 0.050], [0, 0.050]], 24), brass, 0.52, y2, 0.02, g); put(new SphereGeometry(0.058, 28, 20), new MeshBasicMaterial({ color: new Color('#ffdca6').multiplyScalar(1.12) }), 0.52, y2 + 0.105, 0.02, g, false); contact(g, 0.52, y2 + 0.002, 0.02, 0.15, 0.15);
  books(put, g, 0.40, S.boards[3], -0.02, [{ t: 'DESIGN', c: '#c9574b', h: 0.24, w: 0.038 }, { t: 'STARTUPS', c: '#e0b04a', h: 0.225, w: 0.034 }, { t: 'FOCUS', c: '#335c81', h: 0.21, w: 0.030 }, { t: 'CLOUD', c: '#4b7f52', h: 0.235, w: 0.042 }], true);
  const y4 = S.boards[4]; put(rounded(0.075, 0.030, 0.075, 0.004), walnut, 0.52, y4 + 0.015, 0.02, g); const kn: BufferGeometry = new TorusGeometry(0.044, 0.0085, 12, 40); put(placed(kn, 0, 0, 0, 0, 0.3), brass, 0.52, y4 + 0.088, 0.02, g); put(placed(kn, 0, 0, 0, 0.9, 1.5), brass, 0.52, y4 + 0.088, 0.02, g); contact(g, 0.52, y4 + 0.002, 0.02, 0.17, 0.17);
  plant(put, g, 0.44, top + 0.004, 0.02, 0.62, 'vine', '#f0ece4', 4, false);
  for (const [w, h, x, c] of [[0.30, 0.13, -0.42, '#3b3f4a'], [0.24, 0.11, -0.10, '#6b4a34']] as const) { put(rounded(w, h, 0.24, 0.006), std(c, 0.9), x, top + h / 2 + 0.003, 0, g); put(rounded(0.07, 0.022, 0.004, 0.002), brass, x, top + h * 0.6, 0.121, g, false); }
  return { slot: new Vector3(S.x - 0.05, S.boards[0] + 0.155, S.z - 0.03) };
}

/** Vertical wooden slats on dark felt: the wall behind the desk, washed from below by the light strip. */
export function slatWall(k: Kit, parent: Object3D, x0: number, x1: number, y0: number, y1: number, z: number, glow = 0.86) {
  const { put, walnut, led } = k, slats: BufferGeometry[] = [], step = 0.058, w = x1 - x0;
  put(planeShape(w, y1 - y0), std('#0c0b10', 1), (x0 + x1) / 2, (y0 + y1) / 2, z + 0.002, parent, false);
  for (let x = x0 + step / 2; x < x1; x += step) { const g = new BoxGeometry(0.036, y1 - y0, 0.022), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 1.6 + x * 3.1, (x * 7.7) % 1 + uv.getX(i) * 0.06); slats.push(placed(g, x, (y0 + y1) / 2, z + 0.013)); }
  put(joined(slats), walnut, 0, 0, 0, parent); put(rounded(w + 0.02, 0.018, 0.034, 0.004), walnut, (x0 + x1) / 2, y1 + 0.008, z + 0.017, parent);
  put(boxShape(w * 0.80, 0.012, 0.012), led, (x0 + x1) / 2, glow, z + 0.036, parent, false);
}
/** Curtains: cloth in soft folds, hung from a rail. */
export function curtain(k: Kit, parent: Object3D, z0: number, z1: number, x: number, y0: number, y1: number, color: string) {
  const N = 90, M = 8, g = new PlaneGeometry(1, 1, N, M), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, f = Math.sin(u * Math.PI * 2 * 6.5 + Math.sin(v * 2.2) * 0.3); p.setXYZ(i, x + 0.030 * f * (0.75 + 0.45 * (1 - v)) + 0.008 * Math.sin(u * 47), y0 + (y1 - y0) * v, z0 + (z1 - z0) * u); }
  g.computeVertexNormals(); const m = new MeshStandardMaterial({ color, roughness: 0.95, side: DoubleSide }); k.put(g, m, 0, 0, 0, parent);
}

/** The glow a light strip leaves on the wall below it. `ry` turns it like the wall. */
let fall: Texture | null = null;
export function wash(parent: Object3D, color: string, k: number, x: number, z: number, len: number, ry: number, y = 3.1, h = 1.1) {
  fall ??= T.tex(64, 256, (g, w, hh) => { g.clearRect(0, 0, w, hh); const gr = g.createLinearGradient(0, 0, 0, hh); for (let i = 0; i <= 10; i++) { const q = i / 10; gr.addColorStop(q, `rgba(255,255,255,${((1 - q) ** 2.4).toFixed(3)})`); } g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
  const p = new Mesh(planeShape(len, Math.abs(h)), new MeshBasicMaterial({ map: fall, color: new Color(color).multiplyScalar(k), transparent: true, depthWrite: false, blending: AdditiveBlending }));
  p.position.set(x, y - h / 2, z); p.rotation.set(0, ry, h < 0 ? Math.PI : 0); p.renderOrder = 2; p.raycast = () => {}; parent.add(p); return p;
}

/** A soft armchair on wooden legs, facing +z. */
export function armchair(k: Kit, parent: Object3D, color: string) {
  const cloth = std(color, 0.92), { put, walnut } = k;
  put(cushion({ w: 0.62, d: 0.66, h: 0.19, p: 5, edge: 0.08, crown: 0.022, n: 30 }), cloth, 0, 0.42, 0.04, parent);
  put(rounded(0.80, 0.16, 0.74, 0.05, 4), cloth, 0, 0.27, 0, parent);
  put(upright(cushion({ w: 0.64, d: 0.60, h: 0.18, p: 4.5, edge: 0.08, crown: 0.03, n: 30 })), cloth, 0, 0.70, -0.27, parent).rotation.x -= 0.16;
  for (const s of [-1, 1]) put(rounded(0.15, 0.40, 0.76, 0.07, 5), cloth, s * 0.385, 0.40, 0, parent);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(new CylinderGeometry(0.020, 0.012, 0.19, 12), walnut, x * 0.34, 0.095, z * 0.30, parent);
  contact(parent, 0, 0.009, 0, 1.25, 1.2);
}
