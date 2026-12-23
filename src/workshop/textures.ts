import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { mulberry32 } from '../particles/shapes/core';
import { CPU, paint, sized } from '../game/paint';

/**
 * Realistic-looking textures drawn in code (no image downloads): wood grain, plaster, rug,
 * book spines, whiteboard sketches, a night skyline, a code editor and a contribution graph.
 */
type Draw = (g: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void;

function tex(w: number, h: number, draw: Draw, seed = 1, repeat?: [number, number], color = true): CanvasTexture {
  const c = document.createElement('canvas');
  if (repeat) { c.width = w; c.height = h; }   // patterns: the size of their grain is part of the look
  const g = repeat ? c.getContext('2d', CPU)! : sized(c, w, h);
  paint(c, () => draw(g, w, h, mulberry32(seed)));
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 16;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, amount: number, alpha = 0.05) {
  for (let i = 0; i < amount; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

function grain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number, base: [number, number, number], lines: number) {
  const v = 0.85 + r() * 0.3;
  g.fillStyle = `rgb(${base[0] * v},${base[1] * v},${base[2] * v})`;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < lines; i++) {
    const yy = y + r() * h, amp = 1 + r() * 4, f = 0.004 + r() * 0.01, ph = r() * 9;
    g.strokeStyle = `rgba(${r() > 0.5 ? '40,22,10' : '255,230,200'},${0.05 + r() * 0.12})`;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    for (let xx = x; xx <= x + w; xx += 6) g.lineTo(xx, yy + Math.sin(xx * f + ph) * amp + Math.sin(xx * f * 3.1) * amp * 0.3);
    g.stroke();
  }
  if (r() < 0.35) {                                        // a knot
    const kx = x + r() * w, ky = y + h / 2;
    for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(40,22,10,${0.18 - k * 0.025})`; g.beginPath(); g.ellipse(kx, ky, 6 + k * 5, 3 + k * 2, 0, 0, 7); g.stroke(); }
  }
}

export const woodFloor = (): Texture => tex(1024, 1024, (g, w, h, r) => {
  const rows = 8, ph = h / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 400;
    while (x < w) {
      const pw = 380 + r() * 260;
      grain(g, x, i * ph, pw, ph, r, [120, 78, 48], 26);
      g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(x, i * ph, 2, ph);
      x += pw;
    }
    g.fillStyle = 'rgba(20,10,4,.6)'; g.fillRect(0, i * ph, w, 2);
  }
  noise(g, w, h, r, 9000, 0.03);
}, 3, [3, 2.2]);

export const walnut = (): Texture => tex(512, 512, (g, w, h, r) => {
  for (let i = 0; i < 4; i++) grain(g, 0, (i * h) / 4, w, h / 4 + 1, r, [92, 58, 36], 30);
  noise(g, w, h, r, 3000, 0.03);
}, 5, [1, 1]);

export const plaster = (tint: string): Texture => tex(512, 512, (g, w, h, r) => {
  g.fillStyle = tint; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const gr = g.createRadialGradient(r() * w, r() * h, 0, r() * w, r() * h, 60 + r() * 120);
    gr.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},.035)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  noise(g, w, h, r, 14000, 0.025);
}, 7, [3, 1.2]);

export const rug = (): Texture => tex(1024, 700, (g, w, h, r) => {
  g.fillStyle = '#2c2440'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9a46a'; g.lineWidth = 10; g.strokeRect(40, 40, w - 80, h - 80);
  g.strokeStyle = '#7a5c9c'; g.lineWidth = 4; g.strokeRect(70, 70, w - 140, h - 140);
  g.strokeStyle = 'rgba(201,164,106,.5)'; g.lineWidth = 3;
  for (let i = 0; i < 7; i++) { const cx = 180 + i * 110; g.beginPath(); g.moveTo(cx, h / 2 - 90); g.lineTo(cx + 45, h / 2); g.lineTo(cx, h / 2 + 90); g.lineTo(cx - 45, h / 2); g.closePath(); g.stroke(); }
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.05})`; g.fillRect(0, y, w, 1); }
  noise(g, w, h, r, 20000, 0.04);
}, 9);

export const cork = (): Texture => tex(512, 512, (g, w, h, r) => {
  g.fillStyle = '#a57a4c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '70,40,18' : '220,180,130'},${0.2 + r() * 0.3})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
}, 11);

