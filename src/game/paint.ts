import type { MeshBasicMaterial, Texture } from 'three';

/**
 * Textures are drawn in code, which takes time. In the apartment the drawing waits until a texture is needed
 * (`paintLater`), so the front door opens without first painting six rooms nobody has seen yet.
 */
const jobs = new WeakMap<object, () => void>();   // canvas -> its drawing, not done yet
let later = false;
/** Paint with the processor. Painted by the graphics card, every picture would hold up the opening film, which needs that card at the same moment. */
export const CPU: CanvasRenderingContext2DSettings = { willReadFrequently: true };
export const paintLater = () => { later = true; };
export const paint = (canvas: HTMLCanvasElement, draw: () => void) => { if (later) jobs.set(canvas, draw); else draw(); };
let detail = 1;
/** Paint everything made from here on with up to `k` times as many points, so signs and screens stay sharp up close. */
export const setDetail = (k: number) => { detail = k; };
/** Sizes a canvas for a w × h drawing (large ones grow less, to save memory). The drawing itself keeps its own units. */
export function sized(c: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  let k = Math.max(1, Math.min(detail, Math.sqrt(1.3e6 / (w * h))));
  if (k < 1.2) k = 1;
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', CPU)!; if (k > 1) g.scale(c.width / w, c.height / h);
  return g;
}
/** Draws the texture now if it is still waiting. Must run before the texture is first shown. */
export function paintNow(t: Texture): boolean {
  const c = t.image as object | null, job = c && jobs.get(c);
  if (!job) return false;
  jobs.delete(c); job(); return true;
}
/** Pictures that arrived from the network and still have to go to the graphics card. */
export const arrived: Texture[] = [];
const replaced = new WeakSet<Texture>();
export const isReplaced = (t: Texture) => replaced.has(t);
/** Puts a real picture where a drawn stand-in was. */
export function swapPicture(m: MeshBasicMaterial, t: Texture) {
  if (m.map) { replaced.add(m.map); m.map.dispose(); }
  m.map = t; m.needsUpdate = true; arrived.push(t);
}
