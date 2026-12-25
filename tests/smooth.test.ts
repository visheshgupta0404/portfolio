import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildBones, Motion, type RigBones } from '../src/apt/motion';
import { Walker } from '../src/apt/walker';
import { mixPose, pointPose, STAND, talkPose, walkPose, wavePose, type Pose } from '../src/workshop/guide';

const DT = 1 / 60;
const rig = (() => { const buf = gunzipSync(readFileSync('src/apt/models/me.bin')); return JSON.parse(buf.subarray(4, 4 + buf.readUInt32LE(0)).toString('utf8')) as RigBones; })();
/** Plays a scene and gives, for each named bone, its place in the room in every frame. */
function film(scenes: [number, (t: number) => Pose, [number, number, number]][], names: string[], each?: (feet: { x: number }[], w: Walker) => void) {
  const { root, map: b, rest } = buildBones(rig), m = new Motion(b, rest), w = new Walker(), body = new Group(), out: Record<string, Vector3[]> = Object.fromEntries(names.map((n) => [n, []])); let t = 0;
  body.add(root); body.scale.setScalar(w.g.scale); w.place(0, 0, 0);
  for (const [secs, pose, to] of scenes) for (let s = 0; s < secs; s += DT) {
    w.step(...to, DT); let p = pose(t); if (w.g.amount > 0.001) p = mixPose(p, walkPose(w.phase), w.g.amount);
    m.update(p, { t, dt: DT, talk: 1, aim: new Vector3(1.5, 1.7, 0.5), eye: new Vector3(0, 1.7, 4), gait: w.g }); w.g.snap = false; t += DT;
    body.position.set(w.g.x, 0, w.g.z); body.rotation.y = w.g.yaw; body.updateMatrixWorld(true);
    for (const n of names) out[n].push(b[n].getWorldPosition(new Vector3())); each?.((m as unknown as { goal: { x: number }[] }).goal, w);
  }
  return out;
}
const slope = (a: Vector3[]) => a.slice(1).map((v, i) => v.clone().sub(a[i]).divideScalar(DT));
const most = (a: Vector3[]) => Math.max(...a.map((v) => v.length()));
/** Strongest push on a body part (m/s²), after the first frames. */
const push = (a: Vector3[]) => most(slope(slope(a)).slice(3));

describe('the host moves smoothly', () => {
  it('starts and ends every gesture softly', () => {
    const f = film([[1, () => STAND, [0, 0, 0]], [24, talkPose, [0, 0, 0]], [13, pointPose, [0, 0, 0]], [20, () => STAND, [0, 0, 0]]], ['lHand', 'rHand']);
    for (const n of ['lHand', 'rHand']) expect(push(f[n])).toBeLessThan(7);   // was 26 to 32
    expect(push(film([[1, () => STAND, [0, 0, 0]], [6, wavePose, [0, 0, 0]]], ['rHand']).rHand)).toBeLessThan(14);
  });
  it('carries his body evenly over each step', () => {
    const f = film([[1, () => STAND, [0, 0, 0]], [6, talkPose, [4, 1, -0.4]], [6, talkPose, [0, 0, 0]]], ['chest', 'lHand', 'rHand']);
    expect(push(f.chest)).toBeLessThan(25);   // was 103: the hips dropped at every heel
    for (const n of ['lHand', 'rHand']) { expect(push(f[n])).toBeLessThan(40); expect(Math.max(...f[n].map((v) => v.y))).toBeLessThan(1.35); }   // and no hand flies up as he sets off
  });
  it('lets the arms swing on after he stops', () => {
    let stop = 0, i = 0; const f = film([[1, () => STAND, [0, 0, 0]], [6, () => STAND, [0, 3, 0]]], ['lHand', 'chest'], (_, w) => { i++; if (!stop && i > 90 && w.speed < 0.08) stop = i; });
    const gap = f.lHand.map((h, k) => h.z - f.chest[k].z).slice(stop); expect(Math.max(...gap) - gap[gap.length - 1]).toBeGreaterThan(0.012);
  });
  it('does not tangle his legs when he turns round', () => {
    let crossed = 0; film([[1, talkPose, [0, 0, -0.9]], [4, talkPose, [1.25, 0, -0.9]], [4, talkPose, [0, 0, -0.9]]], [], (g) => { if (g[0].x - g[1].x < 0.02) crossed++; });
    expect(crossed).toBeLessThan(30);   // half a second in all; it was over a second for one turn
  });
});
