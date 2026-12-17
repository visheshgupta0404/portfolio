import { type Ctx, type RGB, type Shape, make, tint } from './core';

/** Browser-only generators that sample pixels from a 2D canvas. */

function pixels(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  draw(g);
  return g.getImageData(0, 0, w, h).data;
}

/** Points sampled from rendered text, scaled to ~3.8 units wide (max 1.6 tall per line). */
export function textShape(ctx: Ctx, text: string): Shape {
  const W = 1024, H = 360;
  const font = (s: number) => `800 ${s}px "Inter", "Segoe UI", system-ui, sans-serif`;
  const d = pixels(W, H, (g) => {
    let size = 260;
    g.font = font(size);
    const w = g.measureText(text).width;
    if (w > W * 0.92) size *= (W * 0.92) / w;
    g.font = font(size);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, W / 2, H / 2);
  });
  const s = 3.9 / W;
  const pts: number[] = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 128) pts.push((x - W / 2) * s, -(y - H / 2) * s);
  const count = pts.length / 2 || 1;
  return make(ctx, 'pulse', () => {
    const { rng } = ctx;
    const j = Math.floor(rng() * count) * 2;
    return { x: (pts[j] ?? 0) + (rng() - 0.5) * s * 2, y: (pts[j + 1] ?? 0) + (rng() - 0.5) * s * 2, z: (rng() - 0.5) * 0.16, m: rng() * 0.3 };
  });
}

/** Portrait from an image: background (estimated from top corners + row edges) removed, true colours kept. */
export async function imageShape(ctx: Ctx, url: string): Promise<Shape> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  const W = 300, H = Math.round((W * img.naturalHeight) / img.naturalWidth);
  const d = pixels(W, H, (g) => g.drawImage(img, 0, 0, W, H));
  const px = (x: number, y: number): RGB => { const k = (y * W + x) * 4; return [d[k], d[k + 1], d[k + 2]]; };
  const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const avg = (l: RGB[]): RGB => l.reduce<RGB>((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]).map((v) => v / l.length) as RGB;
  const corner: RGB[] = [];
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) corner.push(px(x, y), px(W - 1 - x, y));
  const bg = avg(corner);

  const s = 4.4 / H;
  const pts: number[] = [];
  const cols: number[] = [];
  const r = ctx.rng;
  for (let y = 0; y < H; y++) {
    const refs = [bg];
    for (const e of [avg([0, 1, 2, 3].map((x) => px(x, y))), avg([0, 1, 2, 3].map((x) => px(W - 1 - x, y)))]) if (dist(e, bg) < 28) refs.push(e);
    const fade = y > H * 0.82 ? 1 - (y - H * 0.82) / (H * 0.18) : 1;
    for (let x = 0; x < W; x++) {
      const c = px(x, y);
      if (refs.some((ref) => dist(c, ref) < 34) || r() > fade) continue;
      const lum = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
      pts.push((x - W / 2) * s, -(y - H / 2) * s, (lum - 0.5) * 0.4);
      cols.push(...c.map((v) => Math.min(1, Math.pow(v / 255, 0.85) * 1.12)));
    }
  }
  const count = pts.length / 3 || 1;
  return make(ctx, 'static', () => {
    const j = Math.floor(r() * count) * 3;
    return {
      x: (pts[j] ?? 0) + (r() - 0.5) * s * 1.2,
      y: (pts[j + 1] ?? 0) + (r() - 0.5) * s * 1.2,
      z: pts[j + 2] ?? 0,
      c: [cols[j] ?? 1, cols[j + 1] ?? 1, cols[j + 2] ?? 1],
    };
  });
}

export { tint };
