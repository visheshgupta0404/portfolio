import { BoxGeometry, CapsuleGeometry, Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, Object3D } from 'three';

/**
 * Stand-in guide: a simple jointed figure posed in code (sit, stand, walk, wave, point, talk).
 * Step 2 swaps this for your real avatar with Mixamo animations; the tour logic stays the same.
 */
export interface Pose {
  pelvisY: number; spine: number; headX: number; headY: number;
  lShX: number; lShZ: number; lEl: number; rShX: number; rShZ: number; rEl: number; rElZ: number;
  lHip: number; lKnee: number; rHip: number; rKnee: number;
  /** Extras only the sculpted character uses: forearm twist, pointing finger, finger curl, mouth talking. */
  lTw: number; rTw: number; point: number; curl: number; talk: number;
  /** What he is doing (0 to 1 each) and how far through a stride he is: the sculpted character works out its own limbs from these. */
  kSit: number; kWalk: number; kWave: number; kPoint: number; kTalk: number; phase: number;
}

export const STAND: Pose = { pelvisY: 0.95, spine: 0, headX: 0, headY: 0, lShX: 0, lShZ: 0.08, lEl: -0.15, rShX: 0, rShZ: -0.08, rEl: -0.15, rElZ: 0, lHip: 0, lKnee: 0, rHip: 0, rKnee: 0, lTw: 0, rTw: 0, point: 0, curl: 0.25, talk: 0, kSit: 0, kWalk: 0, kWave: 0, kPoint: 0, kTalk: 0, phase: 0 };

export function sitPose(t: number): Pose {
  const tap = Math.sin(t * 14) * 0.05, tap2 = Math.sin(t * 13 + 1.3) * 0.05;
  return { ...STAND, pelvisY: 0.53, spine: 0.12, headX: 0.18, lShX: -0.75 + tap, lShZ: 0.12, lEl: -0.95, rShX: -0.75 + tap2, rShZ: -0.12, rEl: -0.95, lHip: -1.57, lKnee: 1.57, rHip: -1.57, rKnee: 1.57, lTw: -1.45, rTw: 1.45, curl: 0.45 + Math.sin(t * 17) * 0.12, kSit: 1 };
}

export function walkPose(phase: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  return {
    ...STAND, pelvisY: 0.95 + Math.abs(c) * 0.035 - 0.02, spine: 0.06,
    lHip: -s * 0.55, rHip: s * 0.55, lKnee: Math.max(0, s) * 0.9 + 0.08, rKnee: Math.max(0, -s) * 0.9 + 0.08,
    lShX: s * 0.45, rShX: -s * 0.45, lEl: -0.35, rEl: -0.35, kWalk: 1, phase,
  };
}

export const wavePose = (t: number): Pose => ({ ...STAND, headX: -0.05, rShZ: -2.55, rShX: -0.2, rEl: 0, rElZ: -0.35 + Math.sin(t * 7) * 0.45, rTw: -1.5, curl: -0.05, talk: 0.7, kWave: 1 });
export const pointPose = (t: number): Pose => ({ ...STAND, spine: 0.04, headX: 0.02, rShX: -1.4, rShZ: -0.15, rEl: -0.1, lShZ: 0.12 + Math.sin(t * 1.5) * 0.03, rTw: 1.2, point: 1, talk: 1, kPoint: 1 });
export const talkPose = (t: number): Pose => ({ ...STAND, lShX: -0.35 + Math.sin(t * 2.2) * 0.12, lEl: -1.1, rShX: -0.4 + Math.sin(t * 1.8 + 1) * 0.15, rEl: -1.2, headY: Math.sin(t * 0.9) * 0.12, lTw: 1.0, rTw: -1.0, curl: 0.15, talk: 1, kTalk: 1 });

export function mixPose(a: Pose, b: Pose, k: number): Pose {
  const o = { ...a };
  for (const key of Object.keys(a) as (keyof Pose)[]) o[key] = a[key] + (b[key] - a[key]) * k;
  o.phase = b.kWalk ? b.phase : a.phase;
  return o;
}

