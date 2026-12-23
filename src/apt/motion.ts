import { Bone, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Pose } from '../workshop/guide';
import type { Gait } from './walker';
import type { Seat } from './rise';

/**
 * How the host moves. Hands reach for places near the body and the shoulder, elbow and forearm follow, the way arms
 * really work; feet stay planted while the weight shifts. Everything is eased by springs, so no movement starts or stops dead.
 */
export interface RigBones { bones: [string, string | null, [number, number, number]][]; armRest: number }
export type Bones = Record<string, Bone>;
type V = [number, number, number];

/** The skeleton, with the arms hanging straight down; `spread` then opens them to the sculpted pose for binding. */
export function buildBones(rig: RigBones) {
  const rest: Record<string, Vector3> = {}, map: Bones = {}, list: Bone[] = [], side = (n: string) => (n[0] === 'l' ? 1 : -1), Z = new Vector3(0, 0, 1);
  const inArm = (n: string) => /^[lr](Sh|El|Hand|Idx|Mid|Rng|Pky|Thumb)/.test(n);
  let root!: Bone;
  for (const [name, parent, at] of rig.bones) {
    const bone = new Bone(); bone.name = name; rest[name] = new Vector3(...at); list.push(bone); map[name] = bone;
    if (!parent) { bone.position.copy(rest[name]); root = bone; continue; }
    bone.position.copy(rest[name]).sub(rest[parent]);
    if (inArm(parent)) bone.position.applyAxisAngle(Z, -rig.armRest * side(name));
    map[parent].add(bone);
  }
  return { root, map, list, rest, spread: () => { map.lSh.rotation.z = rig.armRest; map.rSh.rotation.z = -rig.armRest; } };
}

// ---------- hands ----------
/** Wrist place (outward, up, forward; standing size), where the elbow points, forearm turn (+ palm up), wrist bend (+ towards the palm), wrist tilt (+ towards the thumb), curl of thumb to little finger, fingers apart. */
type Hand = number[];
const hand = (p: V, e: V, tw: number, fl: number, dv: number, c: [number, number, number, number, number], sp = 0.2): Hand => [...p, ...e, tw, fl, dv, ...c, sp];
const N = 15;
const REST = hand([0.236, 0.893, 0.040], [0.35, 0, -1], 0.05, 0.05, 0.02, [0.20, 0.24, 0.34, 0.42, 0.50], 0.1);
const OPEN = hand([0.270, 1.125, 0.290], [0.35, -0.9, -0.5], 1.10, -0.14, 0.05, [0.04, 0.14, 0.22, 0.30, 0.36], 0.6);
const OPEN_LOW = hand([0.250, 1.060, 0.265], [0.35, -0.8, -0.6], 0.80, -0.05, 0.05, [0.10, 0.22, 0.30, 0.38, 0.44], 0.4);
const FRAME = hand([0.165, 1.175, 0.345], [0.30, -1, -0.45], 0.22, -0.10, 0.12, [0.02, 0.14, 0.18, 0.22, 0.28], 0.5);
const PINCH = hand([0.205, 1.205, 0.335], [0.30, -1, -0.45], 0.35, 0.02, 0.10, [0.85, 0.78, 0.46, 0.50, 0.56], 0.2);
const SWEEP = hand([0.420, 1.160, 0.235], [0.5, -0.8, -0.6], 1.15, -0.28, 0.0, [0.02, 0.08, 0.14, 0.20, 0.26], 0.7);
const HEART = hand([0.095, 1.215, 0.175], [0.8, -0.9, -0.10], -0.05, 0.16, 0.22, [0.12, 0.10, 0.14, 0.18, 0.24], 0.3);
const KEYS = hand([0.128, 0.952, 0.372], [0.8, -0.5, -0.5], -1.30, 0.02, -0.04, [0.30, 0.34, 0.36, 0.38, 0.40], 0.4);
const ARMREST = hand([0.338, 0.812, 0.120], [0.55, 0.1, -1], -1.35, -0.12, 0, [0.22, 0.42, 0.46, 0.50, 0.54], 0.2);
const COUNT = hand([0.215, 1.265, 0.300], [0.35, -1, -0.35], 0.30, -0.06, 0.06, [0.80, 0.02, 1.15, 1.25, 1.30], 0.1);
const WATCH = hand([0.070, 1.235, 0.320], [1, -0.30, -0.20], -1.05, -0.12, 0.10, [0.25, 0.36, 0.44, 0.50, 0.56], 0.1);
const HIP = hand([0.205, 0.985, 0.075], [1, 0.05, -0.55], -0.55, 0.55, 0.0, [0.30, 0.40, 0.46, 0.52, 0.58], 0.2);
const BELLY = hand([0.165, 1.050, 0.270], [0.45, -0.6, -0.6], 0.0, 0.10, 0.0, [0.25, 0.34, 0.42, 0.48, 0.54], 0.1);
const CLASP_UNDER = hand([0.098, 1.000, 0.200], [1, -0.2, -0.5], -0.25, 0.18, 0.0, [0.30, 0.42, 0.48, 0.54, 0.60], 0);
const CLASP_OVER = hand([0.098, 1.022, 0.235], [1, -0.2, -0.5], -0.25, 0.22, 0.0, [0.25, 0.46, 0.52, 0.58, 0.64], 0);

