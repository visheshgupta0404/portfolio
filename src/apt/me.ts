import {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, Skeleton, SkinnedMesh, SRGBColorSpace, Texture, TextureLoader, TorusGeometry, Vector2, Vector3, Vector4, type Material,
} from 'three';
import type { Pose } from '../workshop/guide';

/**
 * The owner's character. The head is their own 3D bust, reshaped to measurements of their portrait by
 * scripts/avatar/ and packed with the sculpted body into one small file (public/models/me.bin).
 */
interface PartInfo { count: number; lo: number[]; k: number; p: number; n: number; tris: number; t: number; uv?: number; uvk?: number; c?: number; j?: number; w?: number; fuv?: number; pw?: number; morphs?: Record<string, { k: number; o: number }> }
interface Rig { bones: [string, string | null, [number, number, number]][]; armRest: number; blink: { size: [number, number]; eyes: { c: number[]; ax: number[]; hw: number; up: number[]; low: number[] }[] }; head: [number, number, number]; headScale: [number, number, number] }

export class Parts {
  private constructor(private buf: ArrayBuffer, private base: number, private info: Record<string, PartInfo>, readonly rig: Rig) {}
  static async load(url: string): Promise<Parts> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`avatar ${res.status}`);
    let buf = await res.arrayBuffer();
    const sig = new Uint8Array(buf, 0, 2);   // shipped squeezed to half its size; some servers unpack it on the way
    if (sig[0] === 0x1f && sig[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const len = new Uint32Array(buf, 0, 1)[0];
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as Rig & { parts: Record<string, PartInfo> };
    return new Parts(buf, 4 + len, head.parts, head);
  }
  geometry(name: string): BufferGeometry {
    const i = this.info[name], b = this.base, g = new BufferGeometry(), n = i.count * 3;
    const q = new Uint16Array(this.buf, b + i.p, n), pos = new Float32Array(n);
    for (let k = 0; k < n; k++) pos[k] = q[k] * i.k + i.lo[k % 3];
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(Float32Array.from(new Int8Array(this.buf, b + i.n, n), (v) => v / 127), 3));
    g.setIndex(new BufferAttribute(new Uint16Array(this.buf, b + i.t, i.tris), 1));
    if (i.uv !== undefined) g.setAttribute('uv', new Float32BufferAttribute(Float32Array.from(new Int16Array(this.buf, b + i.uv, i.count * 2), (v) => v * i.uvk!), 2));
    if (i.c !== undefined) g.setAttribute('color', new BufferAttribute(new Uint8Array(this.buf, b + i.c, n), 3, true));
    if (i.w !== undefined) {
      g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(this.buf, b + i.j!, i.count * 4), 4));
      g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(this.buf, b + i.w, i.count * 4), 4, true));
    }
    if (i.fuv !== undefined) g.setAttribute('faceUv', new Float32BufferAttribute(Float32Array.from(new Int16Array(this.buf, b + i.fuv, i.count * 2), (v) => v / 8191), 2));
    if (i.pw !== undefined) g.setAttribute('faceMix', new BufferAttribute(new Uint8Array(this.buf, b + i.pw, i.count), 1, true));
    if (i.morphs) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = Object.entries(i.morphs).map(([key, m]) => { const a = new Float32BufferAttribute(Float32Array.from(new Int8Array(this.buf, b + m.o, n), (v) => v * m.k), 3); a.name = key; return a; });
    }
    return g;
  }
}

interface Face { blink(k: number): void; mouth(open: number): void }