export class Guide {
  readonly root = new Group();
  /** They move about, so they do not count as him when you click. */
  readonly arms: Object3D[];
  private pelvis = new Group();
  private spine = new Group();
  private head = new Group();
  private j: Record<string, Group> = {};

  constructor(accent: string) {
    const skin = new MeshStandardMaterial({ color: new Color('#c68b62'), roughness: 0.6 });
    const shirt = new MeshStandardMaterial({ color: new Color('#1f2a44'), roughness: 0.7 });
    const pants = new MeshStandardMaterial({ color: new Color('#2b2d36'), roughness: 0.8 });
    const hair = new MeshStandardMaterial({ color: new Color('#161210'), roughness: 0.9 });
    const trim = new MeshStandardMaterial({ color: new Color(accent), emissive: new Color(accent), emissiveIntensity: 0.6 });
    const mesh = (geo: CapsuleGeometry | SphereGeometry | BoxGeometry, m: MeshStandardMaterial, y: number, parent: Object3D) => {
      const x = new Mesh(geo, m); x.position.y = y; x.castShadow = true; parent.add(x); return x;
    };

    this.root.add(this.pelvis);
    this.pelvis.add(this.spine);
    mesh(new CapsuleGeometry(0.17, 0.12, 4, 12), pants, 0, this.pelvis).scale.set(1.1, 0.8, 0.8);
    mesh(new CapsuleGeometry(0.2, 0.32, 4, 14), shirt, 0.3, this.spine).scale.set(1, 1, 0.7);
    mesh(new BoxGeometry(0.05, 0.35, 0.02), trim, 0.32, this.spine).position.z = 0.145;
    this.head.position.y = 0.64;
    this.spine.add(this.head);
    mesh(new CapsuleGeometry(0.05, 0.06, 4, 8), skin, -0.06, this.head);
    mesh(new SphereGeometry(0.13, 20, 16), skin, 0.1, this.head).scale.set(0.92, 1.08, 1);
    mesh(new SphereGeometry(0.138, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0.13, this.head).rotation.x = -0.25;

    const limb = (name: string, parent: Object3D, x: number, y: number, len: number, r: number, m: MeshStandardMaterial) => {
      const p = new Group(); p.position.set(x, y, 0); parent.add(p);
      mesh(new CapsuleGeometry(r, len - r * 2, 4, 10), m, -len / 2, p);
      this.j[name] = p;
      return p;
    };
    const lSh = limb('lSh', this.spine, 0.25, 0.52, 0.3, 0.06, shirt), rSh = limb('rSh', this.spine, -0.25, 0.52, 0.3, 0.06, shirt);
    limb('lEl', lSh, 0, -0.3, 0.28, 0.05, skin); limb('rEl', rSh, 0, -0.3, 0.28, 0.05, skin); this.arms = [lSh, rSh];
    const lHip = limb('lHip', this.pelvis, 0.1, -0.05, 0.45, 0.08, pants), rHip = limb('rHip', this.pelvis, -0.1, -0.05, 0.45, 0.08, pants);
    const lKn = limb('lKnee', lHip, 0, -0.45, 0.44, 0.065, pants), rKn = limb('rKnee', rHip, 0, -0.45, 0.44, 0.065, pants);
    for (const k of [lKn, rKn]) { const f = mesh(new BoxGeometry(0.11, 0.07, 0.26), hair, -0.44, k); f.position.z = 0.06; }
    this.apply(STAND);
  }

  apply(p: Pose) {
    const j = this.j;
    this.pelvis.position.y = p.pelvisY;
    this.spine.rotation.x = p.spine;
    this.head.rotation.set(p.headX, p.headY, 0);
    j.lSh.rotation.set(p.lShX, 0, p.lShZ); j.rSh.rotation.set(p.rShX, 0, p.rShZ);
    j.lEl.rotation.set(p.lEl, 0, 0); j.rEl.rotation.set(p.rEl, 0, p.rElZ);
    j.lHip.rotation.x = p.lHip; j.rHip.rotation.x = p.rHip;
    j.lKnee.rotation.x = p.lKnee; j.rKnee.rotation.x = p.rKnee;
  }
}
