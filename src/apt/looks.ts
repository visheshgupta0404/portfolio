import { CanvasTexture, Color, MeshPhysicalMaterial, type MeshStandardMaterial, RepeatWrapping, ShaderChunk, SRGBColorSpace, Vector3, type WebGLProgramParametersWithUniforms } from 'three';
import { CPU } from '../game/paint';

/** What he is made of: skin, eyes, teeth and cloth, all drawn in code. */

/** A light behind him in the colour of the room. It costs a few sums per pixel instead of one more lamp in the scene. `from` is where it stands, seen from the camera; `own` is how much of it even a black surface throws back. */
export interface Rim { color: { value: Color }; from: { value: Vector3 } }
export const makeRim = (): Rim => ({ color: { value: new Color(0, 0, 0) }, from: { value: new Vector3(0, 0.6, -0.4).normalize() } });
export function edged<M extends MeshStandardMaterial>(m: M, rim: Rim, name: string, own: number, more?: (s: WebGLProgramParametersWithUniforms) => void): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = rim.color; s.uniforms.uRimFrom = rim.from; more?.(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim, uRimFrom;')
      .replace('#include <opaque_fragment>', `outgoingLight += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6) * smoothstep(-0.25, 0.8, dot(normal, uRimFrom)) * (${own.toFixed(2)} + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => name; return m;
}

/** Dark brown eye drawn in code: fine fibres, a darker ring round the iris, a white that is never pure white. */
export function eyeTexture(): CanvasTexture {
  const n = 512, m = n / 2, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', CPU)!, disc = (r: number, f: string | CanvasGradient) => { g.fillStyle = f; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.fill(); };
  const round = (r0: number, r1: number, ...stops: [number, string][]) => { const q = g.createRadialGradient(m, m, r0, m, m, r1); stops.forEach(([at, col]) => q.addColorStop(at, col)); return q; };
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = round(90, 256, [0, '#efe9e2'], [0.6, '#e6dad1'], [1, '#c99f92']); g.fillRect(0, 0, n, n);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI * 2; g.strokeStyle = `rgba(176,84,74,${0.05 + rnd() * 0.10})`; g.lineWidth = 0.8 + rnd(); g.beginPath(); g.moveTo(m + Math.cos(a) * 250, m + Math.sin(a) * 250); g.quadraticCurveTo(m + Math.cos(a + 0.1) * 210, m + Math.sin(a + 0.1) * 210, m + Math.cos(a + rnd() * 0.2) * (165 + rnd() * 30), m + Math.sin(a + rnd() * 0.2) * (165 + rnd() * 30)); g.stroke(); }
  const R = 126; g.save(); g.translate(m, m); g.scale(0.80, 0.80); g.translate(-m, -m);   // the iris
  disc(R + 7, round(R - 8, R + 7, [0, 'rgba(24,12,8,.95)'], [1, 'rgba(24,12,8,0)']));
  disc(R, round(40, R, [0, '#4d2915'], [0.45, '#3f2010'], [0.8, '#26110a'], [1, '#120805']));
  for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2, r0 = 50 + rnd() * 14, r1 = 82 + rnd() * 36; g.strokeStyle = rnd() > 0.45 ? `rgba(170,104,54,${0.08 + rnd() * 0.20})` : `rgba(26,12,6,${0.10 + rnd() * 0.25})`; g.lineWidth = 0.8 + rnd() * 1.7; g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); g.lineTo(m + Math.cos(a + 0.03) * r1, m + Math.sin(a + 0.03) * r1); g.stroke(); }
  disc(56, round(46, 56, [0, '#070404'], [1, 'rgba(7,4,4,0)'])); disc(48, '#070404'); g.restore();
  const lid = g.createLinearGradient(0, 100, 0, 250); lid.addColorStop(0, 'rgba(30,14,10,.70)'); lid.addColorStop(1, 'rgba(30,14,10,0)'); g.fillStyle = lid; g.fillRect(0, 0, n, 250);   // the upper lid's shade
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
}

const NOISE = `
  float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float soft3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
/** Skin lets light in: it reaches a little round the edge of the shadow, red the furthest. Without this, a face looks like painted wood. */
const BARE = 'vec3 irradiance = dotNL * directLight.color;';
export const SOFT = ShaderChunk.lights_physical_pars_fragment.replace(BARE, `${BARE}
	vec3 seeps = saturate((vec3(dot(geometryNormal, directLight.direction)) + vec3(0.32, 0.14, 0.09)) / vec3(1.32, 1.14, 1.09)) - dotNL;
	reflectedLight.directDiffuse += max(seeps, 0.0) * 0.50 * directLight.color * BRDF_Lambert(material.diffuseContribution);`);

/** Skin up close: pores, slight unevenness in colour, short stubble where the beard is painted, light glowing through the edges. Fades out with distance. */
export function skinMaterial(rim: Rim): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.54, sheen: 0.12, sheenRoughness: 0.5, sheenColor: new Color('#ff9f7c'), specularIntensity: 0.62 });
  return edged(m, rim, 'skin', 0, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;${NOISE}`).replace('#include <lights_physical_pars_fragment>', SOFT)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float near = 1.0 - smoothstep(0.0004, 0.0016, length(fwidth(vRest)));
        float hairy = 1.0 - smoothstep(0.045, 0.12, diffuseColor.g);
        diffuseColor.rgb *= 0.95 + 0.10 * soft3(vRest * 55.0); diffuseColor.r *= 0.98 + 0.05 * soft3(vRest * 130.0 + 7.0);
        float hairs = max(soft3(vRest * vec3(3400.0, 900.0, 3400.0) + vRest.yxy * 500.0), soft3(vRest * vec3(3900.0, 1100.0, 3900.0) - vRest.yxy * 700.0 + 9.0));
        diffuseColor.rgb *= mix(1.0, mix(1.75, 0.50, smoothstep(0.45, 0.72, hairs)), hairy * near);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor + 0.10 * (soft3(vRest * 240.0) - 0.5), 0.85, hairy);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (near > 0.0) { float b = soft3(vRest * 900.0) * 0.00016 + soft3(vRest * 380.0) * 0.00018; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(max(abs(det), 1e-12) * normal - near * (1.0 - hairy) * smoothstep(0.15, 0.45, dot(normal, normalize(vViewPosition))) * sign(det) * (dFdx(b) * r1 + dFdy(b) * r2)); }`)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(0.22, 0.07, 0.035) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5) * dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(0.6)) * (1.0 - hairy);
        #include <opaque_fragment>`);
  });
}