interface Gesture { r: Hand | 'show' | 'point'; l: Hand | null; time: number; beat: number; nod?: number; look?: [number, number] }
const TALK: Gesture[] = [
  { r: OPEN, l: OPEN, time: 2.3, beat: 0.8 },
  { r: PINCH, l: OPEN_LOW, time: 2.2, beat: 1, nod: 1 },
  { r: 'show', l: BELLY, time: 2.6, beat: 0.25 },
  { r: FRAME, l: FRAME, time: 2.1, beat: 0.9 },
  { r: HEART, l: REST, time: 1.9, beat: 0.2, nod: 0.7 },
  { r: SWEEP, l: OPEN_LOW, time: 2.0, beat: 0.4 },
  { r: OPEN_LOW, l: PINCH, time: 2.1, beat: 0.8 },
  { r: COUNT, l: BELLY, time: 2.0, beat: 0.9, nod: 0.6 },
  { r: BELLY, l: OPEN, time: 1.9, beat: 0.7 },
];
const SHOW: Gesture[] = [{ r: 'show', l: BELLY, time: 3.0, beat: 0.25 }, TALK[0], { r: 'point', l: REST, time: 2.6, beat: 0.5 }, TALK[3], TALK[1]];
const IDLE: Gesture[] = [{ r: REST, l: REST, time: 6, beat: 0 }, { r: CLASP_OVER, l: CLASP_UNDER, time: 8, beat: 0 }, { r: REST, l: HIP, time: 6, beat: 0 }, { r: WATCH, l: REST, time: 2.3, beat: 0, look: [-0.05, 0.42] }, { r: REST, l: REST, time: 5, beat: 0 }, { r: CLASP_OVER, l: CLASP_UNDER, time: 7, beat: 0 }];

/** Follows a target like a real limb: quick to start, soft to settle, a hint of follow-through. */
class Spring {
  readonly x: number[]; private v: number[]; private fresh = true;
  constructor(private n: number, private hz: (i: number) => number, private damp = 0.88) { this.x = new Array<number>(n).fill(0); this.v = new Array<number>(n).fill(0); }
  to(target: number[], dt: number, snap: boolean, quick = 1) {
    if (snap || this.fresh) { for (let i = 0; i < this.n; i++) { this.x[i] = target[i]; this.v[i] = 0; } this.fresh = false; return; }
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < this.n; i++) { const w = this.hz(i) * Math.PI * 2 * quick; for (let s = 0; s < steps; s++) { this.v[i] += ((target[i] - this.x[i]) * w * w - this.v[i] * 2 * this.damp * w) * h; this.x[i] += this.v[i] * h; } }
  }
}

const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Turns the tour's walking phase into strides whose length matches the ground covered, so the feet do not slide. */
const STRIDE = 2;
const DOWN = new Vector3(0, -1, 0), UPV = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0);

export interface MoveInput {
  t: number; dt: number; talk: number;
  /** No movement wanted (reduced motion): hold one calm pose. */
  still?: boolean;
  /** Just clicked: wave now. */
  hello?: boolean;
  /** Where the visitor's eyes are and what he is showing, both seen from him (standing at 0, facing +Z). */
  eye?: Vector3 | null; aim?: Vector3 | null;
  /** How he is moving through the room, so his feet, hips and shoulders follow it. */
  gait?: Gait | null;
  /** In his chair, or getting up from it. */
  seat?: Seat | null;
}

