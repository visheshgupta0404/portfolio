import {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, RepeatWrapping, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Material,
} from 'three';
import type { Pose } from '../workshop/guide';

/**
 * The host: a cartoon character inspired by the owner (hair, brows, beard, outfit). Sculpted in code by
 * scripts/avatar/ and packed into one small file (public/models/me.bin). No photo is used.
 */
interface PartInfo { count: number; lo: number[]; k: number; p: number; n: number; tris: number; t: number; uv?: number; uvk?: number; c?: number; j?: number; w?: number; morphs?: Record<string, { k: number; o: number }> }
interface Rig { bones: [string, string | null, [number, number, number]][]; armRest: number; eye: { at: [number, number, number]; r: number }; head: [number, number, number]; headScale: number }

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
    if (i.morphs) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = Object.entries(i.morphs).map(([key, m]) => { const a = new Float32BufferAttribute(Float32Array.from(new Int8Array(this.buf, b + m.o, n), (v) => v * m.k), 3); a.name = key; return a; });
    }
    return g;
  }
}

interface Face { blink(k: number): void; look(x: number, y: number): void; mouth(open: number): void; brows(up: number): void }

/** Big brown cartoon eye, drawn in code. */
function eyeTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!, disc = (r: number, f: string | CanvasGradient) => { g.fillStyle = f; g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = '#f7f3ee'; g.fillRect(0, 0, 256, 256);
  disc(65, '#1d0f0a');
  const iris = g.createLinearGradient(0, 66, 0, 190); iris.addColorStop(0, '#2c150c'); iris.addColorStop(0.55, '#5a2f18'); iris.addColorStop(1, '#a5652f');
  disc(59, iris); disc(31, '#0a0505');
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/** The head: smooth painted skin, hair, brows, beard, and eyes that look around and blink. */
function buildHead(parts: Parts, dress: (g: BufferGeometry, m: Material) => Mesh, bone: Bone, boneAt: Vector3): Face {
  const { eye, head, headScale } = parts.rig, group = new Group(); group.position.set(...head).sub(boneAt); group.scale.setScalar(headScale); bone.add(group);
  const add = (geo: BufferGeometry, m: Material, to: Object3D = group) => { const x = new Mesh(geo, m); x.castShadow = true; x.raycast = () => {}; to.add(x); return x; };
  const skin = dress(parts.geometry('skin'), new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new Color('#ff9d78') }));
  const dark = new MeshPhysicalMaterial({ color: '#1c1311', roughness: 0.6, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new Color('#6b4a3c') });
  add(parts.geometry('hair'), dark);
  const brow = add(parts.geometry('brow'), new MeshStandardMaterial({ color: '#1a110f', roughness: 0.8 }));
  add(parts.geometry('teeth'), new MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.3 }));
  const tongue = add(parts.geometry('tongue'), new MeshStandardMaterial({ color: '#c85f62', roughness: 0.45 }));

  const R = eye.r, ball = new SphereGeometry(R, 36, 28), at = ball.attributes.position, uv = ball.attributes.uv;
  for (let i = 0; i < at.count; i++) { const k = at.getZ(i) > 0 ? 0.5 : 5; uv.setXY(i, 0.5 + at.getX(i) / R * k, 0.5 + at.getY(i) / R * k); }   // the picture sits on the front
  const white = new MeshPhysicalMaterial({ map: eyeTexture(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }), lidSkin = new MeshStandardMaterial({ color: '#a96d49', roughness: 0.6 }), lash = new MeshStandardMaterial({ color: '#160d0b', roughness: 0.8 });
  const glint = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), cap = new SphereGeometry(R + 0.0011, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), rim = new TorusGeometry(R + 0.0010, 0.0013, 8, 48, Math.PI).rotateX(Math.PI / 2);
  const balls: Mesh[] = [], lids: Group[] = [];
  for (const s of [1, -1]) {
    const e = new Group(); e.position.set(eye.at[0] * s, eye.at[1], eye.at[2]); group.add(e);
    const b = add(ball, white, e); balls.push(b);
    for (const [x, y, r] of [[0.0052, 0.0062, 0.0030], [-0.0040, -0.0048, 0.0014]] as const) { const d = new Mesh(new CircleGeometry(r, 20), glint); d.raycast = () => {}; d.position.set(x, y, Math.sqrt(R * R - x * x - y * y) + 0.0004); d.lookAt(d.position.clone().multiplyScalar(2)); e.add(d); }
    const lid = new Group(); lid.rotation.z = s * 0.07; e.add(lid); lids.push(lid);
    add(cap, lidSkin, lid); add(rim, lash, lid);
  }
  const browY = brow.position.y, jaws = [skin, tongue];
  const face: Face = {
    blink(k) { for (const l of lids) l.rotation.x = -0.41 + k * 0.80; },
    look(x, y) { for (const b of balls) b.rotation.set(-y, x, 0); },
    mouth(open) { for (const j of jaws) j.morphTargetInfluences![0] = open; },
    brows(up) { brow.position.y = browY + up * 0.0035; },
  };
  face.blink(0); return face;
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
  private nextBlink = 2; private blinkAt = -1; private gaze = { x: 0, y: 0 };

  static async load(url = '/models/me.bin'): Promise<Avatar> { return new Avatar(await Parts.load(url)); }

  private constructor(parts: Parts) {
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

    this.root.scale.setScalar(0.92);   // about 1.83 m to the top of the hair
    this.face = buildHead(parts, dress, this.b.head, rest.head);

    const knit = knitTexture(false), knitBump = knitTexture(true);
    const wool = new MeshPhysicalMaterial({ color: '#a7a8a0', map: knit, bumpMap: knitBump, bumpScale: 1.4, roughness: 0.95, vertexColors: true, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new Color('#dfe2da') });
    dress(parts.geometry('top'), wool);
    const flap = wool.clone(); flap.vertexColors = false; flap.side = DoubleSide; dress(parts.geometry('collar'), flap);
    dress(parts.geometry('jeans'), new MeshStandardMaterial({ color: '#5a5d66', map: denimTexture(), vertexColors: true, roughness: 0.92 }));
    dress(parts.geometry('shoes'), new MeshStandardMaterial({ color: '#e9e7e2', roughness: 0.6 }));
    dress(parts.geometry('soles'), new MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.7 }));
    dress(parts.geometry('hands'), new MeshPhysicalMaterial({ color: '#ba7a52', roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new Color('#ff9d78') }));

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
    if (still) { f.blink(0); f.mouth(0); f.look(0, 0); f.brows(0); return; }
    this.b.chest.rotation.x += Math.sin(t * 1.6) * 0.008;
    this.b.head.rotation.z = Math.sin(t * 0.7) * 0.018;
    if (t > this.nextBlink) { this.blinkAt = t; this.nextBlink = t + 2.2 + ((t * 7.3) % 1) * 3.2; }
    const k = this.blinkAt < 0 ? 1 : (t - this.blinkAt) / 0.17; f.blink(k < 1 ? Math.sin(k * Math.PI) : 0);
    // Eyes: mostly on you, with a quick glance aside now and then.
    const n = Math.floor(t / 2.3), away = Math.sin(n * 12.9) > 0.45 ? 1 : 0; this.gaze.x += (away * Math.sin(n * 7.7) * 0.22 - this.gaze.x) * 0.25; this.gaze.y += (away * Math.sin(n * 3.1) * 0.10 - this.gaze.y) * 0.25; f.look(this.gaze.x, this.gaze.y);
    f.brows(talk * Math.max(0, Math.sin(t * 1.9)) * Math.max(0, Math.sin(t * 0.8)));
    // Speech: a few overlapping rhythms, with short rests between phrases.
    const say = talk * Math.max(0, Math.min(1, Math.sin(t * 1.1) * 2 + 1.2)), m = Math.sin(t * 13.1) * 0.5 + Math.sin(t * 8.3 + 1) * 0.35 + Math.sin(t * 21.7) * 0.15;
    f.mouth(say * Math.max(0, m + 0.15) * 0.9);
  }
}
