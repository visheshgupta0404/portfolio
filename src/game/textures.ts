import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { mulberry32 } from '../particles/shapes/core';
import { paint, sized } from './paint';

/** Gaming-room textures drawn in code: neon sign, game covers, cartridges, skill tree, arcade art, trophies, photos. */
type Draw = (g: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void;

export function tex(w: number, h: number, draw: Draw, seed = 1, repeat?: [number, number]): CanvasTexture {
  const c = document.createElement('canvas');
  if (repeat) { c.width = w; c.height = h; }   // patterns: the size of their grain is part of the look
  const g = repeat ? c.getContext('2d')! : sized(c, w, h);
  paint(c, () => draw(g, w, h, mulberry32(seed)));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 16;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const MONO = 'ui-monospace, "Cascadia Code", Consolas, monospace';

export function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 6) {
  const words = text.split(/\s+/);
  let line = '', n = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y + n * lh); line = w; n++;
      if (n >= maxLines) return n;
    } else line = test;
  }
  if (line) { g.fillText(line, x, y + n * lh); n++; }
  return n;
}

/** Dark wall with a faint vertical texture. */
export const darkWall = (tint: string): Texture => tex(512, 512, (g, w, h, r) => {
  g.fillStyle = tint; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * w, r() * h, 2, 2); }
}, 3, [4, 2]);