export class Motion {
  private L = new Spring(N, (i) => (i < 6 ? 1.45 : i < 9 ? 1.9 : 2.4)); private R = new Spring(N, (i) => (i < 6 ? 1.55 : i < 9 ? 2.0 : 2.5));
  private body = new Spring(8, (i) => (i === 3 ? 0.55 : i > 3 ? 1.5 : 1.1), 0.84);   // a little follow-through when he stops
  private g: Gesture = IDLE[0]; private from = -99; private n = 0; private mode = ''; private waveFrom = -99; private waving = false; private pace = 0;
  private mood = new Spring(4, (i) => (i === 0 ? 0.72 : 1.5), 1);   // sitting, waving, showing, telling: one flows into the next
  private feet = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, fx: 0, fz: 0, fyaw: 0, s: 1, w0: 0, air: false, ok: false }));   // where each shoe stands on the floor
  private goal = [0, 1].map(() => ({ x: 0, y: 0.075, z: 0, pitch: 0, yaw: 0 }));                      // where each ankle has to be now, seen from him
  /** Where the eyes should turn beyond the head, for the face. */
  readonly gaze = { x: 0, y: 0 };
  private U: number; private F: number; private T: number; private S: number;

  constructor(private b: Bones, private rest: Record<string, Vector3>) {
    this.U = rest.lSh.distanceTo(rest.lEl); this.F = rest.lEl.distanceTo(rest.lHand);
    this.T = b.lKnee.position.length(); this.S = b.lFoot.position.length();
  }

  private choose(mode: string, list: Gesture[], t: number) {
    if (mode !== this.mode) { this.mode = mode; this.n = 0; this.from = t; this.g = list[0]; return; }
    if (t < this.from || t > this.from + this.g.time) { this.n++; this.from = t; this.g = list[this.n % list.length]; }
  }

  update(p: Pose, m: MoveInput) {
    const { t, still = false } = m, dt = Math.min(m.dt, 0.1), talk = still ? 0 : m.talk;
    this.mood.to([p.kSit, p.kWave, p.kPoint, p.kTalk], dt, still); const M = this.mood.x, gait = m.gait ?? null, pull = gait && !still ? clamp(gait.push, -3, 3) : 0;
    const seat = m.seat ?? null, sit = seat ? seat.sit : 0, held = seat ? Math.min(1, seat.keys + seat.arms) : 0, walk = Math.min(p.kWalk, 1 - sit), wave = clamp(M[1], 0, 1), tell = clamp(M[2] + M[3], 0, 1), big = gait ? gait.stride : 1;
    const speaking = talk > 0.3;
    // Wave for three seconds, then drop the hand and speak like everyone does.
    if ((wave > 0.5 && !this.waving) || m.hello) { if (!this.waving || (m.hello && t - this.waveFrom > 3.4)) this.waveFrom = t; }
    this.waving = wave > 0.5;
    const wk = wave * (still ? 1 : 1 - ss(t - this.waveFrom, 2.9, 3.2));
    if (still) { this.g = p.kPoint > 0.5 ? SHOW[0] : IDLE[0]; } else if (speaking) this.choose(p.kPoint > 0.5 ? 'show' : 'talk', p.kPoint > 0.5 ? SHOW : TALK, t); else this.choose('idle', IDLE, t);
    const g = this.g, into = t - this.from;

    // ---------- where to show something: the arm on that side reaches towards it ----------
    const aim = m.aim ?? null, showSide = aim && aim.x > 0 ? 1 : -1;   // 1: his left arm
    const shown = (point: boolean): Hand => {
      const d = aim ? new Vector3(aim.x * showSide - 0.183, aim.y - 1.35, aim.z) : new Vector3(0.8, 0, 0.6);
      const f = Math.max(d.z, Math.abs(d.x) * 0.35, 0.05); d.normalize(); d.set(clamp(d.x, 0.30, 0.92), clamp(d.y, -0.10, 0.28), clamp(f, 0.35, 0.9)).normalize();
      const r = point ? 0.420 : 0.370;   // near enough to show it, short enough not to cover it
      return hand([0.183 + d.x * r, 1.405 + d.y * r - (point ? 0.07 : 0.17), d.z * r], [0.35, -1, -0.35], point ? 0.10 : 0.95, point ? 0 : -0.20, 0, point ? [0.75, 0.02, 1.15, 1.25, 1.30] : [0.02, 0.08, 0.14, 0.20, 0.26], point ? 0 : 0.5);
    };
    const pick = (h: Gesture['r'] | null): Hand => (h === null ? REST : h === 'show' ? shown(false) : h === 'point' ? shown(true) : h);
    let gl = pick(g.l), gr = pick(g.r);
    if ((g.r === 'show' || g.r === 'point') && showSide === 1) [gl, gr] = [gr, gl];

    // ---------- blend what he is doing ----------
    const mixHand = (k: 1 | -1): number[] => {
      const o = new Array<number>(N).fill(0), add = (h: Hand, w: number) => { if (w > 0) for (let i = 0; i < N; i++) o[i] += h[i] * w; };
      const G = (k === 1 ? gl : gr).slice(), lag = k === 1 ? 0.09 : 0, every = 0.62 + (this.n % 3) * 0.07;
      if (g.beat && !still) {   // small strokes that fall with the words, stronger on some than others
        const a = (into - lag) / every, i = Math.floor(a), s = Math.sin(a * Math.PI * 2) * (0.55 + 0.45 * Math.sin(i * 2.4 + this.n)) * g.beat * ss(into, 0.35, 0.8);
        G[1] += s * 0.024; G[2] -= s * 0.012; G[7] += Math.sin(a * Math.PI * 2 - 1.1) * 0.13 * g.beat * ss(into, 0.35, 0.8);
      }
      if (!still) {
        // Before a hand goes anywhere it first gives a little the other way; held still, it is never frozen.
        const dip = Math.sin(ss(into - lag, 0, 0.26) * Math.PI) * (g.beat ? 1 : 0.35), up = clamp((G[1] - 0.9) * 4, 0, 1);
        G[1] -= dip * 0.055 * up; G[2] -= dip * 0.050 * up; G[0] += dip * 0.015;
        G[0] += Math.sin(t * 0.61 + k * 1.3) * 0.004; G[1] += Math.sin(t * 0.83 + k * 2.1) * 0.005; G[2] += Math.sin(t * 0.47 + k) * 0.005; G[6] += Math.sin(t * 0.55 + k * 1.7) * 0.05;
      }
      const idle = 1 - Math.min(1, held + walk + wave + tell);
      add(G, idle + tell + wave - wk);
      if (seat && held > 0) {
        // Typing: each finger in its own rhythm, in bursts, the hands drifting a little over the keys; now and then he stops to think.
        const go = still ? 0 : ss(Math.sin(t * 0.83) + 0.55 * Math.sin(t * 1.9 + 1), -0.75, -0.35), tap = (f: number, ph: number) => go * Math.max(0, Math.sin(t * f + ph + k)) ** 3 * 0.34;
        const q = KEYS.slice(); q[0] += go * Math.sin(t * 0.9 + k) * 0.012; q[1] += go * Math.max(0, Math.sin(t * 8.7 + k * 1.4)) * 0.006; q[2] += go * Math.sin(t * 1.3 + k * 2) * 0.008;
        q[10] += tap(9.1, 0); q[11] += tap(7.7, 1.7); q[12] += tap(8.3, 3.1); q[13] += tap(6.9, 4.6); add(q, seat.keys); add(ARMREST, seat.arms);
      }
      if (walk > 0) { const a = 0.06 - Math.sin(p.phase * STRIDE) * k * -0.40 * big; add(hand([0.228, 1.415 - Math.cos(a) * 0.512, -0.012 + Math.sin(a) * 0.512 + 0.02], [0.3, 0, -1], 0.10, 0.05 + a * 0.15, 0, [0.22, 0.34, 0.42, 0.50, 0.56], 0), walk); }
      if (wk > 0) {
        if (k === -1) { const w = still ? 0 : t * 9.2; add(hand([0.375 + Math.sin(w) * 0.055, 1.545, 0.190], [0.75, -1, -0.05], 0.05, -0.08, still ? 0 : Math.sin(w - 0.9) * 0.26, [0.02, 0.05, 0.07, 0.10, 0.15], 0.8), wk); }
        else add(REST, wk);
      }
      o[2] -= pull * 0.016 * (1 - sit);   // the arms trail a little when he sets off, and swing on when he stops
      return o;
    };
    this.pace += (walk - this.pace) * (still ? 1 : Math.min(1, dt * 2.5)); const quick = 1 + Math.min(this.pace, walk) * 2.5;   // once he is walking, the arms keep pace with the legs
    this.L.to(mixHand(1), dt, still, quick); this.R.to(mixHand(-1), dt, still, quick);

    // ---------- trunk, head and hips ----------
    const s = Math.sin(p.phase * STRIDE), stand = Math.max(0, 1 - sit - walk);
    // His weight goes from leg to leg, and leans over the leg on the side he is showing something.
    const side = clamp((this.L.x[0] * ss(this.L.x[1], 0.95, 1.15) - this.R.x[0] * ss(this.R.x[1], 0.95, 1.15)) * 0.045, -0.014, 0.014);
    const sway = still ? 0 : ((Math.sin(t * 0.42) + 0.5 * Math.sin(t * 0.23 + 2) > 0 ? 1 : -1) * 0.018 * (1 - tell * 0.6) + side) * stand;
    const lean = (this.R.x[2] + this.L.x[2]) * 0.05, turn = (this.R.x[2] - this.L.x[2]) * 0.22;
    const eye = m.eye, seeY = eye ? clamp(wrap(Math.atan2(eye.x, eye.z)), -0.85, 0.85) : 0, seeX = eye ? clamp(-Math.atan2(eye.y - 1.62, Math.hypot(eye.x, eye.z)), -0.35, 0.35) : 0;
    const glance = aim && (g.r === 'show' || g.r === 'point') && tell > 0.5 && !still ? ss(into, 0.05, 0.35) * (1 - ss(into, 1.0, 1.4)) : 0;   // he looks at what he shows, then back at you
    const aimY = aim ? clamp(Math.atan2(aim.x, Math.max(aim.z, 0.2)), -0.7, 0.7) : 0, aware = seat ? seat.look : 1;
    const nod = still ? 0 : talk * (Math.sin(t * 5.1) * 0.022 + Math.sin(t * 2.3 + 1) * 0.020) + (g.nod ?? 0) * talk * Math.sin(ss(into, 0.4, 1.1) * Math.PI) * 0.07;
    const away = g.look && !still && stand > 0.8 ? ss(into, 0.25, 0.6) * (1 - ss(into, 1.5, 1.9)) : 0;   // a look at his watch
    const hy = ((seeY * (1 - glance) + aimY * glance) * (1 - away) + (g.look?.[0] ?? 0) * away) * aware * (1 - walk * 0.4), hx = (seeX * (1 - glance) * (1 - away) + (g.look?.[1] ?? 0) * away) * aware;
    const bank = gait && !still ? clamp(gait.bank * 0.035, -0.07, 0.07) : 0, lead = gait && !still ? clamp(gait.turn * 0.10, -0.24, 0.24) : 0;
    this.body.to([
      pull * 0.036 + 0.02 * stand + 0.07 * walk + 0.12 * sit * (seat?.keys ?? 0) + lean, turn + lead, -sway * 1.6 - bank, sway,
      hx + nod + 0.13 * (seat?.keys ?? 0), hy, (still ? 0 : Math.sin(t * 0.7) * 0.018) - hy * 0.10 + talk * Math.sin(t * 1.3) * 0.025, turn,
    ], dt, still);
    const [bx0, by, bz, sx, headX, headY, headZ] = this.body.x, bx = bx0 + (seat?.lean ?? 0), b = this.b, breathe = still ? 0 : Math.sin(t * 1.6);
    b.pelvis.position.set(sx + s * -0.012 * walk, 0.941 * stand + (0.922 + Math.cos(p.phase * STRIDE * 2) * 0.022 * big) * walk + 0.72 * sit, -Math.abs(sx) * 0.2 - 0.02 * sit);
    b.pelvis.rotation.set(0.02 * walk, s * 0.10 * walk * big, sx * 1.9);
    b.chest.rotation.set(bx + breathe * 0.007, by - s * 0.20 * walk * big, bz - sx * 0.6);
    b.head.rotation.set(headX - bx * 0.8, headY - by * 0.9 + s * 0.08 * walk * big, headZ - bz * 0.5);
    this.gaze.x = clamp((hy - headY) * 0.9, -0.3, 0.3); this.gaze.y = clamp((headX - nod - hx) * 0.5, -0.15, 0.15);

    this.arm('l', 1, this.L.x, breathe); this.arm('r', -1, this.R.x, breathe);
    this.steps(stand, walk, sit, p.phase, dt, still, gait);
    // Bending happens in the hips first, then in the back.
    if (seat) { b.pelvis.rotation.x += seat.lean * 0.45; b.chest.rotation.x -= seat.lean * 0.25; }
    // The hips sink just enough for both feet to reach the floor, which gives the walk its natural rise and fall.
    const reach = (this.T + this.S) * 0.994, P = b.pelvis.position, up = 0.05; let low = P.y;
    if (sit < 0.6) this.goal.forEach((q, i) => { const hx = b.lHip.position.x * (i ? -1 : 1), lim = q.y + up + Math.sqrt(Math.max(0.05, reach * reach - (q.x - hx - P.x) ** 2 - (q.z - P.z) ** 2)), h2 = clamp(0.5 + (0.5 * (low - lim)) / 0.012, 0, 1); low = low + (lim - low) * h2 - 0.012 * h2 * (1 - h2); });
    P.y += (low - P.y) * (1 - ss(sit, 0.2, 0.6));
    this.leg('l', 1, this.goal[0]); this.leg('r', -1, this.goal[1]);
  }

  /** Where each foot has to be: planted on the floor while he stands (with a small step when he has turned away from it), or striding. */
  private steps(stand: number, walk: number, sit: number, phase: number, dt: number, still: boolean, g: Gait | null) {
    const c = g ? Math.cos(g.yaw) : 1, s = g ? Math.sin(g.yaw) : 0, S = g ? g.scale : 1, big = g ? g.stride : 1, drift = g ? g.drift : 0;
    const spot = (i: number) => { const k = i ? -1 : 1; return { x: (0.112 + 0.026 * sit) * k, z: -0.012 + k * 0.018 * (1 + sit) + 0.355 * sit, yaw: k * 0.16 }; };
    const slack = 1 + 0.5 * sit, brisk = 0.34 - 0.13 * sit;   // rolling along on a chair he shuffles: short, quick steps
    const lift = [0, 0], tip = [0, 0], here = [spot(0), spot(1)];
    if (g) {
      const out = (q: { x: number; z: number; yaw: number }) => ({ x: g.x + (q.x * c + q.z * s) * S + g.vx * 0.12, z: g.z + (q.z * c - q.x * s) * S + g.vz * 0.12, yaw: g.yaw + q.yaw });
      const err = this.feet.map((f, i) => { const o = out(spot(i)); return Math.hypot(o.x - f.x, o.z - f.z) / (0.075 * slack) + Math.abs(wrap(o.yaw - f.yaw)) / (0.30 * slack); });
      this.feet.forEach((f, i) => {
        const o = out(spot(i));
        const u = (((phase * STRIDE) / (Math.PI * 2) + (i ? 0.75 : 0.25)) % 1 + 1) % 1;
        if (!f.ok || g.snap || still) { Object.assign(f, o); f.s = 1; f.air = false; f.ok = true; }
        else if (walk > 0.12) {   // walking: the shoe stays where it landed until it lifts, then swings to the next spot
          f.s = 1;
          if (u < 0.6) f.air = false;
          else {
            const w = (u - 0.6) / 0.4; if (!f.air) { f.air = true; f.w0 = Math.min(w, 0.9); f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }
            const e = ss(w, f.w0, 1), k = i ? -1 : 1, A = 0.30 * big - 0.012, lx = 0.085 * k + Math.sin(drift) * A, lz = Math.cos(drift) * A;
            f.x = f.fx + (g.x + (lx * c + lz * s) * S - f.fx) * e; f.z = f.fz + (g.z + (lz * c - lx * s) * S - f.fz) * e; f.yaw = f.fyaw + wrap(g.yaw + k * 0.06 + clamp(drift, -0.6, 0.6) * 0.4 - f.fyaw) * e;
          }
        }
        else if (f.air) { f.air = false; f.s = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }   // stopped in the middle of a step: finish it
        else if (f.s >= 1 && stand + sit > 0.5 && err[i] > 1 && err[i] >= err[1 - i] && this.feet[1 - i].s > 0.85) { f.s = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }
        if (f.s < 1) {
          f.s = Math.min(1, f.s + dt / brisk); const e = ss(f.s, 0, 1); f.x = f.fx + (o.x - f.fx) * e; f.z = f.fz + (o.z - f.fz) * e; f.yaw = f.fyaw + wrap(o.yaw - f.fyaw) * e;
          lift[i] = Math.sin(f.s * Math.PI) * 0.042; tip[i] = Math.sin(f.s * Math.PI * 2) * 0.20;
        }
        const dx = (f.x - g.x) / S, dz = (f.z - g.z) / S; here[i] = { x: dx * c - dz * s, z: dx * s + dz * c, yaw: wrap(f.yaw - g.yaw) };
      });
    }
    this.goal.forEach((q, i) => {
      const k = i ? -1 : 1, h = here[i]; const on = g ? 1 : 1 - walk; q.x = h.x * on + (g ? 0 : 0.085 * k * walk); q.y = 0.075 + lift[i] * (stand + sit); q.z = h.z * on; q.pitch = tip[i] * (stand + sit); q.yaw = h.yaw * on + (g ? 0 : 0.06 * k * walk);
      if (walk > 0) {
        const u = (((phase * STRIDE) / (Math.PI * 2) + (k === 1 ? 0.25 : 0.75)) % 1 + 1) % 1, A = 0.30 * big;   // heel down at 0, pushes off at 0.6, swings to 1
        let fz: number, fy = 0, fp: number;
        if (u < 0.6) { const off = ss(u, 0.38, 0.6); fz = A - (2 * A * u) / 0.6 + off * 0.045 * big; fy = off * 0.085 * big; fp = -0.32 * big * (1 - ss(u, 0, 0.12)) + off * 0.75 * big; }
        else { const w = (u - 0.6) / 0.4, e = ss(w, 0, 1); fz = -A + 0.045 * big * (1 - e) + 2 * A * e; fy = 0.085 * big * (1 - e) + Math.sin(w * Math.PI) * 0.055 * (0.5 + 0.5 * big); fp = (0.75 * (1 - ss(w, 0, 0.6)) - 0.32 * ss(w, 0.5, 1)) * big; }
        if (!g) q.z += (fz - 0.012) * walk;
        else if (u < 0.6) { const roll = ss(u, 0.38, 0.6) * 0.045 * big * walk; q.x += Math.sin(q.yaw) * roll; q.z += Math.cos(q.yaw) * roll; }   // rolling over the toes
        else { const roll = (1 - ss(u, 0.6, 1)) * 0.045 * big * walk; q.x += Math.sin(q.yaw) * roll; q.z += Math.cos(q.yaw) * roll; }
        q.y += fy * walk; q.pitch += fp * walk;
      }
    });
  }

  private q1 = new Quaternion(); private q2 = new Quaternion(); private q3 = new Quaternion(); private mx = new Matrix4(); private eu = new Euler();
  private a = new Vector3(); private e = new Vector3(); private X = new Vector3(); private Y = new Vector3(); private Zv = new Vector3(); private d1 = new Vector3(); private d2 = new Vector3();

  /** Two straight bones that must end at `d`, bending towards `pole`. Leaves the first bone's direction in d1, the second's in d2 and the joint's frame in q1. */
  private twoBone(d: Vector3, pole: Vector3, l1: number, l2: number, back: 1 | -1) {
    const len = clamp(d.length(), Math.abs(l1 - l2) + 0.06, (l1 + l2) * 0.997); d.normalize();
    pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, -1).addScaledVector(d, d.z); pole.normalize();
    const c = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1), sn = Math.sqrt(1 - c * c);
    this.d1.copy(d).multiplyScalar(c).addScaledVector(pole, sn); this.d2.copy(d).multiplyScalar(len).addScaledVector(this.d1, -l1).normalize();
    this.Y.copy(this.d1).negate(); this.Zv.copy(this.d2).addScaledVector(this.d1, -this.d2.dot(this.d1));
    if (this.Zv.lengthSq() < 1e-8) this.Zv.copy(pole).negate(); this.Zv.normalize().multiplyScalar(back);
    this.X.crossVectors(this.Y, this.Zv); this.q1.setFromRotationMatrix(this.mx.makeBasis(this.X, this.Y, this.Zv));
    return Math.acos(clamp(this.d1.dot(this.d2), -1, 1));
  }

  private arm(n: 'l' | 'r', k: 1 | -1, h: number[], breathe: number) {
    const b = this.b, r = this.rest, clav = b[`${n}Clav`], lift = ss(h[1], 1.22, 1.62), reach = ss(h[2], 0.15, 0.45);
    clav.rotation.set(0, -k * reach * 0.16, k * (lift * 0.30 + breathe * 0.008 - 0.02));
    // from chest space into the collar bone's space
    this.a.set(h[0] * k, h[1], h[2]).sub(r.chest).sub(clav.position).applyQuaternion(this.q2.copy(clav.quaternion).invert()).sub(b[`${n}Sh`].position);
    this.e.set(h[3] * k, h[4], h[5]).applyQuaternion(this.q2);
    const bend = this.twoBone(this.a, this.e, this.U, this.F, 1);
    this.q2.setFromUnitVectors(DOWN, this.d1); this.q3.copy(this.q2).invert().multiply(this.q1);
    const tw = wrap(2 * Math.atan2(this.q3.y, this.q3.w)), turn = h[6] * k;
    b[`${n}Sh`].quaternion.copy(this.q2).multiply(this.q3.setFromAxisAngle(UPV, tw * 0.3)); b[`${n}Sh2`].rotation.set(0, tw * 0.7, 0);
    b[`${n}El`].rotation.set(-bend, 0, 0); b[`${n}El2`].rotation.set(0, turn * 0.6, 0);
    b[`${n}Hand`].quaternion.setFromAxisAngle(UPV, turn * 0.4).multiply(this.q3.setFromEuler(this.eu.set(-h[8], 0, -k * h[7])));
    const fan = [0.10, 0.02, -0.06, -0.15];
    ['Idx', 'Mid', 'Rng', 'Pky'].forEach((f, i) => {
      const c = h[10 + i]; b[n + f].rotation.set(-fan[i] * h[14], 0, -k * c * 0.85); b[`${n}${f}2`].rotation.z = -k * Math.max(0, c) * 1.15; b[`${n}${f}3`].rotation.z = -k * Math.max(0, c) * 0.75;
    });
    const c = h[9]; b[`${n}Thumb`].rotation.set(c * 0.30, 0, -k * c * 0.55); b[`${n}Thumb2`].rotation.set(c * 0.45, 0, -k * c * 0.35); b[`${n}Thumb3`].rotation.set(c * 0.55, 0, -k * c * 0.25);
  }

  private leg(n: 'l' | 'r', k: 1 | -1, { x, y, z, pitch, yaw }: { x: number; y: number; z: number; pitch: number; yaw: number }) {
    const b = this.b, pel = b.pelvis;
    const hip = this.a.copy(b[`${n}Hip`].position).applyQuaternion(pel.quaternion).add(pel.position), pin = this.q2.copy(pel.quaternion).invert();
    const d = this.X.set(x, y, z).sub(hip).applyQuaternion(pin).clone(); this.e.set(0.12 * k, 0, 1).applyQuaternion(pin);
    const bend = this.twoBone(d, this.e, this.T, this.S, -1), H = b[`${n}Hip`], K = b[`${n}Knee`];
    H.quaternion.copy(this.q1); K.quaternion.setFromAxisAngle(RIGHT, bend);
    this.q2.copy(pel.quaternion).multiply(H.quaternion).multiply(K.quaternion).invert();
    b[`${n}Foot`].quaternion.copy(this.q2.multiply(this.q3.setFromEuler(this.eu.set(pitch, yaw, 0, 'YXZ')))); this.eu.order = 'XYZ';
  }
}
