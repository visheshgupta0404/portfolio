import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBones, Motion, type Bones, type MoveInput, type RigBones } from '../src/apt/motion';
import { mixPose, pointPose, sitPose, STAND, talkPose, walkPose, wavePose, type Pose } from '../src/workshop/guide';

let rig: RigBones, parts: Record<string, { count: number; w?: number }>, raw: Uint8Array, base: number;
beforeAll(() => {
  const buf = gunzipSync(readFileSync('public/models/me.bin')), len = buf.readUInt32LE(0);
  const head = JSON.parse(buf.subarray(4, 4 + len).toString('utf8')) as RigBones & { parts: typeof parts };
  rig = head; parts = head.parts; raw = buf; base = 4 + len;
});
const make = () => { const { root, map, rest } = buildBones(rig); return { root, b: map, m: new Motion(map, rest) }; };
const at = (b: Bones, n: string) => b[n].getWorldPosition(new Vector3());
const play = (m: Motion, pose: (t: number) => Pose, from: number, to: number, o: Partial<MoveInput>, each?: (t: number) => void) => { for (let t = from; t < to; t += 1 / 60) { m.update(pose(t), { t, dt: 1 / 60, talk: 1, aim: new Vector3(1.5, 1.7, 0.5), eye: new Vector3(0, 1.7, 4), ...o }); each?.(t); } };
const ACTS: [string, (t: number) => Pose][] = [['stand', () => STAND], ['sit', sitPose], ['walk', (t) => walkPose(t * 4)], ['wave', wavePose], ['point', pointPose], ['talk', talkPose], ['half', (t) => mixPose(talkPose(t), walkPose(t * 4), 0.5)]];

describe('the host moves like a person', () => {
  it('never stretches a limb, jumps, or produces a broken number, through every change of activity', () => {
    const { root, b, m } = make(), prev: Record<string, Vector3> = {}; let t0 = 0, worst = 0;
    const arm = 0.285 + 0.255 + 0.01;
    for (const [, pose] of [...ACTS, ...[...ACTS].reverse()]) {
      play(m, pose, t0, t0 + 9, {}, () => {
        root.updateMatrixWorld(true);
        for (const n of ['lHand', 'rHand', 'lFoot', 'rFoot', 'rIdx3', 'lPky3']) {
          const w = at(b, n), p = /Foot/.test(n) ? w : b.chest.worldToLocal(w); expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
          if (prev[n] && n !== 'lFoot' && n !== 'rFoot') worst = Math.max(worst, p.distanceTo(prev[n]));
          prev[n] = p;
        }
        for (const s of ['l', 'r']) { expect(at(b, `${s}Sh`).distanceTo(at(b, `${s}Hand`))).toBeLessThan(arm); expect(b[`${s}El`].rotation.x).toBeLessThanOrEqual(0.001); expect(b[`${s}Knee`].quaternion.x).toBeGreaterThanOrEqual(-0.001); }
      });
      t0 += 9;
    }
    expect(worst).toBeLessThan(0.10);   // metres between two frames, seen from the chest
  }, 30_000);
  it('keeps both feet on the floor and the hands out of the body while standing and talking', () => {
    for (const pose of [() => STAND, talkPose, pointPose]) {
      const { root, b, m } = make();
      play(m, pose, 0, 20, {}, (t) => {
        root.updateMatrixWorld(true); if (t < 1) return;
        for (const s of ['l', 'r']) {
          expect(Math.abs(at(b, `${s}Foot`).y - 0.075)).toBeLessThan(0.006);
          const h = b.chest.worldToLocal(at(b, `${s}Hand`)); expect(Math.hypot(h.x / 0.165, h.z / 0.115)).toBeGreaterThan(1);
        }
      });
    }
  });
  it('waves with the hand up beside the head, then lowers it', () => {
    const { root, b, m } = make(); let top = 0;
    play(m, wavePose, 0, 2.5, {}, () => { root.updateMatrixWorld(true); top = Math.max(top, at(b, 'rHand').y); }); expect(top).toBeGreaterThan(1.45);
    play(m, wavePose, 2.5, 5, {}); root.updateMatrixWorld(true); expect(at(b, 'rHand').y).toBeLessThan(1.35);
  });
  it('shows things with the arm on that side', () => {
    for (const [x, near, far] of [[1.6, 'lHand', 'rHand'], [-1.6, 'rHand', 'lHand']] as const) {
      const { root, b, m } = make(), aim = new Vector3(x, 1.7, 0.5); play(m, pointPose, 0, 1.6, { aim }); root.updateMatrixWorld(true);
      expect(at(b, near).distanceTo(aim)).toBeLessThan(at(b, far).distanceTo(aim)); expect(Math.abs(at(b, near).x)).toBeGreaterThan(0.4);
    }
  });
  it('holds still when the visitor asked for less motion', () => {
    const { root, b, m } = make(), seen = new Set<string>();
    play(m, talkPose, 0, 12, { still: true, talk: 0 }, () => { root.updateMatrixWorld(true); seen.add(at(b, 'rHand').toArray().map((v) => v.toFixed(4)).join()); });
    expect(seen.size).toBe(1);
  });
  it('has skin weights that add up exactly, so the cloth stays smooth', () => {
    for (const p of Object.values(parts)) if (p.w !== undefined) for (let i = 0; i < p.count; i++) { const o = base + p.w + i * 4; expect(raw[o] + raw[o + 1] + raw[o + 2] + raw[o + 3]).toBe(255); }
  }, 30_000);
});
