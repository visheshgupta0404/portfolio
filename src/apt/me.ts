import {
  type Bone, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Material, type Texture,
} from 'three';
import type { Pose } from '../workshop/guide';
import { CPU } from '../game/paint';
import { FaceLife, type FaceState, type Mouth } from './face';
import { denimTexture, edged, eyeTexture, knitTexture, makeRim, type Rim, skinMaterial, teethTexture } from './looks';
import { buildBones, Motion, type Bones, type MoveInput } from './motion';
import { takeModel } from './model';
import type { Model } from './unpack';

/**
 * The host: a character inspired by the owner's general look (hair, brows, beard, outfit). Sculpted in code by
 * scripts/avatar/ and packed into one small file (models/me.bin). No photo is used.
 */
export class Parts {
  constructor(private model: Model) {}
  get rig() { return this.model.rig; }
  geometry(name: string): BufferGeometry {
    const s = this.model.shapes[name], g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(s.position, 3)); g.setAttribute('normal', new BufferAttribute(s.normal, 3)); g.setIndex(new BufferAttribute(s.index, 1));
    if (s.uv) g.setAttribute('uv', new BufferAttribute(s.uv, 2));
    if (s.color) g.setAttribute('color', new BufferAttribute(s.color, 3, true));
    if (s.skinIndex) { g.setAttribute('skinIndex', new BufferAttribute(s.skinIndex, 4)); g.setAttribute('skinWeight', new BufferAttribute(s.skinWeight!, 4, true)); }
    if (s.morphs) { g.morphTargetsRelative = true; g.morphAttributes.position = Object.entries(s.morphs).map(([key, m]) => { const a = new BufferAttribute(m, 3); a.name = key; return a; }); }
    return g;
  }
}

interface Face { apply(s: FaceState): void }
/** What he reacts to, besides what he is told to do. */
export interface LiveInput extends MoveInput { hover?: boolean; joy?: number; voice?: Mouth | null }