/** Dark wood planks. */
export const darkFloor = (): Texture => tex(1024, 1024, (g, w, h, r) => {
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 300;
    while (x < w) {
      const len = 260 + r() * 300, v = 0.8 + r() * 0.35;
      g.fillStyle = `rgb(${46 * v | 0},${34 * v | 0},${28 * v | 0})`;
      g.fillRect(x, i * (h / rows), len, h / rows);
      for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`; g.beginPath(); const y = i * (h / rows) + r() * (h / rows); g.moveTo(x, y); g.bezierCurveTo(x + len / 3, y + r() * 6 - 3, x + len / 1.5, y + r() * 6 - 3, x + len, y); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, i * (h / rows), 3, h / rows);
      x += len;
    }
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, i * (h / rows), w, 3);
  }
}, 5, [3, 2.2]);

/** Rug with a mask border (white = glows in the act colour). */
export const rugMask = (): Texture => tex(1024, 700, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(28, 28, w - 56, h - 56);
  g.lineWidth = 3; g.strokeRect(60, 60, w - 120, h - 120);
  g.beginPath(); g.moveTo(w / 2 - 120, h / 2); g.lineTo(w / 2, h / 2 - 90); g.lineTo(w / 2 + 120, h / 2); g.lineTo(w / 2, h / 2 + 90); g.closePath(); g.stroke();
});
export const rugBase = (): Texture => tex(512, 350, (g, w, h, r) => {
  g.fillStyle = '#15131f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 20000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.08)'; g.fillRect(r() * w, r() * h, 1, 1); }
});

/** Neon sign text (white on transparent; tinted + bloomed in 3D). */
export const neon = (text: string): Texture => tex(1024, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.font = `italic 800 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const wide = g.measureText(text).width; if (wide > w - 70) g.font = `italic 800 ${Math.floor((150 * (w - 70)) / wide)}px ${FONT}`;
  g.shadowColor = '#fff'; g.shadowBlur = 24; g.fillStyle = '#fff';
  g.fillText(text, w / 2, h / 2 + 6);
});

/** A project as a video-game box cover. */
export const gameCover = (title: string, sub: string, color: string, tag: string, seed: number): Texture => tex(512, 704, (g, w, h, r) => {
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, color); grd.addColorStop(1, '#07070d');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  // abstract "key art": glowing rings and shards
  for (let i = 0; i < 16; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`; g.lineWidth = 2 + r() * 6;
    g.beginPath(); g.arc(w * (0.2 + r() * 0.6), h * (0.35 + r() * 0.3), 30 + r() * 180, 0, Math.PI * 2); g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, h - 250, w, 250);
  g.fillStyle = '#fff'; g.font = `900 64px ${FONT}`; g.textAlign = 'left';
  const n = wrap(g, title.toUpperCase(), 32, h - 180, w - 64, 62, 2);
  g.fillStyle = 'rgba(255,255,255,.78)'; g.font = `500 24px ${FONT}`;
  wrap(g, sub, 32, h - 180 + n * 62 + 4, w - 64, 30, 2);
  g.fillStyle = color; g.fillRect(32, 30, 150, 40);
  g.fillStyle = '#fff'; g.font = `800 20px ${FONT}`; g.fillText(tag.toUpperCase().slice(0, 12), 44, 57);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.strokeRect(w - 92, 26, 60, 60);
  g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.fillText('VG', w - 62, 67);
}, seed);

/** Cartridge front label. */
export const cartLabel = (label: string, color: string): Texture => tex(256, 320, (g, w, h) => {
  g.fillStyle = '#1b1d24'; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.fillRect(18, 18, w - 36, h - 90);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(18, h - 150, w - 36, 80);
  g.fillStyle = '#fff'; g.font = `800 30px ${FONT}`; g.textAlign = 'center';
  wrap(g, label.toUpperCase(), w / 2, h - 118, w - 50, 30, 2);
  g.font = `900 56px ${FONT}`; g.fillText('▶', w / 2, 110);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#3a3d48'; g.fillRect(30 + i * 34, h - 50, 20, 30); }
});

/** Skill tree drawn on a pegboard; node positions are returned so 3D lights can sit on them. */
export function skillBoard(skills: string[]): { tex: Texture; nodes: [number, number][] } {
  const nodes: [number, number][] = [];
  const t = tex(1024, 704, (g, w, h) => {
    g.fillStyle = '#16181f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0b0c10';
    for (let y = 20; y < h; y += 32) for (let x = 20; x < w; x += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    const list = skills.slice(0, 12);
    const cols = [0.16, 0.38, 0.62, 0.84];
    list.forEach((_, i) => { const c = i % 4, row = Math.floor(i / 4); nodes.push([cols[c], 0.82 - row * 0.3]); });
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 4;
    nodes.forEach(([x, y], i) => {
      if (i < 4) { g.beginPath(); g.moveTo(w / 2, h * 0.97); g.lineTo(x * w, y * h); g.stroke(); }
      else { const p = nodes[i - 4]; g.beginPath(); g.moveTo(p[0] * w, p[1] * h); g.lineTo(x * w, y * h); g.stroke(); }
    });
    g.fillStyle = '#fff'; g.font = `700 24px ${FONT}`; g.textAlign = 'center';
    nodes.forEach(([x, y], i) => {
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x * w, y * h, 26, 0, 7); g.fill();
      g.fillStyle = '#e8ecf4'; g.fillText(list[i], x * w, y * h + 56);
    });
    g.font = `800 26px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText('SKILL TREE', w / 2, 38);
  });
  return { tex: t, nodes };
}

export const arcadeMarquee = (): Texture => tex(512, 128, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#ff3d9a'); grd.addColorStop(1, '#7c3aed');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.font = `italic 900 54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('GUESS THE STACK', w / 2, h / 2 + 2);
});
export const arcadeScreen = (): Texture => tex(512, 400, (g, w, h, r) => {
  g.fillStyle = '#050510'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.6})`; g.fillRect(r() * w, r() * h, 2, 2); }
  g.fillStyle = '#ffd34d'; g.font = `900 46px ${MONO}`; g.textAlign = 'center';
  g.fillText('INSERT COIN', w / 2, h / 2);
  g.fillStyle = '#7cc4ff'; g.font = `700 22px ${MONO}`; g.fillText('HI-SCORE  ------', w / 2, 60);
  for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 2); }
});

/** Polaroid photo placeholder with a caption (real photos come from the editor in a later phase). */
export const polaroid = (caption: string, color: string, seed: number): Texture => tex(256, 300, (g, w, h, r) => {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, w, 230); grd.addColorStop(0, color); grd.addColorStop(1, '#1a1c26');
  g.fillStyle = grd; g.fillRect(14, 14, w - 28, 214);
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.2})`; g.beginPath(); g.arc(30 + r() * 200, 60 + r() * 150, 10 + r() * 30, 0, 7); g.fill(); }
  g.fillStyle = '#2a2520'; g.font = `600 20px "Segoe Print", "Comic Sans MS", cursive`; g.textAlign = 'center';
  wrap(g, caption, w / 2, 258, w - 20, 22, 2);
}, seed);

