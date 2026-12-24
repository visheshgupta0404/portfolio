import type { Texture } from 'three';
import { tex, wrap } from '../game/textures';
import { drawLogo } from './logos';

/** Floor surfaces that aren't the shared wood floor. */
export const floorTex = (kind: 'dark' | 'oak' | 'tile' | 'carpet' | 'steel'): Texture => tex(1024, 1024, (g, w, h, r) => {
  if (kind === 'tile' || kind === 'steel') {
    g.fillStyle = kind === 'tile' ? '#2a2e36' : '#1c2229'; g.fillRect(0, 0, w, h);
    const n = kind === 'tile' ? 4 : 8;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 0.92 + r() * 0.1; g.fillStyle = `rgba(${Math.round(52 * v)},${Math.round(58 * v)},${Math.round(68 * v)},${kind === 'tile' ? 1 : 0.6})`;
      g.fillRect(i * (w / n) + 3, j * (h / n) + 3, w / n - 6, h / n - 6);
      if (kind === 'steel') { g.fillStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < 6; k++) g.fillRect(i * (w / n) + 10 + k * 14, j * (h / n) + 10, 6, h / n - 20); }
    }
  } else if (kind === 'carpet') {
    g.fillStyle = '#3a2a22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = r(); g.fillStyle = `rgba(${v > 0.5 ? 90 : 40},${v > 0.5 ? 64 : 28},${v > 0.5 ? 46 : 20},0.25)`; g.fillRect(r() * w, r() * h, 2, 2); }
  } else if (kind === 'oak') {
    for (let y = 0; y < h; y += 64) {
      const base = 150 + r() * 30;
      g.fillStyle = `rgb(${base},${base * 0.72},${base * 0.45})`; g.fillRect(0, y, w, 62);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(90,55,25,${0.08 + r() * 0.12})`; g.beginPath(); const yy = y + r() * 62; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + r() * 6 - 3, w * 0.6, yy + r() * 6 - 3, w, yy); g.stroke(); }
      g.fillStyle = 'rgba(40,25,10,0.5)'; g.fillRect(0, y + 62, w, 2);
      const cut = r() * w; g.fillRect(cut, y, 2, 62);
    }
  } else {   // smoked oak: long dark planks
    const rows = 24, ph = h / rows;
    for (let i = 0; i < rows; i++) for (let x = -r() * 500; x < w;) {
      const len = 420 + r() * 380, v = 0.78 + r() * 0.42; g.fillStyle = `rgb(${112 * v | 0},${92 * v | 0},${86 * v | 0})`; g.fillRect(x, i * ph, len, ph);
      for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(${r() > 0.55 ? '14,8,8' : '170,140,130'},${0.06 + r() * 0.12})`; g.lineWidth = 0.7 + r(); g.beginPath(); const y = i * ph + r() * ph; g.moveTo(x, y); g.bezierCurveTo(x + len / 3, y + r() * 8 - 4, x + len / 1.5, y + r() * 8 - 4, x + len, y); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, i * ph, 2.5, ph); g.fillRect(x, i * ph, len, 2.5); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, i * ph + 2.5, len, 1.5); x += len;
    }
  }
});

/** Sign over a door in the hallway: room name + what happens there. */
export const roomSign = (name: string, sub: string): Texture => tex(512, 128, (g, w, h) => {
  g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = '800 50px Inter, "Segoe UI", sans-serif'; g.fillText(name, w / 2, 64, w - 30);
  g.fillStyle = '#c9d2e2'; g.font = '600 25px Inter, "Segoe UI", sans-serif'; g.fillText(sub, w / 2, 102, w - 30);
});

/** Plate screwed onto a door: the room's name, and what you will see inside. */
export const doorPlate = (name: string, sees: string, color: string): Texture => tex(768, 272, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d212b'); gr.addColorStop(1, '#0f1218');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.fillRect(0, h - 12, w, 12);
  g.fillStyle = 'rgba(255,255,255,.35)'; for (const x of [22, w - 22]) for (const y of [22, h - 34]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  let size = 96; do { g.font = `800 ${size}px Inter, "Segoe UI", sans-serif`; size -= 4; } while (g.measureText(name).width > w - 90);
  g.fillText(name, w / 2, 138);
  g.fillStyle = '#c9d2e2'; g.font = '600 38px Inter, "Segoe UI", sans-serif'; g.fillText(sees, w / 2, 204, w - 80);
});

/** Brass name plate on the front door. */
export const namePlate = (name: string, line: string): Texture => tex(768, 272, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#e9c46a'); gr.addColorStop(0.5, '#b8892f'); gr.addColorStop(1, '#e2b85a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(60,40,10,0.6)'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#2b1d08'; g.textAlign = 'center';
  g.font = '800 76px Georgia, serif'; g.fillText(name, w / 2, 130, w - 80);
  g.font = '600 36px Inter, "Segoe UI", sans-serif'; g.fillText(line, w / 2, 200, w - 80);
});