/** The head: smooth painted skin, hair, brows, beard, eyes that look around and blink, and a mouth that can talk and smile. */
function buildHead(parts: Parts, dress: (g: BufferGeometry, m: Material) => Mesh, bone: Bone, boneAt: Vector3, back: Rim): Face {
  const { eye, head, headScale } = parts.rig, skinTone = skinMaterial(back), group = new Group(); group.position.set(...head).sub(boneAt); group.scale.setScalar(headScale); bone.add(group);
  const add = (geo: BufferGeometry, m: Material, to: Object3D = group) => { const x = new Mesh(geo, m); x.castShadow = true; x.raycast = () => {}; to.add(x); return x; };
  const skin = dress(parts.geometry('skin'), skinTone);
  // Combed strands over a darker base, so the hair catches the light in fine lines. Their colours are stored four times brighter, to keep the dark tones apart.
  add(parts.geometry('hair'), edged(new MeshStandardMaterial({ color: '#130c0a', roughness: 0.75 }), back, 'hair', 0.22));
  const hairs = edged(new MeshStandardMaterial({ vertexColors: true, color: new Color(0.25, 0.25, 0.25), roughness: 0.46, side: DoubleSide }), back, 'hair', 0.22);
  add(parts.geometry('strand'), hairs).castShadow = false;
  const brow = add(parts.geometry('brow'), hairs); brow.castShadow = false;
  add(parts.geometry('teeth'), new MeshPhysicalMaterial({ map: teethTexture(), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  const tongue = add(parts.geometry('tongue'), new MeshStandardMaterial({ color: '#c85f62', roughness: 0.45 }));

  const R = eye.r, ball = new SphereGeometry(R, 36, 28), at = ball.attributes.position, uv = ball.attributes.uv;
  for (let i = 0; i < at.count; i++) { const k = at.getZ(i) > 0 ? 0.5 : 5; uv.setXY(i, 0.5 + at.getX(i) / R * k, 0.5 + at.getY(i) / R * k); }   // the picture sits on the front
  const white = new MeshPhysicalMaterial({ map: eyeTexture(), color: '#ece7e2', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 }), lidSkin = new MeshStandardMaterial({ color: '#9d6a4c', roughness: 0.55 }), lash = new MeshStandardMaterial({ color: '#160d0b', roughness: 0.8 });
  const glint = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), glow = new MeshBasicMaterial({ color: '#8b7f86', toneMapped: false }), cap = new SphereGeometry(R + 0.0011, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), rim = new TorusGeometry(R + 0.0011, 0.0009, 8, 48, Math.PI).rotateX(Math.PI / 2);
  // The upper lashes: a dark line along the arched edge of the opening (the same curve as in toon.py).
  const edge = new CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1, x = u * 0.0176, y = x * 0.08 + 0.0078 * (1 - Math.abs(u) ** 2.2); return new Vector3(x, y, Math.sqrt((R + 0.0017) ** 2 - x * x - y * y)); })), line = new TubeGeometry(edge, 30, 0.00085, 6);
  const balls: Mesh[] = [], lids: Group[] = [], lashes: Mesh[] = [];
  for (const s of [1, -1]) {
    const e = new Group(); e.position.set(eye.at[0] * s, eye.at[1], eye.at[2]); group.add(e);
    const b = add(ball, white, e); balls.push(b);
    for (const [x, y, r] of [[0.0034, 0.0036, 0.0019], [-0.0036, -0.0034, 0.0009]] as const) { const d = new Mesh(new CircleGeometry(r, 20), y > 0 ? glint : glow); d.raycast = () => {}; d.position.set(x, y, Math.sqrt(R * R - x * x - y * y) + 0.0004); d.lookAt(d.position.clone().multiplyScalar(2)); e.add(d); }
    const lid = new Group(); lid.rotation.z = s * 0.07; e.add(lid); lids.push(lid);
    add(cap, lidSkin, lid); add(rim, lash, lid); const l = add(line, lash, e); l.scale.x = s; lashes.push(l);
  }
  const browY = brow.position.y, SHAPES = ['jaw', 'close', 'smile', 'round', 'raise'] as const, moves = [skin, tongue].map((m) => ({ k: m.morphTargetInfluences!, at: SHAPES.map((n) => m.morphTargetDictionary![n]) }));
  const face: Face = {
    apply(f) {
      for (const { k, at } of moves) SHAPES.forEach((n, i) => { if (at[i] !== undefined) k[at[i]] = f[n]; });
      for (const l of lids) l.rotation.x = -0.46 + f.lid * 0.76 - f.y * 0.5;   // the lid goes along when he looks up or down
      for (const b of balls) b.rotation.set(-f.y, f.x, 0);
      for (const l of lashes) l.position.y = f.raise * 0.0014;
      brow.position.y = browY + f.raise * 0.005; brow.rotation.z = f.tilt * 0.05;
    },
  };
  face.apply(new FaceLife().tick({ t: 0, dt: 0, talk: 0, still: true })); return face;
}

/** Where a shoe meets the floor no light gets in: a soft dark patch under each foot that fades as it lifts, and a wide faint one below him. */
function footShadows(root: Object3D) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', CPU)!, q = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(0,0,0,${(Math.cos((i / 8) * Math.PI) * 0.5 + 0.5) ** 1.4})`); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(c), flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const patch = (w: number, d: number, dark: number, y: number) => {
    const m = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: dark, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const o = new Mesh(flat, m); o.scale.set(w, 1, d); o.position.y = y; o.raycast = () => {}; o.renderOrder = 1; root.add(o); return { o, m, w, d, dark };
  };
  const wide = patch(0.95, 0.80, 0.34, 0.0088), feet = [patch(0.25, 0.44, 0.78, 0.0096), patch(0.25, 0.44, 0.78, 0.0104)];
  return (ankles: Motion['ankles'], x: number, z: number) => {
    wide.o.position.x = x; wide.o.position.z = z;
    feet.forEach((f, i) => {
      const a = ankles[i], up = Math.min(1, Math.max(0, a.y - 0.078) / 0.09), big = 1 + up * 0.5;
      f.o.position.x = a.x + Math.sin(a.yaw) * 0.055; f.o.position.z = a.z + Math.cos(a.yaw) * 0.055; f.o.rotation.y = a.yaw; f.o.scale.set(f.w * big, 1, f.d * big); f.m.opacity = f.dark * (1 - up * 0.8);
    });
  };
}