export const diploma = (lines: string[]): Texture => tex(512, 360, (g, w, h) => {
  g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b08a3e'; g.lineWidth = 8; g.strokeRect(16, 16, w - 32, h - 32);
  g.fillStyle = '#3a2c18'; g.textAlign = 'center'; g.font = `700 34px Georgia, serif`; g.fillText('Bachelor of Technology', w / 2, 96);
  g.font = `400 22px Georgia, serif`;
  lines.forEach((l, i) => wrap(g, l, w / 2, 150 + i * 40, w - 80, 26, 2));
  g.fillStyle = '#b08a3e'; g.beginPath(); g.arc(w / 2, h - 70, 30, 0, 7); g.fill();
});

export const quest = (lines: string[]): Texture => tex(768, 512, (g, w, h) => {
  g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7c3aed'; g.font = `800 44px "Segoe Print", "Comic Sans MS", cursive`; g.fillText('CURRENT QUEST', 36, 76);
  g.fillStyle = '#20232c'; g.font = `500 30px "Segoe Print", "Comic Sans MS", cursive`;
  let y = 140;
  lines.forEach((l) => { y += wrap(g, `☐ ${l}`, 40, y, w - 80, 40, 3) * 40 + 12; });
});

/** This month's real calendar, with today marked. */
export const calendar = (d = new Date()): Texture => tex(800, 960, (g, w, h) => {
  g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0245e'; g.fillRect(0, 0, w, 180);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 84px ${FONT}`; g.fillText(`${d.toLocaleString('en', { month: 'long' }).toUpperCase()} ${d.getFullYear()}`, w / 2, 94, w - 60);
  const y0 = d.getFullYear(), m = d.getMonth(), first = new Date(y0, m, 1).getDay(), days = new Date(y0, m + 1, 0).getDate(), col = (w - 60) / 7;
  const rows = Math.ceil((first + days) / 7), row = (h - 300) / rows;
  g.font = `700 36px ${FONT}`;
  ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((t, i) => { g.fillStyle = i ? '#7a8091' : '#e0245e'; g.fillText(t, 30 + (i + 0.5) * col, 234); });
  for (let n = 1; n <= days; n++) {
    const i = first + n - 1, x = 30 + ((i % 7) + 0.5) * col, y = 280 + (Math.floor(i / 7) + 0.5) * row, today = n === d.getDate();
    if (today) { g.fillStyle = '#e0245e'; g.beginPath(); g.arc(x, y, 50, 0, 7); g.fill(); }
    g.fillStyle = today ? '#fff' : i % 7 ? '#2b2f3a' : '#e0245e'; g.font = `${today ? 800 : 600} ${today ? 54 : 48}px ${FONT}`; g.fillText(String(n), x, y + 3);
  }
});

/** The time on the wall clock, 12-hour. */
export function clockFace(g: CanvasRenderingContext2D, d: Date) {
  const hour = d.getHours(), time = `${hour % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`, half = hour < 12 ? 'AM' : 'PM';
  g.fillStyle = '#ff4fd8'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = '700 50px ui-monospace, Consolas, monospace'; const hw = g.measureText(half).width;
  g.font = '700 120px ui-monospace, Consolas, monospace'; const tw = g.measureText(time).width, x = (512 - tw - 18 - hw) / 2;
  g.fillText(time, x, 100);
  g.font = '700 50px ui-monospace, Consolas, monospace'; g.fillText(half, x + tw + 18, 122);
}

export const fridgeLogo = (): Texture => tex(256, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `900 44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('FUEL', w / 2, h / 2);
});