export const doormat = (): Texture => tex(512, 320, (g, w, h, r) => {
  g.fillStyle = '#6b4a2b'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? 40 : 140},${r() > 0.5 ? 26 : 100},10,0.35)`; g.fillRect(r() * w, r() * h, 2, 3); }
  g.strokeStyle = '#2b1a0c'; g.lineWidth = 10; g.strokeRect(18, 18, w - 36, h - 36);
  g.fillStyle = '#21140a'; g.textAlign = 'center'; g.font = '800 44px ui-monospace, Consolas, monospace';
  g.fillText('WELCOME,', w / 2, 140); g.fillText('PLAYER 2', w / 2, 200);
});

/** A framed timeline photo: big year/label, a title, a little "photo" scene. */
export const frame = (year: string, title: string, color: string, seed: number): Texture => tex(400, 500, (g, w, h, r) => {
  g.fillStyle = '#f3efe6'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 30, 0, 330); gr.addColorStop(0, color); gr.addColorStop(1, '#141824');
  g.fillStyle = gr; g.fillRect(30, 30, w - 60, 300);
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.06 + r() * 0.1})`; g.beginPath(); g.arc(40 + r() * (w - 80), 60 + r() * 240, 18 + r() * 50, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '800 64px Inter, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText(year, w / 2, 210);
  g.fillStyle = '#1b1d24'; g.font = '700 30px Inter, "Segoe UI", sans-serif'; g.textAlign = 'left';
  wrap(g, title, 34, 380, w - 68, 36, 3);
  void seed;
});

/** Height chart strip next to a doorframe: growth marks. */
export const heightChart = (marks: string[]): Texture => tex(160, 1024, (g, w, h) => {
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#7a6a50'; g.lineWidth = 2;
  for (let y = 40; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(y % 200 === 0 ? 50 : 24, y); g.stroke(); }
  marks.forEach((m, i) => {
    const y = h - 140 - i * ((h - 220) / Math.max(1, marks.length - 1));
    g.strokeStyle = '#c0392b'; g.lineWidth = 5; g.beginPath(); g.moveTo(6, y); g.lineTo(w - 6, y); g.stroke();
    g.fillStyle = '#3b2a17'; g.font = '700 22px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'left';
    wrap(g, m, 8, y - 30, w - 12, 22, 2);
  });
});

/** A framed testimonial letter. Placeholder text until real quotes are added in the editor. */
export const letter = (quote: string, who: string): Texture => tex(400, 520, (g, w, h) => {
  g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c9b48a'; g.font = '700 90px Georgia, serif'; g.fillText('“', 26, 100);
  g.fillStyle = '#2a2a2a'; g.font = 'italic 26px Georgia, serif'; wrap(g, quote, 36, 140, w - 72, 34, 8);
  g.fillStyle = '#6b5a3a'; g.font = '600 22px Inter, "Segoe UI", sans-serif'; wrap(g, `— ${who}`, 36, h - 70, w - 72, 26, 2);
});

export const banner = (text: string, color: string): Texture => tex(256, 640, (g, w, h) => {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 70); g.lineTo(0, h); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, w, 40);
  g.save(); g.translate(w / 2, h / 2 - 20); g.rotate(-Math.PI / 2);
  g.fillStyle = '#ffffff'; g.font = '800 40px Inter, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 22), 0, 0);
  g.restore();
});

/** Front of a server rack: blinking-LED rows are separate meshes; this is the static panel + label. */
export const rackFace = (label: string): Texture => tex(256, 640, (g, w, h, r) => {
  g.fillStyle = '#0d1014'; g.fillRect(0, 0, w, h);
  for (let y = 50; y < h - 20; y += 34) {
    g.fillStyle = '#1a1f26'; g.fillRect(12, y, w - 24, 28);
    g.fillStyle = '#0a0c0f'; for (let x = 20; x < w - 70; x += 8) g.fillRect(x, y + 6, 4, 16);
    g.fillStyle = r() > 0.5 ? '#22c55e' : '#16a34a'; g.fillRect(w - 50, y + 10, 8, 8);
  }
  g.fillStyle = '#e5e7eb'; g.font = '800 26px ui-monospace, Consolas, monospace'; g.textAlign = 'center'; g.fillText(label.toUpperCase().slice(0, 14), w / 2, 34);
});

export const certificate = (title: string): Texture => tex(512, 360, (g, w, h) => {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9a24a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#7a5a1a'; g.font = '700 28px Georgia, serif'; g.textAlign = 'center'; g.fillText('CERTIFICATE', w / 2, 80);
  g.fillStyle = '#222'; g.font = '600 26px Inter, "Segoe UI", sans-serif'; wrap(g, title, 50, 150, w - 100, 32, 3);
});