/** A book spine with a title running down it. */
export const spine = (title: string, color: string, seed: number): Texture => tex(64, 256, (g, w, h, r) => {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(0.3, 'rgba(255,255,255,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.4)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,220,150,.75)'; g.fillRect(0, 18, w, 3); g.fillRect(0, h - 22, w, 3);
  g.save(); g.translate(w / 2 + 6, h / 2); g.rotate(-Math.PI / 2);
  g.font = '600 20px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,240,215,.9)'; g.fillText(title.slice(0, 16), 0, 0);
  g.restore();
  noise(g, w, h, r, 300, 0.05);
}, seed);

/** Whiteboard: marker sketch of the build loop plus project names. */
export const whiteboard = (projects: string[]): Texture => tex(1024, 512, (g, w, h, r) => {
  g.fillStyle = '#f2f4f7'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(120,130,150,${0.03 + r() * 0.04})`; g.fillRect(r() * w, r() * h, 80 + r() * 200, 6 + r() * 20); }   // old smudges
  g.lineCap = 'round'; g.lineJoin = 'round';
  const marker = (c: string, wdt = 5) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = wdt; };
  g.font = '700 34px "Comic Sans MS", "Segoe Print", cursive';
  const steps = ['idea', 'build', 'test', 'ship'];
  steps.forEach((s, i) => {
    const x = 110 + i * 230, y = 110;
    marker(['#1d5fd1', '#1d9a5b', '#c2410c', '#7c3aed'][i]);
    g.beginPath(); g.ellipse(x, y, 82, 44, (r() - 0.5) * 0.1, 0, 7); g.stroke();
    g.textAlign = 'center'; g.fillText(s, x, y + 12);
    if (i < 3) { marker('#333', 4); g.beginPath(); g.moveTo(x + 92, y); g.lineTo(x + 138, y); g.lineTo(x + 126, y - 10); g.moveTo(x + 138, y); g.lineTo(x + 126, y + 10); g.stroke(); }
  });
  marker('#333', 4); g.beginPath(); g.moveTo(800, 160); g.quadraticCurveTo(470, 250, 120, 160); g.stroke();
  g.font = '600 26px "Comic Sans MS", "Segoe Print", cursive'; g.textAlign = 'left';
  marker('#1f2937');
  projects.slice(0, 4).forEach((p, i) => { g.fillText(`☐ ${p}`, 70 + (i % 2) * 470, 300 + Math.floor(i / 2) * 70); });
  marker('#c2410c', 3); g.beginPath(); g.moveTo(66, 410); g.lineTo(380, 418); g.stroke();
}, 13);

/** Night city through the window. */
export const skyline = (): Texture => tex(1024, 768, (g, w, h, r) => {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#060b1f'); sky.addColorStop(0.6, '#1b2a5c'); sky.addColorStop(1, '#5a3a5e');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.8})`; g.fillRect(r() * w, r() * h * 0.55, 1.2, 1.2); }
  const moon = g.createRadialGradient(780, 150, 0, 780, 150, 110); moon.addColorStop(0, 'rgba(255,250,235,1)'); moon.addColorStop(0.3, 'rgba(255,250,235,.9)'); moon.addColorStop(0.32, 'rgba(200,210,255,.25)'); moon.addColorStop(1, 'rgba(200,210,255,0)');
  g.fillStyle = moon; g.fillRect(600, 0, 400, 320);
  for (const layer of [0, 1]) {
    let x = -20;
    while (x < w) {
      const bw = 40 + r() * 90, bh = (layer ? 180 : 260) + r() * (layer ? 220 : 280);
      g.fillStyle = layer ? '#0b1022' : '#131a36'; g.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 10; wy < h - 8; wy += 14) for (let wx = x + 6; wx < x + bw - 6; wx += 11) {
        if (r() < (layer ? 0.32 : 0.18)) { g.fillStyle = r() < 0.8 ? `rgba(255,${190 + r() * 50},${110 + r() * 60},${0.6 + r() * 0.4})` : 'rgba(150,200,255,.8)'; g.fillRect(wx, wy, 6, 8); }
      }
      x += bw + (layer ? 4 : 10);
    }
  }
}, 17);

/** Code editor on the laptop screen. */
export const codeScreen = (): Texture => tex(768, 512, (g, w, h, r) => {
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#161b22'; g.fillRect(0, 0, w, 34); g.fillRect(0, 34, 150, h);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(20 + i * 20, 17, 6, 0, 7); g.fill(); });
  g.font = '15px Consolas, monospace';
  ['src', ' api', ' worker', ' ui', 'tests', 'README.md'].forEach((f, i) => { g.fillStyle = '#8b949e'; g.fillText(f, 14, 66 + i * 24); });
  const cols = ['#ff7b72', '#d2a8ff', '#79c0ff', '#a5d6ff', '#7ee787', '#c9d1d9', '#8b949e'];
  for (let i = 0; i < 19; i++) {
    g.fillStyle = '#484f58'; g.fillText(String(i + 1).padStart(2, ' '), 162, 62 + i * 23);
    let x = 196 + (i % 5 === 0 ? 0 : 22 * (1 + Math.floor(r() * 3)));
    const n = 2 + Math.floor(r() * 5);
    for (let k = 0; k < n && x < w - 30; k++) { const len = 20 + r() * 90; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, 50 + i * 23, len, 10); x += len + 9; }
  }
  g.fillStyle = '#58a6ff'; g.fillRect(196, 50 + 19 * 23, 9, 14);
}, 19);