/** Only for sorting. Left to three.js, every point would be moved along with its bones to find it. */
const ROUGHLY = new Sphere(new Vector3(0, 0.95, 0), 1.2);

/** The whole character on a skeleton. `root` stands on the floor facing +Z; `apply` takes the tour's poses. */
export class Avatar {
  readonly root = new Group();
  readonly face: Face;
  private b: Bones;
  private motion: Motion;
  private life = new FaceLife(); private shade: ReturnType<typeof footShadows>; private back = makeRim();

  static async load(): Promise<Avatar> { return new Avatar(new Parts(await takeModel())); }

  private constructor(parts: Parts) {
    const { root, map, list, rest, spread } = buildBones(parts.rig); this.b = map; this.root.add(root); spread();
    this.root.updateMatrixWorld(true);
    const skeleton = new Skeleton(list); this.motion = new Motion(map, rest);
    const dress = (geo: BufferGeometry, m: Material) => { const x = new SkinnedMesh(geo, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.raycast = () => {}; this.root.add(x); x.bind(skeleton); x.boundingSphere = ROUGHLY; return x; };

    this.root.scale.setScalar(0.92);   // about 1.83 m to the top of the hair
    this.face = buildHead(parts, dress, this.b.head, rest.head, this.back); this.shade = footShadows(this.root);

    const knit = knitTexture(false), knitBump = knitTexture(true);
    const wool = () => edged(new MeshPhysicalMaterial({ color: '#b3b4ac', map: knit, bumpMap: knitBump, bumpScale: 1.1, roughness: 0.95, vertexColors: true, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new Color('#dfe2da') }), this.back, 'wool', 0.1);
    dress(parts.geometry('top'), wool());
    const flap = wool(); flap.side = DoubleSide; dress(parts.geometry('collar'), flap);
    dress(parts.geometry('jeans'), edged(new MeshStandardMaterial({ color: '#5a5d66', map: denimTexture(), vertexColors: true, roughness: 0.92 }), this.back, 'denim', 0.12));
    dress(parts.geometry('shoes'), new MeshStandardMaterial({ vertexColors: true, color: '#dcdad5', roughness: 0.62 })); dress(parts.geometry('laces'), new MeshStandardMaterial({ color: '#f1efe9', roughness: 0.9 }));
    dress(parts.geometry('soles'), new MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.7 }));
    dress(parts.geometry('hands'), skinMaterial(this.back));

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

  /** The light behind him: its colour (black: off) and where it stands in the room. */
  rim(color: Color, strength: number, from: Vector3, camera: { matrixWorldInverse: import('three').Matrix4 }) {
    this.back.color.value.copy(color).multiplyScalar(strength);
    const d = this.back.from.value.copy(from).sub(this.root.getWorldPosition(this.at)).setY(1.1).normalize().transformDirection(camera.matrixWorldInverse); d.z = Math.min(d.z, -0.25); d.normalize();   // always behind him, on the side the lamp is on
  }
  private at = new Vector3();

  /** One moment of life: the body follows what he is doing, the face follows the body. */
  update(p: Pose, m: LiveInput) {
    this.motion.update(p, m);
    this.face.apply(this.life.tick({ t: m.t, dt: m.dt, talk: m.talk, still: m.still, gaze: this.motion.gaze, hover: m.hover, joy: m.joy, voice: m.voice }));
    this.shade(this.motion.ankles, this.b.pelvis.position.x, this.b.pelvis.position.z);
  }
}