/** The head: a scan-like texture all round, the portrait on the front of the face, and eyelids that close in the picture. */
function buildHead(parts: Parts, [skin, photo]: Texture[], dress: (g: BufferGeometry, m: Material) => Mesh): Face {
  const { size, eyes } = parts.rig.blink, blink = { value: 0 };
  const m = new MeshStandardMaterial({ map: skin, roughness: 0.68 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      faceMap: { value: photo }, faceSize: { value: new Vector2(...size) }, uBlink: blink,
      eyeAt: { value: eyes.map((e) => new Vector4(e.c[0], e.c[1], e.ax[0], e.ax[1])) }, eyeW: { value: eyes.map((e) => e.hw) },
      eyeUp: { value: eyes.flatMap((e) => e.up) }, eyeLow: { value: eyes.flatMap((e) => e.low) },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 faceUv; attribute float faceMix; varying vec2 vFace; varying float vMix;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvFace = faceUv; vMix = faceMix;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D faceMap; uniform vec2 faceSize; uniform float uBlink; uniform vec4 eyeAt[2]; uniform float eyeW[2]; uniform float eyeUp[10]; uniform float eyeLow[10];
varying vec2 vFace; varying float vMix;
float curve(float t, int e, bool up) { float r = 0.0, p = 1.0; for (int i = 0; i < 5; i++) { r += p * (up ? eyeUp[e * 5 + i] : eyeLow[e * 5 + i]); p *= t; } return r; }
vec3 facePicture() {
  vec2 q = vec2(vFace.x, 1.0 - vFace.y) * faceSize; vec3 c = texture2D(faceMap, vFace).rgb;
  if (uBlink > 0.01) for (int e = 0; e < 2; e++) {
    vec2 ax = eyeAt[e].zw, d = (q - eyeAt[e].xy) / eyeW[e]; float t = dot(d, ax), y = dot(d, vec2(-ax.y, ax.x));
    if (abs(t) > 1.02) continue;
    float u = curve(t, e, true) - 0.05, l = curve(t, e, false) + 0.03, edge = mix(u, l, uBlink);
    if (y > u && y < edge) { // skin from just above the eye is drawn down over it
      float yy = u - 0.04 - (y - u) * 0.30; vec2 w = eyeAt[e].xy + (ax * t + vec2(-ax.y, ax.x) * yy) * eyeW[e]; vec3 lid = texture2D(faceMap, vec2(w.x / faceSize.x, 1.0 - w.y / faceSize.y)).rgb;
      c = mix(lid, vec3(0.012, 0.007, 0.005), smoothstep(0.10, 0.02, edge - y) * smoothstep(1.02, 0.8, abs(t)));
    }
  }
  return c;
}`).replace('#include <map_fragment>', '#include <map_fragment>\nif (vMix > 0.004) diffuseColor.rgb = mix(diffuseColor.rgb, facePicture(), vMix);');
  };
  const head = dress(parts.geometry('head'), m);
  dress(parts.geometry('neck'), new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }));
  return { blink(k) { blink.value = k; }, mouth(open) { head.morphTargetInfluences![0] = open; } };
}

/** Ribbed knit, one rib pair per tile, with tiny V stitches. */
function knitTexture(bump: boolean): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  for (let x = 0; x < 64; x++) {
    const u = x / 64, wide = Math.sin(Math.min(1, u / 0.64) * Math.PI), thin = u > 0.64 ? Math.sin((u - 0.64) / 0.36 * Math.PI) * 0.55 : 0, h = Math.max(wide, thin) ** 0.6;
    for (let y = 0; y < 64; y++) {
      const v = ((y / 64 * 4 + Math.abs(((u * 4) % 1) - 0.5) * 1.2) % 1), st = 0.86 + 0.14 * Math.sin(v * Math.PI), k = bump ? h * 210 * st + 20 : (0.80 + 0.20 * h) * (0.95 + 0.05 * st) * 255;
      g.fillStyle = `rgb(${k | 0},${k | 0},${k | 0})`; g.fillRect(x, y, 1, 1);
    }
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (!bump) t.colorSpace = SRGBColorSpace; return t;
}
/** Washed denim: diagonal twill with worn threads. */
function denimTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!; let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const k = 196 + (((x + y) % 4) < 2 ? 26 : -16) + rnd() * 34; g.fillStyle = `rgb(${k | 0},${k | 0},${k | 0})`; g.fillRect(x, y, 1, 1); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/** The whole character on a skeleton. `root` stands on the floor facing +Z; `apply` takes the tour's poses. */
export class Avatar {
  readonly root = new Group();
  readonly face: Face;
  private b: Record<string, Bone> = {};
  private nextBlink = 2; private blinkAt = -1;

  /** Everything arrives before the character exists, so it never shows half-dressed. */
  static async load(dir = '/models/'): Promise<Avatar> {
    const tl = new TextureLoader(), pic = async (url: string) => { const t = await tl.loadAsync(url); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
    const [parts, ...pics] = await Promise.all([Parts.load(`${dir}me.bin`), pic(`${dir}head.webp`), pic(`${dir}face.webp`)]);
    return new Avatar(parts, pics);
  }

  private constructor(parts: Parts, readonly pictures: Texture[]) {
    const rig = parts.rig, rest: Record<string, Vector3> = {}, list: Bone[] = [], side = (n: string) => (n[0] === 'l' ? 1 : -1), Z = new Vector3(0, 0, 1);
    const inArm = (n: string) => /^[lr](Sh|El|Hand|Idx2?|Fin2?|Thumb)$/.test(n);
    for (const [name, parent, at] of rig.bones) {
      const bone = new Bone(); bone.name = name; rest[name] = new Vector3(...at); list.push(bone); this.b[name] = bone;
      if (!parent) { bone.position.copy(rest[name]); this.root.add(bone); continue; }
      bone.position.copy(rest[name]).sub(rest[parent]);
      if (inArm(parent)) bone.position.applyAxisAngle(Z, -rig.armRest * side(name));
      this.b[parent].add(bone);
    }
    this.b.lSh.rotation.z = rig.armRest; this.b.rSh.rotation.z = -rig.armRest;
    this.root.updateMatrixWorld(true);
    const skeleton = new Skeleton(list);
    const dress = (geo: BufferGeometry, m: Material) => { const x = new SkinnedMesh(geo, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.raycast = () => {}; this.root.add(x); x.bind(skeleton); return x; };

    this.face = buildHead(parts, pictures, dress);

    const knit = knitTexture(false), knitBump = knitTexture(true);
    const wool = new MeshPhysicalMaterial({ color: '#a7a8a0', map: knit, bumpMap: knitBump, bumpScale: 1.4, roughness: 0.95, vertexColors: true, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new Color('#dfe2da') });
    dress(parts.geometry('top'), wool);
    const flap = wool.clone(); flap.vertexColors = false; flap.side = DoubleSide; dress(parts.geometry('collar'), flap);
    dress(parts.geometry('jeans'), new MeshStandardMaterial({ color: '#5a5d66', map: denimTexture(), vertexColors: true, roughness: 0.92 }));
    dress(parts.geometry('shoes'), new MeshStandardMaterial({ color: '#e9e7e2', roughness: 0.6 }));
    dress(parts.geometry('soles'), new MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.7 }));
    dress(parts.geometry('hands'), new MeshPhysicalMaterial({ color: '#b0754f', roughness: 0.6, sheen: 0.1, sheenColor: new Color('#ff9a7a') }));

    // Steel kada on the left wrist, watch on the right, as in the owner's video.
    const steel = new MeshStandardMaterial({ color: '#d9dbe0', metalness: 1, roughness: 0.22 }), dark = new MeshStandardMaterial({ color: '#14161c', metalness: 0.4, roughness: 0.25 });
    const put = (bone: string, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.raycast = () => {}; this.b[bone].add(o); return o; };
    const kada = put('lHand', new TorusGeometry(0.0335, 0.0030, 10, 40), steel, 0, 0.002, 0); kada.rotation.set(Math.PI / 2 + 0.16, 0.14, 0);
    const strap = put('rHand', new TorusGeometry(0.0300, 0.0048, 8, 36), steel, 0, 0.004, 0); strap.rotation.x = Math.PI / 2; strap.scale.set(1, 1, 1.9);
    for (const [r, h, m] of [[0.0185, 0.009, steel], [0.0155, 0.0098, dark]] as [number, number, Material][]) { const w = put('rHand', new CylinderGeometry(r, r, h, 28), m, -0.0325, 0.004, 0); w.rotation.z = Math.PI / 2; }
    // Zip pull
    const zip = put('chest', new BoxGeometry(0.006, 0.020, 0.003), steel, 0, 0.212, 0.150); zip.rotation.x = 0.12;
  }

  apply(p: Pose) {
    const b = this.b;
    b.pelvis.position.y = p.pelvisY;
    b.chest.rotation.x = p.spine; b.head.rotation.set(p.headX, p.headY, 0);
    b.lSh.rotation.set(p.lShX, 0, p.lShZ + 0.05); b.rSh.rotation.set(p.rShX, 0, p.rShZ - 0.05);
    b.lEl.rotation.set(p.lEl, p.lTw * 0.45, 0); b.rEl.rotation.set(p.rEl, p.rTw * 0.45, p.rElZ);
    b.lHand.rotation.y = p.lTw * 0.55; b.rHand.rotation.y = p.rTw * 0.55;
    for (const s of ['l', 'r'] as const) {
      const k = s === 'l' ? -1 : 1, pt = s === 'r' ? p.point : 0, c = p.curl + (1.25 - p.curl) * pt, i = p.curl - (p.curl + 0.12) * pt;
      b[`${s}Fin`].rotation.z = k * c; b[`${s}Fin2`].rotation.z = k * c * 1.1; b[`${s}Idx`].rotation.z = k * i; b[`${s}Idx2`].rotation.z = k * (i * 1.1 - 0.35 * pt);
      b[`${s}Thumb`].rotation.z = k * (p.curl * 0.3 + pt * 0.4);
    }
    b.lHip.rotation.x = p.lHip; b.rHip.rotation.x = p.rHip; b.lKnee.rotation.x = p.lKnee; b.rKnee.rotation.x = p.rKnee;
    b.lFoot.rotation.x = -(p.lHip + p.lKnee) * 0.85; b.rFoot.rotation.x = -(p.rHip + p.rKnee) * 0.85;
  }

  /** Breathing, blinking and talking. */
  live(t: number, talk: number, still = false) {
    const f = this.face;
    if (still) { f.blink(0); f.mouth(0); return; }
    this.b.chest.rotation.x += Math.sin(t * 1.6) * 0.008;
    this.b.head.rotation.z = Math.sin(t * 0.7) * 0.018;
    if (t > this.nextBlink) { this.blinkAt = t; this.nextBlink = t + 2.2 + ((t * 7.3) % 1) * 3.2; }
    const k = this.blinkAt < 0 ? 1 : (t - this.blinkAt) / 0.17; f.blink(k < 1 ? Math.sin(k * Math.PI) : 0);
    // Speech: a few overlapping rhythms, with short rests between phrases.
    const say = talk * Math.max(0, Math.min(1, Math.sin(t * 1.1) * 2 + 1.2)), m = Math.sin(t * 13.1) * 0.5 + Math.sin(t * 8.3 + 1) * 0.35 + Math.sin(t * 21.7) * 0.15;
    f.mouth(say * Math.max(0, m + 0.15) * 0.9);
  }
}
