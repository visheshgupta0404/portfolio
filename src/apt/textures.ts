import type { Texture } from 'three';
import { tex, wrap } from '../game/textures';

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
  } else {
    g.fillStyle = '#15161c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) { g.fillStyle = `rgba(255,255,255,${0.012 + r() * 0.02})`; g.fillRect(x + 2, y + 2, 124, 124); }
  }
});

/** Sign over a door in the hallway: room name + what happens there. */
export const roomSign = (name: string, sub: string): Texture => tex(512, 128, (g, w, h) => {
  g.fillStyle = '#0b0c10'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = '800 44px Inter, "Segoe UI", sans-serif'; g.fillText(name, w / 2, 62);
  g.fillStyle = '#b9c1d0'; g.font = '600 24px ui-monospace, Consolas, monospace'; g.fillText(sub, w / 2, 100);
});

/** Brass name plate on the front door. */
export const namePlate = (name: string): Texture => tex(512, 192, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#e9c46a'); gr.addColorStop(0.5, '#b8892f'); gr.addColorStop(1, '#e2b85a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(60,40,10,0.6)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#2b1d08'; g.textAlign = 'center';
  g.font = '800 46px Georgia, serif'; g.fillText(name, w / 2, 86);
  g.font = '600 28px ui-monospace, Consolas, monospace'; g.fillText('FLAT 404 · NOT FOUND', w / 2, 140);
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

export const crtBezel = (): Texture => tex(256, 256, (g, w, h) => { g.fillStyle = '#d8d1bd'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, h - 40, w, 40); });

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

/** Résumé "save file" on the coffee table. */
export const saveFile = (name: string): Texture => tex(384, 512, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#111827'; g.font = '800 30px Inter, "Segoe UI", sans-serif'; g.fillText(name, 30, 60);
  g.fillStyle = '#6b7280'; g.font = '600 18px ui-monospace, Consolas, monospace'; g.fillText('SAVE FILE · résumé.pdf', 30, 92);
  g.fillStyle = '#e5e7eb'; for (let y = 130; y < h - 40; y += 26) g.fillRect(30, y, (y / 26) % 3 ? w - 60 : w - 140, 10);
});

export const stickyNotes = (notes: string[]): Texture => tex(768, 512, (g, w, h, r) => {
  g.clearRect(0, 0, w, h);
  notes.forEach((n, i) => {
    const x = 20 + (i % 4) * 185, y = 20 + Math.floor(i / 4) * 240;
    g.save(); g.translate(x + 85, y + 105); g.rotate((r() - 0.5) * 0.12);
    g.fillStyle = ['#fde68a', '#a7f3d0', '#fbcfe8', '#bfdbfe'][i % 4]; g.fillRect(-85, -105, 170, 210);
    g.fillStyle = '#1f2937'; g.font = '600 22px "Segoe Print", "Comic Sans MS", cursive'; wrap(g, n, -72, -70, 144, 26, 6);
    g.restore();
  });
});

export const certificate = (title: string): Texture => tex(512, 360, (g, w, h) => {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9a24a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#7a5a1a'; g.font = '700 28px Georgia, serif'; g.textAlign = 'center'; g.fillText('CERTIFICATE', w / 2, 80);
  g.fillStyle = '#222'; g.font = '600 26px Inter, "Segoe UI", sans-serif'; wrap(g, title, 50, 150, w - 100, 32, 3);
});
