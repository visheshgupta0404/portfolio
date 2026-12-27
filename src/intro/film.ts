import { GOLD } from '../data/gold';
import {
  AdditiveBlending, ACESFilmicToneMapping, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Fog, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, RepeatWrapping, Scene, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace,
  Vector3, WebGLRenderer, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lightFrom } from '../apt/light';
import { programsFor } from '../apt/programs';
import type { FilmSetup } from './types';

/**
 * The opening film. A laptop on a wooden desk, under the lamp of the front door, types his page. The camera goes through
 * the screen into the line with his name and pulls back until the code is his picture. The title is drawn exactly where the
 * page has it, so it does not move when the film gives way to the front door.
 * Runs in a worker (worker.ts): the page is busy building the rooms meanwhile.
 */
type G = OffscreenCanvasRenderingContext2D;
const TYPED = 78;   // letters a second
export const T_TYPING = 1.35, T_PICTURE = 6.2, T_STILL = 8.4;   // the code becomes the picture; the picture stands still

const MONO = 'ui-monospace, Consolas, Menlo, monospace', ACC = '#b79bff', DEEP = '#120a07', PAGE_BG = '#17100d';
const HUE = { k: ACC, s: '#ffd34d', f: '#c9d3e6', p: '#8d96a8', t: '#d5dae4' };
const cl = (v: number) => Math.max(0, Math.min(1, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a)), ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10), soft = (t: number, a: number, b: number) => ease(seg(t, a, b));
const rnd = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const canvas = (w: number, h: number, draw?: (q: G) => void) => { const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); if (draw) draw(c.getContext('2d')!); return c; };
const glow = (q: G, x: number, y: number, r: number, rgb: string, a: number) => { const k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${rgb},${a})`); k.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = k; q.fillRect(x - r, y - r, r * 2, r * 2); };

/** Colours for one line of code. */
const TOKEN = /("[^"]*"?)|\b(const|import|from|export|return|default|function)\b|([A-Za-z_]\w*)(?=\()|([^\w\s"]+)|(\s+|\w+)/g;
const lex = (s: string): [string, string][] => [...s.matchAll(TOKEN)].map((m) => [m[0], m[1] ? HUE.s : m[2] ? HUE.k : m[3] ? HUE.f : m[4] ? HUE.p : HUE.t]);

// The page on the laptop is laid out on 1280 × 720.
const PW = 1280, PH = 720, PX = 190, PY = 214, PS = 30, PLH = 50, NL = 2, FOV = 32, SW = 3.1, SH = SW * PH / PW, OPEN = -0.24, CELL = 5, ROW = 9;

export class Film {
  private gl: WebGLRenderer | null; private g: G; private dead = false; private shaded = false;
  private vw = 1; private vh = 1; private unit = 1; private px = 1;   // the window in film units, and how large a unit is (CSS px, canvas px)
  private line: string; private page: string[]; private chars: number; private focus: [number, number];
  private stage: { s: Scene; c: PerspectiveCamera; at(t: number): void } | null = null;
  private art: OffscreenCanvas | null = null; private near: OffscreenCanvas | null = null; private nearAt = { x: 0, y: 0, w: 1, h: 1 }; private full: OffscreenCanvas | null = null; private dim: OffscreenCanvas | null = null;
  private veil: OffscreenCanvas; private shade: OffscreenCanvas; private work: Generator<void> | null; private adv = 16.5;
  private gc = 0; private gr = 0; private fc = 0; private fr = 0; private cover = 1; private charW = 40; private z0 = 1; private z1 = 2; private lamp = { x: 3, y: 2.46 };

  constructor(private glCanvas: OffscreenCanvas, private cv: OffscreenCanvas, private o: FilmSetup) {
    this.g = cv.getContext('2d')!;
    this.line = `const name = "${o.name}";`;
    this.page = ['import { Portfolio } from "./portfolio";', '', this.line, `const role = "${o.role}";`, '', 'export default function Home() {', '  return <Portfolio of={name} role={role} />;', '}'];
    this.chars = this.page.reduce((n, s) => n + s.length, 0);
    this.focus = [0, this.line.length];
    this.gl = null;
    this.measure();
    this.veil = canvas(this.cv.width, this.cv.height);
    this.shade = canvas(640, 360, (q) => { const z = q.createRadialGradient(320, 170, 150, 320, 180, 400); z.addColorStop(0, 'rgba(0,0,0,0)'); z.addColorStop(1, 'rgba(0,0,0,.22)'); q.fillStyle = z; q.fillRect(0, 0, 640, 360); });
    this.work = this.paint();
    if (!o.short) this.stage = this.build();
  }

  /** Everything that depends on the shape of the window. */
  private measure() {
    const { w, h, density } = this.o, tall = w / h < 1.05;
    this.unit = tall ? w / 480 : h / 720; this.vw = w / this.unit; this.vh = h / this.unit;
    this.cv.width = Math.round(w * density); this.cv.height = Math.round(h * density); this.px = this.cv.width / this.vw;
    this.g.font = `500 ${PS}px ${MONO}`; this.adv = this.g.measureText('mmmmmmmmmm').width / 10;
    this.cover = Math.max(this.vw / PW, this.vh / PH);
    if (this.vw < 900) this.focus = [this.line.indexOf('"'), this.line.lastIndexOf('"') + 1];   // a phone: his name is what must fit
    this.charW = Math.min(40, (this.vw * 0.9) / (this.focus[1] - this.focus[0]));
    this.z1 = Math.max(1.15, this.charW / (this.adv * this.cover)); this.charW = this.z1 * this.adv * this.cover;
    this.z0 = Math.min(1 / 2.1, this.vw / (PW * this.cover) / 1.18);
    this.gc = Math.ceil(this.vw / CELL); this.gr = Math.ceil(this.vh / ROW); this.fr = Math.round(this.gr * 0.79); this.fc = this.vw > 900 ? 20 : 4;
    if (tall) this.lamp = { x: 1.15, y: 4.1 };
  }
  private get zw() { return this.charW / CELL; }   // how close the code picture starts: its letters continue the ones on the laptop

  // ---------- the picture he ends as ----------
  private title(q: G) {
    for (const w of this.o.words) {
      const u = this.unit; q.save(); q.font = w.font.replace(/([\d.]+)px/, (_, n: string) => `${Number(n) / u}px`); q.fillStyle = w.color; q.textBaseline = 'alphabetic'; q.textAlign = 'left';
      if (w.shadow) { q.shadowColor = w.shadow.color; q.shadowOffsetX = w.shadow.x * this.o.density; q.shadowOffsetY = w.shadow.y * this.o.density; q.shadowBlur = w.shadow.blur * this.o.density; }
      const x = w.x / u, y = Math.round(w.y * this.o.density) / this.o.density / u;
      if ('letterSpacing' in q) { q.letterSpacing = `${w.gap / u}px`; q.fillText(w.text, x, y); } else { let at = x; for (const c of w.text) { (q as G).fillText(c, at, y); at += (q as G).measureText(c).width + w.gap / u; } }
      q.restore();
    }
    const b = this.o.bar;
    if (b) { const u = this.unit, z = q.createLinearGradient(b.x / u, 0, (b.x + b.w) / u, 0); z.addColorStop(0, '#8b5cf6'); z.addColorStop(1, GOLD); q.fillStyle = z; q.beginPath(); q.roundRect(b.x / u, b.y / u, b.w / u, b.h / u, b.h / u / 2); q.fill(); }
  }
  private wall(q: G) {
    const { vw, vh } = this, z = q.createLinearGradient(0, 0, vw, 0); ['#181010', '#1a110d', '#1f130d', '#1b110c'].forEach((c, i) => z.addColorStop(i / 3, c)); q.fillStyle = z; q.fillRect(0, 0, vw, vh);
    glow(q, vw * 0.7, vh * 0.21, 560, '255,207,138', 0.36); glow(q, vw * 0.75, vh * 0.67, 460, '138,82,48', 0.3);
  }
  private him(q: G) {
    const { vw, vh, unit, o } = this, r = o.photo.height / o.photo.width, tall = vw < 900;
    const w = tall ? Math.min(vw * 1.04, (vh - o.textBottom / unit - 24) / r) : Math.min(620, vh * 0.99 / r, (vw - o.textRight / unit) * 0.84), h = w * r;
    q.drawImage(o.photo, tall ? (vw - w) / 2 : vw - w - 8, vh - h + 14, w, h);
  }

  /** The big still pictures, made in small pieces between the frames of the first seconds. */
  private *paint(): Generator<void> {
    const { vw, vh, gc, gr, fc, fr, line } = this, k = this.px, W = this.cv.width, H = this.cv.height;
    const full = canvas(W, H, (q) => { q.setTransform(k, 0, 0, k, 0, 0); q.imageSmoothingQuality = 'high'; this.wall(q); this.him(q); this.title(q); });
    this.full = full; yield;
    const small = canvas(gc * 2, gr * 2, (q) => { q.imageSmoothingQuality = 'high'; q.drawImage(full, 0, 0, vw * k, vh * k, 0, 0, vw / CELL * 2, vh / ROW * 2); }), tiny = new OffscreenCanvas(gc, gr), tq = tiny.getContext('2d', { willReadFrequently: true })!;
    tq.imageSmoothingQuality = 'high'; tq.drawImage(small, 0, 0, gc, gr); const d = tq.getImageData(0, 0, gc, gr).data; yield;
    this.dim = canvas(W / 2, H / 2, (q) => { q.drawImage(full, 0, 0, W / 2, H / 2); q.fillStyle = 'rgba(16,9,6,.55)'; q.fillRect(0, 0, W, H); }); yield;
    const src = `import { Portfolio } from "./vishesh"; const role = "${this.o.role}"; const projects = [${this.o.titles.map((t) => `"${t}"`).join(', ')}]; projects.map((p) => build(p)); export const me = { name, role, projects }; render(<Portfolio of={me} />); `;
    // `art`: all of it, for the wide view. `near`: what the camera flies over at first, larger.
    const big = Math.min(3, Math.sqrt(9e6 / (vw * vh))), art = canvas(vw * big, vh * big), a = art.getContext('2d')!; a.scale(big, big); a.imageSmoothingQuality = 'high'; a.drawImage(this.dim, 0, 0, vw, vh); a.font = `700 9.1px ${MONO}`;
    const box = [this.zw, 3].map((z) => { const [cx, cy] = this.eye(z); return [cx - vw / 2 / z, cy - vh / 2 / z, cx + vw / 2 / z, cy + vh / 2 / z]; }), x0 = Math.min(box[0][0], box[1][0]) - 6, y0 = Math.min(box[0][1], box[1][1]) - 10, x1 = Math.max(box[0][2], box[1][2]) + 6, y1 = Math.max(box[0][3], box[1][3]) + 10;
    const nk = Math.min(8, this.zw * k, Math.sqrt(7e6 / ((x1 - x0) * (y1 - y0)))), near = canvas((x1 - x0) * nk, (y1 - y0) * nk), n = near.getContext('2d')!; n.scale(nk, nk); n.translate(-x0, -y0); n.font = a.font;
    const poke = canvas(1, 1).getContext('2d')!;   // looking at a picture makes the browser finish it: a little now, instead of all of it later
    this.nearAt = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    for (let r = 0; r < gr; r++) {
      for (let c = 0; c < gc; c++) {
        const i = (r * gc + c) * 4, mine = r === fr && c >= fc && c < fc + line.length, lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, up = (v: number, b: number) => Math.min(255, Math.round(mix(v, lum, 0.42) * 1.3 + b));
        const ch = mine ? line[c - fc] : src[(r * 97 + c) % src.length]; if (ch === ' ') continue;
        const x = c * CELL, y = r * ROW + 7.2; a.fillStyle = `rgb(${up(d[i], 30)},${up(d[i + 1], 31)},${up(d[i + 2], 37)})`; a.fillText(ch, x, y);
        if (!mine && x > x0 - CELL && x < x1 && y > y0 - ROW && y < y1 + ROW) { n.fillStyle = a.fillStyle; n.fillText(ch, x, y); }
      }
      if (r % 3 === 2) { poke.drawImage(near, 0, 0, 1, 1); poke.drawImage(art, 0, 0, 1, 1); yield; }
    }
    this.art = art; this.near = near;
  }
  /** The graphics driver prepares the programs side by side, while the still pictures are made. `hurry`: nobody is waiting for the film any more. */
  async ready(hurry: () => boolean) {
    const gl = this.gl, st = this.stage; if (!gl || !st) return; let made = false;
    programsFor(gl, st.s, st.c, st.s, null).finally(() => { made = true; });
    while (!made && !hurry() && !this.dead) { this.prepare(6); await new Promise((done) => setTimeout(done, 4)); }
    if (made && !hurry() && this.gl) for (const t of [0, 2.9]) { st.at(t); gl.render(st.s, st.c); }   // shapes and pictures are on the graphics card before the first frame
  }
  /** How long the keys are heard: until the last letter, or until the camera is inside the screen. */
  get typingMs() { return 1000 * Math.min(this.chars / TYPED, 4.3 - T_TYPING); }
  /** Only the picture it ends with, for whoever does not want to wait. */
  last() { if (!this.full) this.work?.next(); }
  /** Prepares pictures for up to `ms`; true when all are there. */
  prepare(ms: number): boolean {
    const until = performance.now() + ms;
    while (this.work) { if (this.work.next().done) this.work = null; if (performance.now() > until) break; }
    return !this.work;
  }

  // ---------- flat pictures: the page of code, and the code that is him ----------
  private code(q: G, only = 0) {
    q.fillStyle = PAGE_BG; q.fillRect(-PW, -PH, PW * 3, PH * 3); q.textBaseline = 'alphabetic';
    this.page.forEach((s, i) => {
      let x = PX; const y = PY + i * PLH; q.save(); q.globalAlpha *= i === NL ? 1 : 1 - only; q.textAlign = 'right'; q.font = `400 22px ${MONO}`; q.fillStyle = '#6b5344'; q.fillText(String(i + 1), PX - 38, y); q.textAlign = 'left'; q.font = `500 ${PS}px ${MONO}`;
      for (const [w, c] of lex(s)) { q.fillStyle = c; q.fillText(w, x, y); x += this.adv * w.length; }
      q.restore();
    });
  }
  /** Where the code picture is looked at from, at zoom z: from the line with his name out to the whole picture. */
  private eye(z: number): [number, number] {
    const s = (1 / z - 1 / this.zw) / (1 - 1 / this.zw), fx = (this.fc + (this.focus[0] + this.focus[1]) / 2) * CELL, fy = (this.fr + 0.5) * ROW;
    return [mix(fx, this.vw / 2, s), mix(fy, this.vh / 2, s)];
  }
  private weave(z: number, R: number, behind: number) {
    const { g, vw, vh, fc, fr, line, veil } = this, [cx, cy] = this.eye(z); if (!this.near || !this.art || !this.dim) return;
    g.fillStyle = DEEP; g.fillRect(0, 0, vw, vh); g.save(); g.translate(vw / 2, vh / 2); g.scale(z, z); g.translate(-cx, -cy);
    const own = () => { g.font = `700 9.1px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let q = 0; for (const [w, c] of lex(line)) { g.fillStyle = c; for (const ch of w) { g.fillText(ch, (fc + q) * CELL, fr * ROW + 7.2); q++; } } };
    if (z > 3) {
      if (behind > 0) { g.globalAlpha = behind; g.drawImage(this.dim, 0, 0, vw, vh); g.globalAlpha = 1; }
      const N = this.nearAt;
      if (R > 900) g.drawImage(this.near, N.x, N.y, N.w, N.h);
      else if (R > 0) {   // the other lines appear outwards from his name
        const q = veil.getContext('2d')!, k = veil.width / vw, ox = (fc + line.length / 2) * CELL, oy = fr * ROW; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, veil.width, veil.height);
        q.setTransform(k * z, 0, 0, k * z, k * (vw / 2 - cx * z), k * (vh / 2 - cy * z)); q.drawImage(this.near, N.x, N.y, N.w, N.h); q.globalCompositeOperation = 'destination-in';
        const m = q.createRadialGradient(ox, oy, Math.max(0, R - 110), ox, oy, R); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = m; q.fillRect(cx - vw / z, cy - vh / z, vw * 2 / z, vh * 2 / z);
        g.save(); g.translate(cx, cy); g.scale(1 / z, 1 / z); g.drawImage(veil, -vw / 2, -vh / 2, vw, vh); g.restore();
      }
      own();
    } else { g.drawImage(this.art, 0, 0, vw, vh); const a = cl((z - 1.4) / 1.6); if (a > 0) { g.globalAlpha = a; own(); g.globalAlpha = 1; } }
    g.restore();
  }
  /** The real picture comes in with a soft moving edge. */
  private reveal(m: number) {
    const { g, veil, vw, vh, full } = this; if (m <= 0 || !full) return;
    if (m >= 1) { g.drawImage(full, 0, 0, vw, vh); return; }
    const q = veil.getContext('2d')!; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.drawImage(full, 0, 0); q.globalCompositeOperation = 'destination-in'; q.setTransform(this.px, 0, 0, this.px, 0, 0);
    const x = -420 + m * (vw + 840), z = q.createLinearGradient(x - 210, 0, x + 210, 110); z.addColorStop(0, '#000'); z.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = z; q.fillRect(0, 0, vw, vh); g.drawImage(veil, 0, 0, vw, vh);
  }

  /** Draws second t. */
  draw(t: number) {
    if (this.dead) return;
    const { g, vw, vh } = this, z = this.z0 * Math.pow(this.z1 / this.z0, soft(t, 3.1, 4.7));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (t >= T_STILL && this.full) { g.drawImage(this.full, 0, 0); this.close(); return; }
    const desk = t < 4.5 && z < 1 && this.stage && this.gl;   // the laptop on the desk: only the dark corners lie over it, and they stay as they are
    if (desk && this.shaded) { this.stage!.at(t); this.gl!.render(this.stage!.s, this.stage!.c); return; }
    g.clearRect(0, 0, this.cv.width, this.cv.height); g.setTransform(this.px, 0, 0, this.px, 0, 0);
    if (t < 4.75) {
      if (z < 1 && this.stage && this.gl) { this.stage.at(t); this.gl.render(this.stage.s, this.stage.c); g.drawImage(this.shade, 0, 0, vw, vh); this.shaded = !!desk; }
      else {
        const k = (1 / z - 1 / this.z1) / (1 - 1 / this.z1), lx = PX + this.adv * (this.focus[0] + this.focus[1]) / 2, ly = PY + NL * PLH - 2.7 * this.zw / (this.cover * this.z1);
        g.save(); g.translate(vw / 2, vh / 2); g.scale(z * this.cover, z * this.cover); g.translate(-mix(lx, PW / 2, k), -mix(ly, PH / 2, k)); this.code(g, soft(t, 4.0, 4.65)); g.restore();
      }
    }
    if (t > 4.5) { g.save(); const a = seg(t, 4.5, 4.75); if (a < 1) { g.globalAlpha = a; } this.weave(this.zw * Math.pow(1 / this.zw, soft(t, 4.95, 7.4)), soft(t, 4.8, 6.3) * 1500, soft(t, 4.9, 5.9)); g.globalAlpha = 1; this.reveal(soft(t, 7.3, 8.4)); g.restore(); }
  }

  /** The 3D part is over: give its memory back before the page needs it. */
  close(all = false) {
    if (this.gl) { this.gl.dispose(); this.gl.forceContextLoss(); this.gl = null; this.stage = null; }
    this.art = this.near = this.dim = null; if (all) { this.full = null; this.dead = true; }
  }

  // ---------- the desk, the lamp and the laptop ----------
  private build() {
    const V = (x: number, y: number, z: number) => new Vector3(x, y, z), tx = (c: OffscreenCanvas) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t; }, std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ roughness: 0.8, ...o });
    const gl = this.gl = new WebGLRenderer({ canvas: this.glCanvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = ACESFilmicToneMapping; gl.debug.checkShaderErrors = import.meta.env.DEV;
    gl.setSize(this.cv.width, this.cv.height, false);
    const far = (1 / 2.1) / this.z0, s = new Scene(), c = new PerspectiveCamera(FOV, this.vw / this.vh, 0.05, 100); s.background = new Color(DEEP); s.fog = new Fog(DEEP, 11 * far, 26 * far);
    if (this.o.light) s.environment = lightFrom(this.o.light, gl);   // what the metal reflects: a window, a wall, a warm ceiling (scripts/light/scenes.ts)
    s.environmentIntensity = 1.15;
    const key = new DirectionalLight('#ffe6c8', 1.35); key.position.set(-3.5, 6.5, 3.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, far: 16 }); s.add(key);
    const rim = new DirectionalLight('#ffc890', 0.9); rim.position.set(4, 3, -5); s.add(rim); const spill = new PointLight('#dfe2ea', 0, 5, 1.5); s.add(spill);

    // the wall and its lamp, the same as at the front door
    const Z = -4.6, plane = (w: number, h: number, m: Material, x: number, y: number, z: number) => { const o = new Mesh(new PlaneGeometry(w, h), m); o.position.set(x, y, z); s.add(o); return o; }, { x: LX, y: LY } = this.lamp;
    plane(60, 24, std({ color: '#3d2c22', roughness: 0.96 }), 0, 12, Z);
    const halo = tx(canvas(256, 256, (q) => glow(q, 128, 128, 128, '255,255,255', 1))), light = (w: number, h: number, col: string, z: number) => { const m = new MeshBasicMaterial({ map: halo, color: col, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false }); plane(w, h, m, LX, LY, z); return m; };
    const wide = light(5.2, 4.2, '#9a7045', Z + 0.03), bulb = new MeshBasicMaterial({ color: '#fff3da', toneMapped: false, fog: false }), hot = light(1.9, 1.5, '#ffdca0', Z + 0.14), on = bulb.color.clone(); plane(0.56, 0.3, bulb, LX, LY, Z + 0.12);
    const lamp = new PointLight('#ffd3a0', 0, 14, 1.3); lamp.position.set(LX, LY + 0.24, Z + 1.5); s.add(lamp);

    // desk
    const boards = tx(canvas(1024, 1024, (q) => { for (let i = 0; i < 6; i++) { const y = i * 171, v = 0.82 + rnd(i + 3) * 0.3; q.fillStyle = `rgb(${112 * v | 0},${80 * v | 0},${57 * v | 0})`; q.fillRect(0, y, 1024, 171); for (let k = 0; k < 90; k++) { q.strokeStyle = `rgba(${rnd(k * 7 + i) > 0.5 ? '40,20,8' : '190,130,86'},${0.05 + rnd(k + i * 91) * 0.1})`; q.lineWidth = 1 + rnd(k * 3 + i) * 2; const a = y + rnd(k * 5 + i * 17) * 171; q.beginPath(); q.moveTo(0, a); q.bezierCurveTo(300, a + rnd(k) * 16 - 8, 700, a + rnd(k + 9) * 16 - 8, 1024, a); q.stroke(); } q.fillStyle = 'rgba(16,7,2,.75)'; q.fillRect(0, y, 1024, 3); } }));
    boards.wrapS = boards.wrapT = RepeatWrapping; boards.repeat.set(11, 11);
    const desk = new Mesh(new PlaneGeometry(70, 70), std({ color: '#a99a8e', roughness: 0.78, map: boards })); desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; s.add(desk);
    const under = new Mesh(new PlaneGeometry(5.4, 4.2), new MeshBasicMaterial({ transparent: true, depthWrite: false, map: tx(canvas(256, 200, (q) => { q.shadowColor = 'rgba(0,0,0,.95)'; q.shadowBlur = 44; q.shadowOffsetX = 600; q.fillRect(46 - 600, 46, 164, 108); })) })); under.rotation.x = -Math.PI / 2; under.position.y = 0.004; s.add(under);

    // laptop
    const L = new Group(); s.add(L); const alu = std({ color: '#8d8782', metalness: 0.9, roughness: 0.36 }), blk = std({ color: '#08090b', roughness: 0.5, metalness: 0.1 });
    const block = (p: Group, w: number, h: number, d: number, r: number, x: number, y: number, z: number) => { const o = new Mesh(new RoundedBoxGeometry(w, h, d, 5, r), alu); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); };
    const sheet = (w: number, h: number, r: number, m: Material, p: Group, x: number, y: number, z: number, flat = true) => { const a = w / 2, b = h / 2, sh = new Shape(); sh.moveTo(-a + r, -b); sh.lineTo(a - r, -b); sh.quadraticCurveTo(a, -b, a, -b + r); sh.lineTo(a, b - r); sh.quadraticCurveTo(a, b, a - r, b); sh.lineTo(-a + r, b); sh.quadraticCurveTo(-a, b, -a, b - r); sh.lineTo(-a, -b + r); sh.quadraticCurveTo(-a, -b, -a + r, -b); const o = new Mesh(new ShapeGeometry(sh, 8), m); if (flat) o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; p.add(o); };
    block(L, 3.28, 0.105, 2.3, 0.05, 0, 0.0575, 0.05); sheet(2.86, 1.02, 0.05, std({ color: '#1a1c21', roughness: 0.7, metalness: 0.3 }), L, 0, 0.1112, -0.32); sheet(1.12, 0.68, 0.05, std({ color: '#7d818a', metalness: 0.85, roughness: 0.44 }), L, 0, 0.1112, 0.72);
    const rows: [string, number][] = [['`1234567890-=⌫', 0], ['⇥QWERTYUIOP[]\\', 0], ["⇪ASDFGHJKL;'↵", 1], ['⇧ZXCVBNM,./⇧', 2], [' ', 3]], keys: { x: number; z: number; w: number; ch: string }[] = [], KX = 2.78;
    rows.forEach(([r], j) => { const ks = [...r], wide1 = j === 4 ? [0.2, 0.2, 0.2, 0.24, 1.06, 0.24, 0.2, 0.2, 0.24] : ks.map((_, i) => (j === 2 && (i === 0 || i === ks.length - 1) ? 1.6 : j === 3 && (i === 0 || i === ks.length - 1) ? 2 : 1)), all = wide1.reduce((a, b) => a + b, 0); let x = -KX / 2; wide1.forEach((w, i) => { const ww = w / all * KX; keys.push({ x: x + ww / 2, z: -0.72 + j * 0.198, w: ww - 0.022, ch: j === 4 ? '' : ks[i] }); x += ww; }); });
    const caps = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.06), blk, keys.length), m4 = new Matrix4(), q0 = new Quaternion(); keys.forEach((k, i) => caps.setMatrixAt(i, m4.compose(V(k.x, 0.122, k.z), q0, V(k.w, 0.024, 0.172)))); L.add(caps);
    const marks = new Mesh(new PlaneGeometry(2.86, 1.02), new MeshBasicMaterial({ transparent: true, depthWrite: false, color: new Color('#ffd9a8').multiplyScalar(0.9), map: tx(canvas(2288, 816, (q) => { q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '500 44px Inter, "Segoe UI", sans-serif'; keys.forEach((k) => q.fillText(k.ch, (k.x + 1.43) * 800, (k.z + 0.83) * 800)); })) })); marks.rotation.x = -Math.PI / 2; marks.position.set(0, 0.1352, -0.32); L.add(marks);
    const lid = new Group(); lid.position.set(0, 0.115, -1.06); L.add(lid); block(lid, 3.28, 1.93, 0.05, 0.024, 0, 0.985, -0.026); sheet(3.23, 1.88, 0.045, blk, lid, 0, 0.985, 0.0012, false);
    const hinge = new Mesh(new CylinderGeometry(0.035, 0.035, 2.7, 20), blk); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, 0.11, -1.07); L.add(hinge);
    // The whole page is one picture; the shader shows it up to the letter being typed.
    const screen = new ShaderMaterial({ uniforms: { A: { value: tx(canvas(PW * 2, PH * 2, (q) => { q.scale(2, 2); this.code(q); })) }, lit: { value: 0 }, line: { value: -1 }, upTo: { value: 0 }, caret: { value: new Color(ACC) } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D A; uniform float lit, line, upTo; uniform vec3 caret; varying vec2 u;
        void main() { vec2 q = vec2(u.x * 1280.0, (1.0 - u.y) * 720.0); float at = floor((q.y - ${(PY - 34).toFixed(1)}) / ${PLH.toFixed(1)}); vec3 c = texture2D(A, u).rgb;
          if (at > line || (at == line && q.x > upTo)) c = texture2D(A, vec2(0.01)).rgb;
          float y = q.y - ${(PY - 25).toFixed(1)} - line * ${PLH.toFixed(1)}; if (at == line && q.x > upTo + 1.0 && q.x < upTo + 4.0 && y > 0.0 && y < 32.0) c = caret;
          gl_FragColor = vec4(c * lit, 1.0);
          #include <colorspace_fragment>
        }` });
    const scr = new Mesh(new PlaneGeometry(SW, SH), screen); scr.position.set(0, 0.995, 0.004); lid.add(scr);
    lid.rotation.x = OPEN; s.updateMatrixWorld(true); const C = scr.getWorldPosition(V(0, 0, 0)), N = V(0, 0, 1).applyQuaternion(scr.getWorldQuaternion(new Quaternion())), fill = SH / 2 * (this.vh / (PH * this.cover)) / Math.tan(FOV * Math.PI / 360); spill.position.copy(C).addScaledVector(N, 0.7);
    const type = (n: number) => {
      const u = screen.uniforms; n = Math.floor(n); if (n <= 0) { u.line.value = -1; return; } if (n > this.chars) { u.line.value = 99; return; }
      let i = 0; while (i < this.page.length - 1 && n > this.page[i].length) n -= this.page[i++].length; u.line.value = i; u.upTo.value = PX + n * this.adv;
    };
    const from = V(3.6 * Math.min(1, far > 1.5 ? 0.7 : 1), 1.5, 6.2).multiplyScalar(far), low = V(0, 0.55, 0), p = V(0, 0, 0), l = V(0, 0, 0), front = V(0, 0, 0);
    const at = (t: number) => {
      gl.shadowMap.needsUpdate = t < 1.8;   // until the lid is open; after that no shadow moves
      const w = soft(t, 0.1, 0.9); bulb.color.copy(on).multiplyScalar(0.06 + 0.94 * w); wide.opacity = 0.5 * w; hot.opacity = 0.7 * w; lamp.intensity = 7 * w; s.environmentIntensity = mix(0.5, 1.15, w); key.intensity = mix(0.4, 1.35, w);
      lid.rotation.x = mix(1.5, OPEN, soft(t, 0.1, 1.7)); type((t - T_TYPING) * TYPED); screen.uniforms.lit.value = soft(t, 0.7, 1.4); spill.intensity = 1.1 * screen.uniforms.lit.value;
      const k = soft(t, 0, 3), z = Math.min(1, this.z0 * Math.pow(this.z1 / this.z0, soft(t, 3.1, 4.7))); front.copy(C).addScaledVector(N, fill / z); c.position.copy(p.copy(from).lerp(front, k)); c.lookAt(l.copy(low).lerp(C, k));
    };
    at(0); return { s, c, at };
  }
}