/** One key of the tech-stack wall: the tool's real logo on a light cap, its name below. Letters if there is no logo. */
export function keycap(letters: string, name: string, color: string, icon: string | null): Texture {
  const face = (g: CanvasRenderingContext2D) => {
    g.fillStyle = '#f3f5fa'; g.fillRect(0, 0, 256, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(120,130,155,.35)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = color; g.fillRect(0, 246, 256, 10);
    g.fillStyle = '#0d111b'; g.textAlign = 'center';
    let size = 42; do { g.font = `700 ${size}px Inter, "Segoe UI", sans-serif`; size -= 2; } while (size > 24 && g.measureText(name).width > 236);
    g.fillText(name, 128, 222, 240);
  };
  const t = tex(256, 256, (g) => { face(g); g.font = '800 96px Inter, "Segoe UI", sans-serif'; g.fillText(letters, 128, 132, 226); });
  if (icon) drawLogo(t, icon, 128, 98, 136, face);
  return t;
}

/** Back plate of the tech-stack wall, with a label for each row. Row centres are given from 0 (top) to 1. */
export const stackPlate = (rows: { name: string; y: number }[], aspect: number): Texture => tex(1280, Math.round(1280 / aspect), (g, w, h) => {
  g.fillStyle = '#12151d'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1a1e29'; rows.forEach((r) => { g.beginPath(); g.roundRect(16, r.y * h - h * 0.098, w - 32, h * 0.196, 18); g.fill(); });
  g.fillStyle = '#dfe5f0'; g.font = '700 40px Inter, "Segoe UI", sans-serif'; g.textBaseline = 'middle';
  rows.forEach((r) => { const [a, ...b] = r.name.split(' and '); g.fillText(a + (b.length ? ' and' : ''), 44, r.y * h - (b.length ? 24 : 0)); if (b.length) g.fillText(b.join(' and '), 44, r.y * h + 26); });
  g.textBaseline = 'alphabetic';
});

/** A clickable link plaque on the contact wall, with the site's own logo. */
export function linkTile(label: string, detail: string, icon: string, size = 36): Texture {
  const t = tex(768, 184, (g, w, h) => {
    g.fillStyle = '#141822'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f6f7fb'; g.beginPath(); g.roundRect(14, 14, h - 28, h - 28, 26); g.fill();
    g.fillStyle = '#fff'; g.font = '800 60px Inter, "Segoe UI", sans-serif'; g.fillText(label, h + 26, 86, w - h - 50);
    g.fillStyle = '#b9c4d6'; g.font = `500 ${size}px Inter, "Segoe UI", sans-serif`; g.fillText(detail, h + 26, 140);
  });
  drawLogo(t, icon, 92, 92, 108);
  return t;
}

/** The Leadership room's board: a heading and one row per role. The left column stays free for the trophies. */
export const rosterBoard = (heading: string, rows: { role: string; org: string; dates: string; past: boolean }[]): Texture => tex(1280, 832, (g, w, h) => {
  g.fillStyle = '#14100a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.font = '800 66px Inter, "Segoe UI", sans-serif'; g.fillText(heading, 44, 94, w - 88);
  g.fillStyle = '#facc15'; g.fillRect(44, 122, w - 88, 7);
  const rh = (h - 150) / Math.max(rows.length, 4);
  rows.forEach((r, i) => {
    const y = 146 + i * rh;
    g.fillStyle = i % 2 ? '#1d1810' : '#241d12'; g.beginPath(); g.roundRect(30, y, w - 60, rh - 10, 18); g.fill();
    const mid = y + (rh - 10) / 2;
    g.fillStyle = r.past ? '#b9b2a4' : '#fff'; g.font = '800 50px Inter, "Segoe UI", sans-serif'; g.fillText(r.org, 190, mid - 4, w - 240);
    g.fillStyle = r.past ? '#a8956a' : '#ffd98a'; g.font = '600 38px Inter, "Segoe UI", sans-serif'; g.fillText([r.role, r.past ? `Past, ${r.dates}` : r.dates].filter(Boolean).join(' · '), 190, mid + 42, w - 240);
  });
});

/** The resume as a page, drawn from the site's own content. Used until the picture of the real PDF loads. */
export const resumeSheet = (r: { name: string; line: string; parts: { title: string; lines: string[] }[] }): Texture => tex(1024, 1448, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#111'; g.textAlign = 'center'; g.font = '700 60px Georgia, serif'; g.fillText(r.name, w / 2, 110);
  g.font = '400 27px Georgia, serif'; g.fillText(r.line, w / 2, 156, w - 120); g.textAlign = 'left';
  let y = 230;
  for (const p of r.parts) {
    if (y > h - 120) break;
    g.fillStyle = '#111'; g.font = '700 34px Georgia, serif'; g.fillText(p.title, 70, y); g.fillRect(70, y + 14, w - 140, 2); y += 54;
    g.font = '400 25px Georgia, serif'; for (const l of p.lines) { if (y > h - 60) break; g.fillText(l, 70, y, w - 140); y += 36; }
    y += 26;
  }
});

export const wallTitle = (text: string): Texture => tex(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 72px Inter, "Segoe UI", sans-serif'; g.fillText(text, 4, 90, w - 8); });
