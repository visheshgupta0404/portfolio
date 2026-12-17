import { type Ctx, type RGB, type Shape, make } from './core';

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

/**
 * Portrait from an image, tuned for clarity:
 * - sampled at high resolution, background (estimated from top corners + row edges) removed;
 * - colours sharpened (unsharp mask) and given a gentle contrast curve;
 * - importance sampling: more particles on edges (eyes, mouth, hairline) and fewer on flat areas,
 *   so the face reads clearly with the same particle budget.
 */
export async function imageShape(ctx: Ctx, url: string): Promise<Shape> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  const W = 420, H = Math.round((W * img.naturalHeight) / img.naturalWidth);
  const d = pixels(W, H, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, H); });
  const px = (x: number, y: number): RGB => { const k = (y * W + x) * 4; return [d[k], d[k + 1], d[k + 2]]; };
  const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const avg = (l: RGB[]): RGB => l.reduce<RGB>((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]).map((v) => v / l.length) as RGB;
  const corner: RGB[] = [];
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) corner.push(px(x, y), px(W - 1 - x, y));
  const bg = avg(corner);

  // luminance + foreground mask
  const lum = new Float32Array(W * H);
  const fg = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const refs = [bg];
    for (const e of [avg([0, 1, 2, 3].map((x) => px(x, y))), avg([0, 1, 2, 3].map((x) => px(W - 1 - x, y)))]) if (dist(e, bg) < 28) refs.push(e);
    for (let x = 0; x < W; x++) {
      const c = px(x, y);
      lum[y * W + x] = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
      fg[y * W + x] = refs.some((ref) => dist(c, ref) < 34) ? 0 : 1;
    }
  }

  // importance weights from edge strength (Sobel), plus a floor so flat skin still fills in
  const r = ctx.rng;
  const idx: number[] = [];
  const cum: number[] = [];
  let total = 0;
  for (let y = 1; y < H - 1; y++) {
    const fade = y > H * 0.84 ? Math.max(0, 1 - (y - H * 0.84) / (H * 0.16)) : 1;
    for (let x = 1; x < W - 1; x++) {
      const k = y * W + x;
      if (!fg[k] || fade <= 0) continue;
      const L = (dx: number, dy: number) => lum[k + dy * W + dx];
      const gx = L(1, -1) + 2 * L(1, 0) + L(1, 1) - L(-1, -1) - 2 * L(-1, 0) - L(-1, 1);
      const gy = L(-1, 1) + 2 * L(0, 1) + L(1, 1) - L(-1, -1) - 2 * L(0, -1) - L(1, -1);
      const w = (0.7 + Math.min(1.1, Math.hypot(gx, gy) * 2.2)) * fade;
      total += w;
      idx.push(k);
      cum.push(total);
    }
  }
  const pick = () => {
    const t = r() * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; }
    return idx[lo] ?? 0;
  };

  // sharpened, contrast-curved colour for a pixel
  const sharp = (k: number): RGB => {
    const x = k % W, y = (k / W) | 0;
    const c = px(x, y);
    const n = [px(x - 1, y), px(x + 1, y), px(x, y - 1), px(x, y + 1)];
    return c.map((v, ch) => {
      const blur = (n[0][ch] + n[1][ch] + n[2][ch] + n[3][ch]) / 4;
      let o = (v + (v - blur) * 0.6) / 255;           // unsharp mask
      o = Math.min(1, Math.max(0, o));
      o = o * o * (3 - 2 * o) * 0.25 + o * 0.75;      // mild S-curve for contrast
      return Math.min(1, Math.pow(o, 0.78) * 1.22);   // lift: particles on black read darker than pixels
    }) as RGB;
  };

  const s = 4.4 / H;
  return make(ctx, 'static', () => {
    const k = pick();
    const x = k % W, y = (k / W) | 0;
    return {
      x: (x - W / 2 + (r() - 0.5) * 0.7) * s,
      y: -(y - H / 2 + (r() - 0.5) * 0.7) * s,
      z: (lum[k] - 0.5) * 0.18,
      c: sharp(k),
    };
  });
}
