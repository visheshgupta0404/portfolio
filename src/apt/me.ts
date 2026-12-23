import {
  type Bone, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, RepeatWrapping, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Material, type Texture,
} from 'three';
import type { Pose } from '../workshop/guide';
import { buildBones, Motion, type Bones, type MoveInput, type RigBones } from './motion';
import { CPU } from '../game/paint';
import { MODEL, takeModel } from './model';

/**
 * The host: a character inspired by the owner's general look (hair, brows, beard, outfit). Sculpted in code by
 * scripts/avatar/ and packed into one small file (public/models/me.bin). No photo is used.
 */
interface PartInfo { count: number; lo: number[]; k: number; p: number; n: number; tris: number; t: number; uv?: number; uvk?: number; c?: number; j?: number; w?: number; morphs?: Record<string, { k: number; o: number }> }
interface Rig extends RigBones { eye: { at: [number, number, number]; r: number }; head: [number, number, number]; headScale: number }

export class Parts {
  private constructor(private buf: ArrayBuffer, private base: number, private info: Record<string, PartInfo>, readonly rig: Rig) {}
  static async load(url: string): Promise<Parts> {
    const res = await takeModel(url);
    if (!res.ok) throw new Error(`avatar ${res.status}`);
    let buf = await res.arrayBuffer();
    const sig = new Uint8Array(buf, 0, 2);   // shipped squeezed to half its size; some servers unpack it on the way
    if (sig[0] === 0x1f && sig[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const len = new Uint32Array(buf, 0, 1)[0];
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as Rig & { parts: Record<string, PartInfo> };
    return new Parts(buf, 4 + len, head.parts, head);
  }
  /** Undoes the squeezing: neighbours are stored as differences, low bytes first and then high bytes, one part after another. */
  private wide(at: number, count: number, size: number): Uint16Array {
    const b = new Uint8Array(this.buf, this.base + at, count * size * 2), out = new Uint16Array(count * size), half = count * size;
    for (let c = 0; c < size; c++) for (let i = 0, v = 0, o = c * count; i < count; i++, o++) { v = (v + b[o] + b[half + o] * 256) & 65535; out[i * size + c] = v; }
    return out;
  }
  private rows<A extends Uint8Array | Int8Array>(a: A, count: number): A { const out = a.slice() as A; for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = a[c * count + i]; return out; }
  geometry(name: string): BufferGeometry {
    const i = this.info[name], b = this.base, g = new BufferGeometry(), n = i.count * 3;
    const q = this.wide(i.p, i.count, 3), pos = new Float32Array(n);
    for (let k = 0; k < n; k++) pos[k] = q[k] * i.k + i.lo[k % 3];
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(Float32Array.from(this.rows(new Int8Array(this.buf, b + i.n, n), i.count), (v) => v / 127), 3));
    g.setIndex(new BufferAttribute(this.wide(i.t, i.tris / 3, 3), 1));
    if (i.uv !== undefined) g.setAttribute('uv', new Float32BufferAttribute(Float32Array.from(new Int16Array(this.wide(i.uv, i.count, 2).buffer), (v) => v * i.uvk!), 2));
    if (i.c !== undefined) g.setAttribute('color', new BufferAttribute(this.rows(new Uint8Array(this.buf, b + i.c, n), i.count), 3, true));
    if (i.w !== undefined) {
      g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(this.buf, b + i.j!, i.count * 4), 4));
      g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(this.buf, b + i.w, i.count * 4), 4, true));
    }
    if (i.morphs) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = Object.entries(i.morphs).map(([key, m]) => { const a = new Float32BufferAttribute(Float32Array.from(new Int8Array(this.buf, b + m.o, n), (v) => v * m.k), 3); a.name = key; return a; });
    }
    return g;
  }
}

interface Face { blink(k: number): void; look(x: number, y: number): void; mouth(open: number): void; brows(up: number): void }

