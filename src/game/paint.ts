import type { MeshBasicMaterial, Texture } from 'three';

/**
 * Textures are drawn in code, which takes time. In the apartment the drawing waits until a texture is needed
 * (`paintLater`), so the front door opens without first painting six rooms nobody has seen yet.
 */
const jobs = new WeakMap<object, () => void>();   // canvas -> its drawing, not done yet
let later = false;
export const paintLater = () => { later = true; };
export const paint = (canvas: HTMLCanvasElement, draw: () => void) => { if (later) jobs.set(canvas, draw); else draw(); };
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
