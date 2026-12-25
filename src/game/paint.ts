import type { MeshBasicMaterial, Texture } from 'three';

/**
 * Textures are drawn in code, which takes time. In the apartment the drawing waits until a texture is needed
 * (`paintLater`), and a second thread does most of it: apt/painter.ts runs the same builders and hands over finished
 * pictures. What that thread cannot do, or not in time, is painted here.
 */
const jobs = new WeakMap<object, () => void>();   // canvas -> its drawing, not done yet
let later = false, counting = false;
/** Paint with the processor. Painted by the graphics card, every picture would hold up the opening film, which needs that card at the same moment. */
export const CPU: CanvasRenderingContext2DSettings = { willReadFrequently: true };
/** Something to paint on. The second thread has no page to make a canvas with. */
export const blank = (): HTMLCanvasElement => (typeof document === 'undefined' && typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement : document.createElement('canvas'));
/** In the second thread there are no logos and photos to fetch: those go on top of a picture on the page. */
let helping = false;
export const helpOut = () => { helping = true; };
export const isHelper = () => helping;
export const paintLater = () => { later = true; };
export const paint = (canvas: HTMLCanvasElement, draw: () => void) => { if (later) jobs.set(canvas, draw); else draw(); };

/** The pictures made while counting, in order. Both threads make the same ones in the same order, so a place in this list means the same picture in both. */
export const made: (Texture | null)[] = [];
const numbers = new WeakMap<object, number>();
export function counted<T>(make: () => T): T { const was = counting; counting = true; try { return make(); } finally { counting = was; } }
export function count<T extends Texture>(t: T): T { if (later && counting) { numbers.set(t.image as object, made.length); made.push(t); } return t; }
export const numberOf = (t: Texture) => (t.image ? numbers.get(t.image as object) : undefined);
/** Something is drawn on top of this picture later, so it is painted on the page from the start. */
export const onPage = (t: Texture) => { const n = numberOf(t); if (n !== undefined) { numbers.delete(t.image as object); made[n] = null; } };

let detail = 1;
/** Paint everything made from here on with up to `k` times as many points, so signs and screens stay sharp up close. */
export const setDetail = (k: number) => { detail = k; };
/**
 * Sizes a canvas for a w × h drawing (large ones grow less, to save memory) and draws it as soon as it is needed.
 * The drawing keeps its own units. `asIs`: patterns, where the size of the grain is part of the look.
 */
export function sketch(c: HTMLCanvasElement, w: number, h: number, asIs: boolean, draw: (g: CanvasRenderingContext2D) => void) {
  let k = asIs ? 1 : Math.max(1, Math.min(detail, Math.sqrt(1.3e6 / (w * h))));
  if (k < 1.2) k = 1;
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  paint(c, () => { const g = c.getContext('2d', CPU)!; if (k > 1) g.scale(c.width / w, c.height / h); draw(g); });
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