/** Brown eye drawn in code: fine fibres, a darker ring round the iris, a white that is never pure white. */
function eyeTexture(): CanvasTexture {
  const n = 512, m = n / 2, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', CPU)!, disc = (r: number, f: string | CanvasGradient) => { g.fillStyle = f; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.fill(); };
  const round = (r0: number, r1: number, ...stops: [number, string][]) => { const q = g.createRadialGradient(m, m, r0, m, m, r1); stops.forEach(([at, col]) => q.addColorStop(at, col)); return q; };
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = round(90, 256, [0, '#efe9e2'], [0.6, '#e6dad1'], [1, '#c99f92']); g.fillRect(0, 0, n, n);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const a = rnd() * Math.PI * 2; g.strokeStyle = `rgba(176,84,74,${0.05 + rnd() * 0.10})`; g.lineWidth = 0.8 + rnd(); g.beginPath(); g.moveTo(m + Math.cos(a) * 250, m + Math.sin(a) * 250); g.quadraticCurveTo(m + Math.cos(a + 0.1) * 210, m + Math.sin(a + 0.1) * 210, m + Math.cos(a + rnd() * 0.2) * (165 + rnd() * 30), m + Math.sin(a + rnd() * 0.2) * (165 + rnd() * 30)); g.stroke(); }
  const R = 126;
  disc(R + 7, round(R - 8, R + 7, [0, 'rgba(24,12,8,.95)'], [1, 'rgba(24,12,8,0)']));
  disc(R, round(40, R, [0, '#6b3a1c'], [0.45, '#5b3018'], [0.8, '#38190d'], [1, '#1c0c07']));
  for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2, r0 = 50 + rnd() * 14, r1 = 82 + rnd() * 36; g.strokeStyle = rnd() > 0.45 ? `rgba(196,128,66,${0.10 + rnd() * 0.24})` : `rgba(26,12,6,${0.10 + rnd() * 0.25})`; g.lineWidth = 0.8 + rnd() * 1.7; g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); g.lineTo(m + Math.cos(a + 0.03) * r1, m + Math.sin(a + 0.03) * r1); g.stroke(); }
  disc(56, round(46, 56, [0, '#070404'], [1, 'rgba(7,4,4,0)'])); disc(48, '#070404');
  const lid = g.createLinearGradient(0, 100, 0, 250); lid.addColorStop(0, 'rgba(30,14,10,.70)'); lid.addColorStop(1, 'rgba(30,14,10,0)'); g.fillStyle = lid; g.fillRect(0, 0, n, 250);   // the upper lid's shade
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
}

const NOISE = `
  float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float soft3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
/** Skin up close: pores, slight unevenness in colour, short stubble where the beard is painted, light glowing through the edges. Fades out with distance. */
function skinMaterial(): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, sheen: 0.18, sheenRoughness: 0.45, sheenColor: new Color('#ffb89c'), specularIntensity: 0.7 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float near = 1.0 - smoothstep(0.0004, 0.0016, length(fwidth(vRest)));
        float hairy = 1.0 - smoothstep(0.045, 0.12, diffuseColor.g);
        diffuseColor.rgb *= 0.95 + 0.10 * soft3(vRest * 55.0); diffuseColor.r *= 0.98 + 0.05 * soft3(vRest * 130.0 + 7.0);
        float hairs = soft3(vRest * vec3(1500.0, 620.0, 1500.0));
        diffuseColor.rgb *= mix(1.0, mix(1.7, 0.45, smoothstep(0.35, 0.62, hairs)), hairy * near);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor + 0.10 * (soft3(vRest * 240.0) - 0.5), 0.85, hairy);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (near > 0.0) { float b = soft3(vRest * 900.0) * 0.00016 + soft3(vRest * 380.0) * 0.00018; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(max(abs(det), 1e-12) * normal - near * (1.0 - hairy) * smoothstep(0.15, 0.45, dot(normal, normalize(vViewPosition))) * sign(det) * (dFdx(b) * r1 + dFdy(b) * r2)); }`)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(0.30, 0.07, 0.03) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5) * dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(0.6)) * (1.0 - hairy);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'skin'; return m;
}