/** Teeth, seen from the front: rounded at the corners, a fine shadow between them, darker towards the back. */
export function teethTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d', CPU)!;
  g.fillStyle = '#6d5a50'; g.fillRect(0, 0, 512, 128);
  let x = 256; for (const [k, w] of [44, 36, 38, 34, 32, 30, 28].entries()) {   // from the middle outwards, the same on both sides
    for (const at of [x, 512 - x - w]) { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#d9c9b8'); q.addColorStop(0.35, '#efe7db'); q.addColorStop(1, '#e6dccd'); g.fillStyle = q; g.globalAlpha = 1 - k * 0.075; g.beginPath(); g.roundRect(at + 0.8, -20, w - 1.6, 144, 9); g.fill(); }
    x += w;
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Ribbed knit, one rib pair per tile: a raised column of V stitches and a sunken one between. */
export function knitTexture(bump: boolean): CanvasTexture {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', CPU)!, px = g.createImageData(n, n);
  /** Height of the wool: two slanting strands that meet in a V, four stitches high. */
  const stitch = (u: number, v: number) => { const x = Math.abs(u - 0.5) * 2, s = ((v * 4 + x * 0.85) % 1 + 1) % 1; return Math.sin(s * Math.PI) ** 0.7 * (0.55 + 0.45 * Math.sin(Math.min(1, (1 - x) * 3 + 0.12) * Math.PI / 2)) * (0.62 + 0.38 * Math.min(1, x * 5)); };
  for (let x = 0; x < n; x++) {
    const u = x / n, front = u < 0.64, w = front ? u / 0.64 : (u - 0.64) / 0.36, round = Math.sin(w * Math.PI) ** 0.6;
    for (let y = 0; y < n; y++) {
      const st = front ? stitch(w, y / n) : 0.55 * Math.abs(Math.sin((y / n) * Math.PI * 8)) ** 0.8, h = round * (front ? 0.50 + 0.50 * st : 0.16 + 0.26 * st), k = bump ? 18 + h * 230 : (0.80 + 0.20 * Math.min(1, h * 1.25)) * 255;
      px.data.set([k, k, k, 255], (y * n + x) * 4);
    }
  }
  g.putImageData(px, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 16; if (!bump) t.colorSpace = SRGBColorSpace; return t;
}
/** Washed denim: diagonal twill with worn threads. */
export function denimTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d', CPU)!, px = g.createImageData(128, 128); let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const k = 214 + (((x + y) % 4) < 2 ? 12 : -8) + rnd() * 14; px.data.set([k, k, k, 255], (y * 128 + x) * 4); }
  g.putImageData(px, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
}
