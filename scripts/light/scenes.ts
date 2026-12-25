import {
  BoxGeometry, Color, CubeTexture, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, WebGLRenderer, WebGLRenderTarget,
  type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { lightFrom } from '../../src/apt/light';

/** What shiny things reflect: in the rooms, and on the desk of the opening film (a window, a wall, a warm ceiling). */
function desk() {
  const s = new Scene(); s.background = new Color('#0a0b0e');
  const lamp = (k: number, x: number, y: number, z: number, w: number, h: number) => { const o = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(k * 1.08, k * 0.94, k * 0.8), side: DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
  lamp(7, 0, 7, 1, 8, 3); lamp(4.5, -8, 3, 1, 1.4, 6); lamp(3, 8, 3.5, -2, 1, 6); lamp(1.2, 0, 3, 9, 7, 2);
  return s;
}
const SCENES = { room: () => ({ scene: new RoomEnvironment(), blur: 0.04 }), desk: () => ({ scene: desk(), blur: 0.03 }) };
const gl = new WebGLRenderer(), GL = gl.getContext() as WebGL2RenderingContext;
GL.getExtension('EXT_color_buffer_float');

/** three.js' own blurred light, with a cube of `size` points a side. */
function make(which: keyof typeof SCENES, size: number) {
  const g = new PMREMGenerator(gl), { scene, blur } = SCENES[which]();
  (g as unknown as { _setSize(): void; _cubeSize: number })._setSize = function (this: { _cubeSize: number }) { this._cubeSize = size; };
  return g.fromScene(scene, blur);
}
/** Every side of every step, as numbers (red, green, blue, one). */
export function bake(which: keyof typeof SCENES, size: number): number[][][] {
  const t = make(which, size), tex = (gl.properties.get(t.texture) as { __webglTexture: WebGLTexture }).__webglTexture, fb = GL.createFramebuffer(); GL.bindFramebuffer(GL.FRAMEBUFFER, fb);
  const steps: number[][][] = [];
  for (let s = size, lod = 0; s >= 8; s >>= 1, lod++) steps.push(Array.from({ length: 6 }, (_, face) => {
    GL.framebufferTexture2D(GL.FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.TEXTURE_CUBE_MAP_POSITIVE_X + face, tex, lod);
    const px = new Float32Array(s * s * 4); GL.readPixels(0, 0, s, s, GL.RGBA, GL.FLOAT, px); return [...px].map((v) => +v.toFixed(5));
  }));
  return steps;
}
/** How far apart pictures of shiny and matt balls are with the file and with three.js' own light: the average and the largest step (of 255). */
export function compare(which: keyof typeof SCENES, file: number[]) {
  const W = 1200, H = 420, to = new WebGLRenderTarget(W, H), cam = new PerspectiveCamera(30, W / H, 0.1, 50); cam.position.z = 9; gl.setSize(W, H);
  const s = new Scene();
  for (let i = 0; i < 14; i++) { const o = new Mesh(new SphereGeometry(0.55, 64, 48), new MeshStandardMaterial({ color: i > 6 ? '#8090a0' : '#ffffff', metalness: i > 6 ? 0 : 1, roughness: [0, 0.08, 0.16, 0.3, 0.5, 0.75, 1][i % 7] })); o.position.set((i % 7 - 3) * 1.25, i > 6 ? -0.65 : 0.65, 0); s.add(o); }
  const floor = new Mesh(new BoxGeometry(12, 0.1, 6), new MeshStandardMaterial({ color: '#6b4a32', roughness: 0.35, metalness: 0.1 })); floor.position.y = -1.35; s.add(floor);
  const shot = (env: Texture) => { s.environment = env; gl.setRenderTarget(to); gl.render(s, cam); const px = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(to, 0, 0, W, H, px); gl.setRenderTarget(null); return px; };
  const a = shot(make(which, 256).texture), t: CubeTexture = lightFrom(new Uint8Array(file).buffer, gl), b = shot(t); let sum = 0, max = 0, over = 0;
  const err = GL.getError();
  for (let i = 0; i < a.length; i++) if (i % 4 !== 3) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > max) max = d; if (d > 4) over++; }
  const draw = (px: Uint8Array) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d')!, im = q.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; q.putImageData(im, 0, 0); return c.toDataURL('image/png'); };
  return { mean: +(sum / (a.length * 0.75)).toFixed(3), max, over: +(over / (a.length * 0.75) * 100).toFixed(2), err, a: draw(a), b: draw(b) };
}
Object.assign(window, { bake, compare });
