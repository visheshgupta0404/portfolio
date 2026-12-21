import { Box3, Euler, Object3D, Quaternion, Vector3 } from 'three';
import type { Guide, Pose } from '../workshop/guide';

/**
 * Optional real avatar. Put a rigged GLB at public/models/avatar.glb (Mixamo or Ready Player Me
 * bone names) and the tour uses it; with no file the stand-in figure stays. The tour logic is the
 * same either way: the same Pose values drive both.
 */
const URL_GLB = '/models/avatar.glb';
const MAX_BYTES = 8 * 1024 * 1024;     // plan target: avatar under 8 MB
const HEIGHT = 1.75;                   // metres

// Pose key -> bone name endings (Mixamo uses a "mixamorig" prefix, RPM does not).
const BONES = {
  hips: 'Hips', spine: 'Spine', head: 'Head',
  lArm: 'LeftArm', lFore: 'LeftForeArm', rArm: 'RightArm', rFore: 'RightForeArm',
  lUp: 'LeftUpLeg', lLeg: 'LeftLeg', rUp: 'RightUpLeg', rLeg: 'RightLeg',
} as const;
type BoneKey = keyof typeof BONES;

// Rigs are bound in a T-pose: arms out. The stand-in's 0 means "arms down", so add this much.
const ARM_DOWN = 1.25;

export async function loadAvatar(guide: Guide): Promise<((p: Pose) => void) | null> {
  if (!__HAS_AVATAR__) return null;   // no file shipped: keep the stand-in, no request
  try {
    const head = await fetch(URL_GLB, { method: 'HEAD' });
    if (!head.ok || !(head.headers.get('Content-Type') ?? '').match(/gltf|octet-stream/)) return null;
    if (Number(head.headers.get('Content-Length') ?? 0) > MAX_BYTES) { console.warn('avatar.glb is over 8 MB, using the stand-in'); return null; }
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(URL_GLB);
    const model = gltf.scene;

    const bones: Partial<Record<BoneKey, Object3D>> = {};
    model.traverse((o) => {
      for (const [k, name] of Object.entries(BONES) as [BoneKey, string][]) {
        if (!bones[k] && (o.name === name || o.name.endsWith(`:${name}`) || o.name.endsWith(name) && /mixamorig/i.test(o.name))) bones[k] = o;
      }
      const m = o as Object3D & { isMesh?: boolean; castShadow: boolean };
      if (m.isMesh) m.castShadow = true;
    });
    if (!bones.hips || !bones.lArm || !bones.rArm) { console.warn('avatar.glb has no recognisable skeleton, using the stand-in'); return null; }

    // Scale to height, feet on the floor, facing +Z like the stand-in.
    const box = new Box3().setFromObject(model), size = box.getSize(new Vector3());
    const s = HEIGHT / Math.max(0.01, size.y);
    model.scale.setScalar(s);
    model.position.y = -box.min.y * s;
    guide.root.children.forEach((c) => { c.visible = false; });
    guide.root.add(model);

    const bind = new Map<Object3D, Quaternion>();
    for (const b of Object.values(bones)) if (b) bind.set(b, b.quaternion.clone());
    const hipY = bones.hips.position.y;
    const e = new Euler(), q = new Quaternion();
    const set = (b: Object3D | undefined, x: number, y: number, z: number) => {
      if (!b) return;
      b.quaternion.copy(bind.get(b)!).multiply(q.setFromEuler(e.set(x, y, z)));
    };
    return (p: Pose) => {
      // Sitting lowers the hips; the stand-in stands at pelvisY 0.95.
      bones.hips!.position.y = hipY + ((p.pelvisY - 0.95) / s);
      set(bones.spine, p.spine, 0, 0);
      set(bones.head, p.headX, p.headY, 0);
      set(bones.lArm, p.lShX, 0, p.lShZ + ARM_DOWN);
      set(bones.rArm, p.rShX, 0, p.rShZ - ARM_DOWN);
      set(bones.lFore, p.lEl, 0, 0);
      set(bones.rFore, p.rEl, 0, p.rElZ);
      set(bones.lUp, -p.lHip, 0, 0);
      set(bones.rUp, -p.rHip, 0, 0);
      set(bones.lLeg, -p.lKnee, 0, 0);
      set(bones.rLeg, -p.rKnee, 0, 0);
    };
  } catch (err) {
    console.warn('avatar load failed, using the stand-in', err);
    return null;
  }
}