/** Contribution graph for the wall monitor (real weekly commits when available). */
export const contribScreen = (user: string, weeks: number[]): Texture => tex(1024, 576, (g, w, h, r) => {
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h);
  g.font = '600 30px Inter, "Segoe UI", sans-serif'; g.fillStyle = '#e6edf3'; g.fillText(`github.com/${user}`, 48, 70);
  g.font = '20px Inter, "Segoe UI", sans-serif'; g.fillStyle = '#8b949e'; g.fillText('Contribution activity', 48, 108);
  const greens = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];
  const max = Math.max(1, ...weeks);
  for (let c = 0; c < 40; c++) for (let d = 0; d < 7; d++) {
    const wk = weeks.length ? weeks[Math.floor((c / 40) * weeks.length)] / max : r();
    const lvl = Math.min(4, Math.floor(Math.max(0, wk * 4.6 - r() * 1.6 + (c / 40) * 0.8)));
    g.fillStyle = greens[lvl]; g.beginPath(); g.roundRect(48 + c * 23.4, 150 + d * 23.4, 19, 19, 4); g.fill();
  }
  g.fillStyle = '#39d353'; g.font = '700 54px Inter, "Segoe UI", sans-serif';
  g.fillText(String(weeks.reduce((a, b) => a + b, 0) || '—'), 48, 400);
  g.font = '20px Inter, "Segoe UI", sans-serif'; g.fillStyle = '#8b949e'; g.fillText('commits in the last weeks', 48, 432);
  const bw = 520 / Math.max(1, weeks.length);
  weeks.forEach((v, i) => { const bh = (v / max) * 110; g.fillStyle = '#26a641'; g.fillRect(450 + i * bw, 470 - bh, bw - 6, bh); });
}, 23);

/** Small poster for the wall. */
export const poster = (): Texture => tex(400, 560, (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#312e81');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#7cc4ff'; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w / 2, h * 0.42, 30 + i * 16, 0, Math.PI * 2); g.globalAlpha = 1 - i * 0.1; g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = '#e2e8f0'; g.font = '800 46px Inter, "Segoe UI", sans-serif'; g.textAlign = 'center';
  g.fillText('BUILD.', w / 2, h * 0.8); g.font = '600 22px Inter, "Segoe UI", sans-serif'; g.fillStyle = '#94a3b8'; g.fillText('break · learn · ship', w / 2, h * 0.88);
}, 29);

/** Corkboard with pinned notes (one per "beyond code" item). */
export const corkboard = (items: { role: string; org: string }[]): Texture => tex(1024, 640, (g, w, h, r) => {
  g.fillStyle = '#a57a4c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '70,40,18' : '220,180,130'},${0.2 + r() * 0.3})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
  const notes = ['#fde68a', '#fecaca', '#bfdbfe', '#bbf7d0', '#e9d5ff', '#fed7aa'];
  items.slice(0, 6).forEach((it, i) => {
    const x = 70 + (i % 3) * 310, y = 60 + Math.floor(i / 3) * 290, a = (r() - 0.5) * 0.12;
    g.save(); g.translate(x + 120, y + 105); g.rotate(a);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-114, -96, 240, 210);
    g.fillStyle = notes[i % notes.length]; g.fillRect(-120, -105, 240, 210);
    g.fillStyle = '#1f2937'; g.font = '700 26px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center';
    g.fillText(it.role.slice(0, 18), 0, -20);
    g.font = '22px "Segoe Print", "Comic Sans MS", cursive'; g.fillStyle = '#374151';
    const words = it.org.split(' '); let line = '', ly = 26;
    for (const wd of words) { if ((line + wd).length > 18) { g.fillText(line.trim(), 0, ly); ly += 28; line = ''; } line += wd + ' '; }
    g.fillText(line.trim(), 0, ly);
    g.fillStyle = '#dc2626'; g.beginPath(); g.arc(0, -88, 10, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(-3, -91, 3, 0, 7); g.fill();
    g.restore();
  });
}, 31);

/** Label for a project box. */
export const boxLabel = (title: string, color: string): Texture => tex(256, 128, (g, w, h) => {
  g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.fillRect(0, 0, w, 16);
  g.fillStyle = '#1f2937'; g.font = '700 30px Inter, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText(title.slice(0, 14), w / 2, 78);
}, 37);