/** The head: smooth painted skin, hair, brows, beard, and eyes that look around and blink. */
function buildHead(parts: Parts, dress: (g: BufferGeometry, m: Material) => Mesh, bone: Bone, boneAt: Vector3): Face {
  const { eye, head, headScale } = parts.rig, skinTone = skinMaterial(), group = new Group(); group.position.set(...head).sub(boneAt); group.scale.setScalar(headScale); bone.add(group);
  const add = (geo: BufferGeometry, m: Material, to: Object3D = group) => { const x = new Mesh(geo, m); x.castShadow = true; x.raycast = () => {}; to.add(x); return x; };
  const skin = dress(parts.geometry('skin'), skinTone);
  // Combed strands over a darker base, so the hair catches the light in fine lines. Their colours are stored four times brighter, to keep the dark tones apart.
  add(parts.geometry('hair'), new MeshStandardMaterial({ color: '#130c0a', roughness: 0.75 }));
  const hairs = new MeshStandardMaterial({ vertexColors: true, color: new Color(0.25, 0.25, 0.25), roughness: 0.46, side: DoubleSide });
  add(parts.geometry('strand'), hairs).castShadow = false;
  const brow = add(parts.geometry('brow'), hairs); brow.castShadow = false;
  add(parts.geometry('teeth'), new MeshPhysicalMaterial({ color: '#e9e2d6', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  const tongue = add(parts.geometry('tongue'), new MeshStandardMaterial({ color: '#c85f62', roughness: 0.45 }));

  const R = eye.r, ball = new SphereGeometry(R, 36, 28), at = ball.attributes.position, uv = ball.attributes.uv;
  for (let i = 0; i < at.count; i++) { const k = at.getZ(i) > 0 ? 0.5 : 5; uv.setXY(i, 0.5 + at.getX(i) / R * k, 0.5 + at.getY(i) / R * k); }   // the picture sits on the front
  const white = new MeshPhysicalMaterial({ map: eyeTexture(), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 }), lidSkin = new MeshStandardMaterial({ color: '#a8755a', roughness: 0.55 }), lash = new MeshStandardMaterial({ color: '#160d0b', roughness: 0.8 });
  const glint = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), cap = new SphereGeometry(R + 0.0011, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), rim = new TorusGeometry(R + 0.0011, 0.0009, 8, 48, Math.PI).rotateX(Math.PI / 2);
  const balls: Mesh[] = [], lids: Group[] = [];
  for (const s of [1, -1]) {
    const e = new Group(); e.position.set(eye.at[0] * s, eye.at[1], eye.at[2]); group.add(e);
    const b = add(ball, white, e); balls.push(b);
    for (const [x, y, r] of [[0.0032, 0.0034, 0.0011]] as const) { const d = new Mesh(new CircleGeometry(r, 20), glint); d.raycast = () => {}; d.position.set(x, y, Math.sqrt(R * R - x * x - y * y) + 0.0004); d.lookAt(d.position.clone().multiplyScalar(2)); e.add(d); }
    const lid = new Group(); lid.rotation.z = s * 0.07; e.add(lid); lids.push(lid);
    add(cap, lidSkin, lid); add(rim, lash, lid);
  }
  const browY = brow.position.y, jaws = [skin, tongue];
  const face: Face = {
    blink(k) { for (const l of lids) l.rotation.x = -0.36 + k * 0.72; },
    look(x, y) { for (const b of balls) b.rotation.set(-y, x, 0); },
    mouth(open) { for (const j of jaws) j.morphTargetInfluences![0] = open; },
    brows(up) { brow.position.y = browY + up * 0.0035; },
  };
  face.blink(0); return face;
}

/** Ribbed knit, one rib pair per tile, with tiny V stitches. */
function knitTexture(bump: boolean): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d', CPU)!;
  for (let x = 0; x < 64; x++) {
    const u = x / 64, wide = Math.sin(Math.min(1, u / 0.64) * Math.PI), thin = u > 0.64 ? Math.sin((u - 0.64) / 0.36 * Math.PI) * 0.55 : 0, h = Math.max(wide, thin) ** 0.6;
    for (let y = 0; y < 64; y++) {
      const v = ((y / 64 * 4 + Math.abs(((u * 4) % 1) - 0.5) * 1.2) % 1), st = 0.86 + 0.14 * Math.sin(v * Math.PI), k = bump ? h * 210 * st + 20 : (0.915 + 0.085 * h) * (0.98 + 0.02 * st) * 255;
      g.fillStyle = `rgb(${k | 0},${k | 0},${k | 0})`; g.fillRect(x, y, 1, 1);
    }
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 16; if (!bump) t.colorSpace = SRGBColorSpace; return t;
}
/** Washed denim: diagonal twill with worn threads. */
function denimTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d', CPU)!; let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const k = 214 + (((x + y) % 4) < 2 ? 12 : -8) + rnd() * 14; g.fillStyle = `rgb(${k | 0},${k | 0},${k | 0})`; g.fillRect(x, y, 1, 1); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
}

/** The whole character on a skeleton. `root` stands on the floor facing +Z; `apply` takes the tour's poses. */
export class Avatar {
  readonly root = new Group();
  readonly face: Face;
  private b: Bones;
  private motion: Motion;
  private nextBlink = 2; private blinkAt = -1; private gaze = { x: 0, y: 0 };

  static async load(url = MODEL): Promise<Avatar> { return new Avatar(await Parts.load(url)); }

  private constructor(parts: Parts) {
    const { root, map, list, rest, spread } = buildBones(parts.rig); this.b = map; this.root.add(root); spread();
    this.root.updateMatrixWorld(true);
    const skeleton = new Skeleton(list); this.motion = new Motion(map, rest);
    const dress = (geo: BufferGeometry, m: Material) => { const x = new SkinnedMesh(geo, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.raycast = () => {}; this.root.add(x); x.bind(skeleton); return x; };

    this.root.scale.setScalar(0.92);   // about 1.83 m to the top of the hair
    this.face = buildHead(parts, dress, this.b.head, rest.head);

    const knit = knitTexture(false), knitBump = knitTexture(true);
    const wool = new MeshPhysicalMaterial({ color: '#a7a8a0', map: knit, bumpMap: knitBump, bumpScale: 0.35, roughness: 0.95, vertexColors: true, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new Color('#dfe2da') });
    dress(parts.geometry('top'), wool);
    const flap = wool.clone(); flap.side = DoubleSide; dress(parts.geometry('collar'), flap);
    dress(parts.geometry('jeans'), new MeshStandardMaterial({ color: '#5a5d66', map: denimTexture(), vertexColors: true, roughness: 0.92 }));
    dress(parts.geometry('shoes'), new MeshStandardMaterial({ vertexColors: true, color: '#dcdad5', roughness: 0.62 })); dress(parts.geometry('laces'), new MeshStandardMaterial({ color: '#f1efe9', roughness: 0.9 }));
    dress(parts.geometry('soles'), new MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.7 }));
    dress(parts.geometry('hands'), skinMaterial());

    // Steel kada on the left wrist, watch on the right.
    const steel = new MeshStandardMaterial({ color: '#d9dbe0', metalness: 1, roughness: 0.22 }), dark = new MeshStandardMaterial({ color: '#14161c', metalness: 0.4, roughness: 0.25 });
    const put = (bone: string, g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.raycast = () => {}; this.b[bone].add(o); return o; };
    const kada = put('lEl2', new TorusGeometry(0.0345, 0.0030, 10, 40), steel, 0, -0.104, 0); kada.rotation.set(Math.PI / 2 + 0.16, 0.14, 0);
    const strap = put('rEl2', new TorusGeometry(0.0310, 0.0048, 8, 36), steel, 0, -0.100, 0); strap.rotation.x = Math.PI / 2; strap.scale.set(1, 1, 1.9);
    for (const [r, h, m] of [[0.0185, 0.009, steel], [0.0155, 0.0098, dark]] as [number, number, Material][]) { const w = put('rEl2', new CylinderGeometry(r, r, h, 28), m, -0.0335, -0.100, 0); w.rotation.z = Math.PI / 2; }
    // Zip pull
    const zip = put('chest', new BoxGeometry(0.006, 0.020, 0.003), steel, 0, 0.212, 0.142); zip.rotation.x = 0.12;
  }

  /** Even, neutral light of his own, so he looks natural in every room whatever colour its lamps are. */
  soften(room: Texture, amount: number) {
    this.root.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) { m.envMap = room; m.envMapIntensity = amount; m.needsUpdate = true; } });
  }

  /** One moment of life: the body follows what he is doing, the face follows the body. */
  update(p: Pose, m: MoveInput) {
    this.motion.update(p, m); this.live(m.t, m.talk, m.still);
  }

  /** Blinking, looking and talking. */
  private live(t: number, talk: number, still = false) {
    const f = this.face;
    if (still) { f.blink(0); f.mouth(0); f.look(0, 0); f.brows(0); return; }
    if (t > this.nextBlink) { this.blinkAt = t; this.nextBlink = t + 2.2 + ((t * 7.3) % 1) * 3.2; }
    const k = this.blinkAt < 0 ? 1 : (t - this.blinkAt) / 0.17; f.blink(k < 1 ? Math.sin(k * Math.PI) : 0);
    // Eyes: mostly on you, with a quick glance aside now and then.
    const n = Math.floor(t / 2.3), away = Math.sin(n * 12.9) > 0.45 ? 1 : 0; this.gaze.x += (away * Math.sin(n * 7.7) * 0.22 - this.gaze.x) * 0.25; this.gaze.y += (away * Math.sin(n * 3.1) * 0.10 - this.gaze.y) * 0.25; f.look(this.gaze.x + this.motion.gaze.x, this.gaze.y + this.motion.gaze.y);
    f.brows(talk * Math.max(0, Math.sin(t * 1.9)) * Math.max(0, Math.sin(t * 0.8)));
    // Speech: a few overlapping rhythms, with short rests between phrases.
    const say = talk * Math.max(0, Math.min(1, Math.sin(t * 1.1) * 2 + 1.2)), m = Math.sin(t * 13.1) * 0.5 + Math.sin(t * 8.3 + 1) * 0.35 + Math.sin(t * 21.7) * 0.15;
    f.mouth(say * Math.max(0, m + 0.15) * 0.9);
  }
}
