import room from './models/light.bin?url';
import { CubeTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, RGBFormat, UnsignedInt5999Type, type WebGLRenderer } from 'three';

/**
 * The soft light that comes from everywhere, and what shiny things reflect. three.js can work it out on the visitor's
 * graphics card, but that takes a second of the start and the answer is always the same: so it is a small file, made
 * once by scripts/light/bake.mjs. It holds a cube, step by step smaller and more blurred: sharp steps for polished
 * things, blurred ones for matt things. Three bytes a point (red, green, blue, each the difference to its left
 * neighbour) and one for how bright 255 is.
 */
let early: Promise<ArrayBuffer> | null = null;
export const loadLight = (url = room) => fetch(url).then(async (r) => {
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await r.arrayBuffer(), z = new Uint8Array(b, 0, 2);
  return z[0] === 0x1f && z[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;   // some servers unpack it themselves
});
/** Asks for the file ahead of time. */
export const fetchLight = () => { early ??= loadLight(); early.catch(() => { early = null; }); };
export const takeLight = () => early ?? loadLight();

/** Turns the file into a light for `scene.environment` and hands it to the graphics card. */
export function lightFrom(file: ArrayBuffer, renderer: WebGLRenderer): CubeTexture {
  const d = new Uint8Array(file), size = 1 << d[0], steps: DataTexture[][] = []; let at = 1;
  for (let s = size; s >= 8; s >>= 1) steps.push(Array.from({ length: 6 }, () => {
    const n = s * s, out = new Uint32Array(n), last = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 4; c++) last[c] = (last[c] + d[at + c * n + i]) & 255;
      out[i] = ((last[3] << 27) | (last[2] << 19) | (last[1] << 10) | (last[0] << 1)) >>> 0;   // 9 bits a colour in the format of the graphics card, the last one always 0
    }
    at += n * 4; return new DataTexture(out, s, s, RGBFormat, UnsignedInt5999Type);
  }));
  const t = new CubeTexture(steps[0], undefined, undefined, undefined, LinearFilter, LinearMipmapLinearFilter, RGBFormat, UnsignedInt5999Type, 1, LinearSRGBColorSpace);
  t.mipmaps = steps.slice(1).map((image) => ({ image })) as unknown as typeof t.mipmaps; t.generateMipmaps = false; t.isPMREMTexture = true; t.needsUpdate = true;
  renderer.initTexture(t);
  // From here on it is treated like one of three.js' own lights: those count their steps with the first one included, and are not mirrored.
  (t.mipmaps as unknown[]).push(null); Object.assign(t, { isRenderTargetTexture: true });   // (its type calls this read-only from three.js 0.188 on)
  return t;
}
