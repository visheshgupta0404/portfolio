import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildBones, Motion, type RigBones } from '../src/apt/motion';
import { Walker } from '../src/apt/walker';
import { mixPose, talkPose, walkPose } from '../src/workshop/guide';

const DT = 1 / 60;
const go = (w: Walker, x: number, z: number, face: number, secs: number, each?: (t: number) => void) => { for (let t = 0; t < secs; t += DT) { w.step(x, z, face, DT); each?.(t); } };
const rig = () => { const buf = gunzipSync(readFileSync('src/apt/models/me.bin')), len = buf.readUInt32LE(0); return JSON.parse(buf.subarray(4, 4 + len).toString('utf8')) as RigBones; };

describe('the host walks with weight', () => {
  it('sets off and stops softly, arrives exactly, never overshoots', () => {
    for (const [x, z] of [[1.7, 0.3], [0, 3.6], [-0.2, 0.1], [-4, -3]]) {
      const w = new Walker(); w.place(0, 0, 0); let v = 0, most = 0, past = 0; const far = Math.hypot(x, z);
      go(w, x, z, 1, 7, () => { most = Math.max(most, Math.abs(w.speed - v) / DT); v = w.speed; past = Math.max(past, Math.hypot(w.g.x, w.g.z) - far); });
      expect(Math.hypot(w.g.x - x, w.g.z - z)).toBeLessThan(0.02); expect(w.speed).toBeLessThan(0.03); expect(most).toBeLessThan(3.6); expect(past).toBeLessThan(0.02); expect(w.g.amount).toBeLessThan(0.02);
    }
  });
  it('faces where he walks, then turns to you, without spinning', () => {
    const w = new Walker(); w.place(0, 0, 0); let mid = 0, fast = 0;
    go(w, 4, 0, -0.5, 6, () => { fast = Math.max(fast, Math.abs(w.g.turn)); if (w.g.x > 1.8 && w.g.x < 2.2) mid = w.g.yaw; });
    expect(Math.abs(mid - Math.PI / 2)).toBeLessThan(0.12); expect(Math.abs(w.g.yaw + 0.5)).toBeLessThan(0.02); expect(fast).toBeLessThanOrEqual(3.8);
  });
  it('survives slow and uneven frames', () => {
    const w = new Walker(); w.place(0, 0, 0); for (let i = 0; i < 120; i++) w.step(3, -2, 0.4, i % 3 ? 0.03 : 0.25);
    expect(Math.hypot(w.g.x - 3, w.g.z + 2)).toBeLessThan(0.03);
  });
  it('keeps the shoe that carries him where it is: no sliding, no jumping', () => {
    const { root, map: b, rest } = buildBones(rig()), m = new Motion(b, rest), w = new Walker(), body = new Group(); body.add(root); body.scale.setScalar(w.g.scale); w.place(0, 0, 0);
    let t = 0, slid = 0, jump = 0, low = 9; const was = [new Vector3(), new Vector3()], at = [new Vector3(), new Vector3()], slides: number[] = [];
    const frame = () => {
      const p = mixPose(talkPose(t), walkPose(w.phase), w.g.amount); m.update(p, { t, dt: DT, talk: 0, gait: w.g, eye: new Vector3(0, 1.6, 3) }); w.g.snap = false; t += DT;
      body.position.set(w.g.x, 0, w.g.z); body.rotation.y = w.g.yaw; body.updateMatrixWorld(true);
      ['lFoot', 'rFoot'].forEach((n, i) => b[n].localToWorld(at[i].set(0, -0.06, 0.12)));
      if (t > 0.5) { const down = at[0].y < at[1].y ? 0 : 1, d = Math.hypot(at[down].x - was[down].x, at[down].z - was[down].z); slides.push(d); slid += d; at.forEach((a, i) => { jump = Math.max(jump, a.distanceTo(was[i])); low = Math.min(low, a.y); }); }
      at.forEach((a, i) => was[i].copy(a));
    };
    go(w, 0, 0, 0, 1, frame); go(w, 4, 1, -0.4, 5, frame); go(w, 4, 1, 1.4, 2, frame); go(w, 2, 0, 0, 4, frame);
    slides.sort((a, c) => a - c);
    expect(low).toBeGreaterThan(-0.02); expect(jump).toBeLessThan(0.14);
    expect(slid).toBeLessThan(6.2 * 0.13);   // of the 6.2 m walked
  });
});
