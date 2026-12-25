import type { CanvasTexture } from 'three';
import { CPU, isHelper, onPage, paintNow } from '../game/paint';

/** Logo pictures for drawing into textures. Each file loads once. */
const cache = new Map<string, Promise<HTMLImageElement | null>>();
const load = (src: string) => {
  let p = cache.get(src);
  if (!p) cache.set(src, (p = new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; })));
  return p;
};
/** Start loading early, so the walls are complete before the curtain goes up. */
export const loadIcons = (list: (string | null)[]) => Promise.all([...new Set(list)].map((s) => (s ? load(s) : null)));
/** Draws a logo into a texture as soon as it is there, fitted inside a square of `size` around (x, y). */
export function drawLogo(t: CanvasTexture, src: string, x: number, y: number, size: number, clear?: (g: CanvasRenderingContext2D) => void) {
  onPage(t); if (isHelper()) return;
  void load(src).then((i) => {
    const g = i && (t.image as HTMLCanvasElement).getContext('2d', CPU);
    if (!i || !g) return;
    paintNow(t);   // the logo goes on top
    clear?.(g);
    const k = size / Math.max(i.width || 1, i.height || 1), w = (i.width || size) * k, h = (i.height || size) * k;
    g.drawImage(i, x - w / 2, y - h / 2, w, h); t.needsUpdate = true;
  });
}
