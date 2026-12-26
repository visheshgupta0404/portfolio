import { Bone, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Pose } from '../workshop/guide';
import type { Gait } from './walker';
import type { Seat } from './rise';

/**
 * How the host moves. Hands reach for places near the body and the shoulder, elbow and forearm follow, the way arms
 * really work; feet stay planted while the weight shifts. A hand travels in a curve, quickest halfway, with the arm first,
 * then the wrist, then the fingers; and what has weight swings on a little when he stops.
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
const REST = hand([0.260, 0.892, 0.034], [0.38, 0, -1], -0.10, 0.05, 0.02, [0.20, 0.24, 0.34, 0.42, 0.50], 0.1);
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
const BELLY = hand([0.165, 1.050, 0.270], [0.45, -0.6, -0.6], 0.0, 0.10, 0.0, [0.25, 0.34, 0.42, 0.48, 0.54], 0.1);
const CLASP_UNDER = hand([0.098, 1.000, 0.200], [1, -0.2, -0.5], -0.25, 0.18, 0.0, [0.30, 0.42, 0.48, 0.54, 0.60], 0);
const CLASP_OVER = hand([0.098, 1.022, 0.235], [1, -0.2, -0.5], -0.25, 0.22, 0.0, [0.25, 0.46, 0.52, 0.58, 0.64], 0);

const THUMB = hand([0.190, 1.225, 0.345], [0.35, -1, -0.35], 0.10, 0.02, 0.12, [-0.12, 1.30, 1.36, 1.40, 1.42], 0);
const PEACE = hand([0.285, 1.475, 0.225], [0.65, -1, -0.10], 0.05, -0.04, 0, [0.95, 0.0, 0.0, 1.36, 1.42], 1.5);
const SHRUG = hand([0.335, 1.140, 0.225], [0.30, -0.9, -0.5], 1.32, -0.12, 0, [0.05, 0.16, 0.22, 0.28, 0.34], 0.7);
const FIST_UP = hand([0.300, 1.800, 0.105], [0.9, -0.5, -0.1], 0.10, 0, 0, [0.80, 1.30, 1.36, 1.40, 1.42], 0);

/** `lift`: shoulders up, `bow`: the back leans forward, `tip`: the head leans to one side, `shake`: laughing or cheering. */
interface Gesture { r: Hand | 'show' | 'point'; l: Hand | null; time: number; beat: number; nod?: number; look?: [number, number]; lift?: number; bow?: number; tip?: number; shake?: number }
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
/** How long he points at one thing. */
const POINT: Gesture = { r: 'point', l: REST, time: 2.7, beat: 0.12 };
/** What he does when you click him, or when you find a secret. */
const PLAYS = {
  thumbs: { r: THUMB, l: REST, time: 2.2, beat: 0.25, nod: 1, tip: 0.06 },
  heart: { r: HEART, l: REST, time: 2.4, beat: 0, bow: 0.16, nod: 0.8 },
  peace: { r: PEACE, l: REST, time: 2.3, beat: 0.2, tip: -0.10 },
  shrug: { r: SHRUG, l: SHRUG, time: 2.1, beat: 0.15, lift: 1, tip: 0.13 },
  laugh: { r: BELLY, l: OPEN_LOW, time: 2.4, beat: 0, bow: -0.05, shake: 1 },
  cheer: { r: FIST_UP, l: FIST_UP, time: 2.4, beat: 0, lift: 0.5, shake: 0.8 },
} satisfies Record<string, Gesture>;
export type Play = keyof typeof PLAYS;
const IDLE: Gesture[] = [{ r: REST, l: REST, time: 6, beat: 0 }, { r: CLASP_OVER, l: CLASP_UNDER, time: 8, beat: 0 }, { r: REST, l: REST, time: 6, beat: 0 }, { r: WATCH, l: REST, time: 2.3, beat: 0, look: [-0.05, 0.42] }, { r: REST, l: REST, time: 5, beat: 0 }, { r: CLASP_OVER, l: CLASP_UNDER, time: 7, beat: 0 }];

/** Follows a target like a real limb: quick to start, soft to settle, a hint of follow-through. */
class Spring {
  readonly x: number[]; readonly v: number[]; private fresh = true;
  constructor(private n: number, private hz: (i: number) => number, private damp = 0.88) { this.x = new Array<number>(n).fill(0); this.v = new Array<number>(n).fill(0); }
  to(target: number[], dt: number, snap: boolean, quick = 1) {
    if (snap || this.fresh) { for (let i = 0; i < this.n; i++) { this.x[i] = target[i]; this.v[i] = 0; } this.fresh = false; return; }
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < this.n; i++) { const w = this.hz(i) * Math.PI * 2 * quick; for (let s = 0; s < steps; s++) { this.v[i] += ((target[i] - this.x[i]) * w * w - this.v[i] * 2 * this.damp * w) * h; this.x[i] += this.v[i] * h; } }
  }
}

/** A spring that is itself pulled softly: it also gathers speed gently instead of jumping off. */
class Soft {
  private pre: Spring; private main: Spring;
  constructor(n: number, hz: (i: number) => number, damp: number) { this.pre = new Spring(n, (i) => hz(i) * 1.8, 1); this.main = new Spring(n, hz, damp); }
  get x() { return this.main.x; }
  to(target: number[], dt: number, snap: boolean) { this.pre.to(target, dt, snap); this.main.to(this.pre.x, dt, snap); }
}

/** The way a hand goes from one place to the next: a curve with one smooth rise and fall of speed. */
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (10 - 15 * t + 6 * t * t); };
class Reach {
  readonly x = new Array<number>(N).fill(0); private a = new Array<number>(N).fill(0); private key = ''; private t0 = 0; private time = 0.5; private far = 0;
  /** `key` names where he is heading; a new name starts a new movement from wherever the hand is now. */
  to(target: Hand, key: string, t: number, snap: boolean) {
    if (snap || !this.key || t < this.t0) { for (let i = 0; i < N; i++) this.x[i] = target[i]; this.key = key; this.t0 = t - 9; this.far = 0; return; }
    if (key !== this.key) {
      this.key = key; this.t0 = t; for (let i = 0; i < N; i++) this.a[i] = this.x[i];
      this.far = Math.hypot(target[0] - this.a[0], target[1] - this.a[1], target[2] - this.a[2]); this.time = clamp(0.44 + this.far * 0.85, 0.46, 0.92);   // a longer way takes longer, but not in proportion
    }
    const u = t - this.t0, arc = Math.sin(ease(u / this.time) * Math.PI) * this.far;
    // The elbow leads, the hand follows, the wrist turns after it and the fingers open last.
    for (let i = 0; i < N; i++) { const late = i < 3 ? 0.03 : i < 6 ? 0 : i < 9 ? 0.08 : 0.12 + (i - 9) * 0.012, e = ease((u - late) / this.time); this.x[i] = this.a[i] + (target[i] - this.a[i]) * e; }
    this.x[0] += arc * 0.07; this.x[2] += arc * 0.13;   // out and round, as the forearm swings about the elbow
  }
}

/** The loose weight of one arm: a slow swing of the whole arm, and the hand and fingers trailing behind the wrist. */
class Loose {
  swing = 0; aside = 0; bend = 0; tilt = 0; curl = 0; private v = [0, 0, 0, 0, 0];
  update(push: number, pull: number, vBend: number, vTilt: number, dt: number, snap: boolean) {
    if (snap) { this.swing = this.aside = this.bend = this.tilt = this.curl = 0; this.v.fill(0); return; }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, v = this.v, pend = 0.95 * Math.PI * 2, wrist = 3.4 * Math.PI * 2, fing = 2.8 * Math.PI * 2;
    const b = clamp(-vBend * 0.22, -0.28, 0.28), l = clamp(-vTilt * 0.13, -0.18, 0.18);
    for (let i = 0; i < n; i++) {
      v[0] += (-push - this.swing * pend * pend - v[0] * 0.62 * pend) * h; this.swing += v[0] * h;
      v[1] += (-pull - this.aside * pend * pend - v[1] * 0.9 * pend) * h; this.aside += v[1] * h;
      v[2] += ((b - this.bend) * wrist * wrist - v[2] * 1.15 * wrist) * h; this.bend += v[2] * h;
      v[3] += ((l - this.tilt) * wrist * wrist - v[3] * 1.3 * wrist) * h; this.tilt += v[3] * h;
      v[4] += ((this.bend * 0.55 - this.curl) * fing * fing - v[4] * 1.4 * fing) * h; this.curl += v[4] * h;
    }
  }
}

const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Turns the tour's walking phase into strides whose length matches the ground covered, so the feet do not slide. */
const STRIDE = 2;
/** How much further each foot goes behind him than in front (for a normal step). */
const BACK = 0.035;
/** How far the ankle travels forward while the foot rolls over its toes, so the toes themselves stay put. */
const TOES = 0.068;
const DOWN = new Vector3(0, -1, 0), UPV = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0);

export interface MoveInput {
  t: number; dt: number; talk: number;
  /** No movement wanted (reduced motion): hold one calm pose. */
  still?: boolean;
  /** How far he stretches his arm at what he shows (m); without it, as far as looks natural. */
  reach?: number;
  /** Just clicked: wave now. */
  hello?: boolean;
  /** Where the visitor's eyes are and what he is showing, both seen from him (standing at 0, facing +Z). */
  eye?: Vector3 | null; aim?: Vector3 | null;
  /** Counts the things he has shown so far at this stop: with every new number he points at `aim`. -1: nothing to point at now. */
  show?: number;
  /** A short gesture; a new number starts it. */
  play?: { name: Play; n: number } | null;
  /** The hand he waves and gestures with: -1 his right one, 1 his left one, when something is in the way of the other. */
  hand?: 1 | -1;
  /** How he is moving through the room, so his feet, hips and shoulders follow it. */
  gait?: Gait | null;
  /** In his chair, or getting up from it. */
  seat?: Seat | null;
}

export class Motion {
  private L = new Spring(N, (i) => (i < 6 ? 2.5 : 3.0), 0.8); private R = new Spring(N, (i) => (i < 6 ? 2.6 : 3.1), 0.8);
  private wayL = new Reach(); private wayR = new Reach(); private looseL = new Loose(); private looseR = new Loose(); private turned = 0; private beat = 0; private spin = 0; private aimWas = new Vector3(); private aimN = 0; private showWas = 1;
  private body = new Soft(8, (i) => (i === 3 ? 0.75 : i === 0 ? 1.25 : i > 3 ? 1.9 : 1.4), 0.66);   // the back swings on a little when he stops
  private g: Gesture = IDLE[0]; private from = -99; private n = 0; private mode = ''; private showN = -1; private playN = 0; private finger = [0, 0]; private raised = 0; private shaken = 0; private waveFrom = -99; private waving = false; private hand: 1 | -1 = -1; private pace = 0;
  private mood = new Soft(4, () => 1.7, 1); private hail = new Soft(1, () => 1.5, 1);   // sitting, waving, showing, telling: one flows into the next
  private feet = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, fx: 0, fz: 0, fyaw: 0, s: 1, w0: 0, air: false, ok: false }));   // where each shoe stands on the floor
  private striding = false; private stridden = 0;
  /** Where each ankle has to be now, seen from him. */
  readonly ankles = [0, 1].map(() => ({ x: 0, y: 0.075, z: 0, pitch: 0, yaw: 0 }));
  /** Where the eyes should turn beyond the head, for the face. */
  readonly gaze = { x: 0, y: 0 };
  private U: number; private F: number; private T: number; private S: number;

  constructor(private b: Bones, private rest: Record<string, Vector3>) {
    this.U = rest.lSh.distanceTo(rest.lEl); this.F = rest.lEl.distanceTo(rest.lHand);
    this.T = b.lKnee.position.length(); this.S = b.lFoot.position.length();
  }

  private start(mode: string, g: Gesture, t: number) { this.mode = mode; this.n++; this.from = t; this.g = g; }

  private choose(mode: string, list: Gesture[], t: number) {
    if (mode !== this.mode) { this.mode = mode; this.n = 0; this.from = t; this.g = list[0]; return; }
    if (t < this.from || t > this.from + this.g.time) { this.n++; this.from = t; this.g = list[this.n % list.length]; }
  }

  update(p: Pose, m: MoveInput) {
    const { t, still = false } = m, dt = Math.min(m.dt, 0.1), talk = still ? 0 : m.talk;
    this.mood.to([p.kSit, p.kWave, p.kPoint, p.kTalk], dt, still); const M = this.mood.x, gait = m.gait ?? null, pull = gait && !still ? clamp(gait.push, -3, 3) : 0;
    const seat = m.seat ?? null, sit = seat ? seat.sit : 0, held = seat ? Math.min(1, seat.keys + seat.arms) : 0, walk = Math.min(p.kWalk, 1 - sit), free = 1 - Math.min(1, held + walk), full = Math.min(1, free / Math.max(1e-3, clamp(M[1], 0, 1) + clamp(M[2] + M[3], 0, 1))),   // together never more than one whole pose, or the hands fly up as he sets off
      wave = clamp(M[1], 0, 1) * full, tell = clamp(M[2] + M[3], 0, 1) * full, big = gait ? gait.stride : 1;
    const speaking = talk > 0.3;
    // Wave for three seconds, then drop the hand and speak like everyone does.
    if ((p.kWave > 0.5 && !this.waving) || m.hello) { if (!this.waving || (m.hello && t - this.waveFrom > 3.4)) { this.waveFrom = t; this.hand = m.hand ?? -1; } }
    this.waving = p.kWave > 0.5; this.hail.to([p.kWave * (t - this.waveFrom < 2.7 ? 1 : 0)], dt, still);
    const wk = still ? wave : clamp(this.hail.x[0], 0, wave);
    const aim = m.aim ?? null, show = aim ? m.show ?? -1 : -1, play = m.play ?? null;
    if (play && play.n !== this.playN) { this.playN = play.n; this.hand = m.hand ?? -1; this.start('play', PLAYS[play.name], t); }
    let inside = t >= this.from && t < this.from + this.g.time; const playing = this.mode === 'play' && inside;
    if (!playing && show !== this.showN) { this.showN = show; if (show >= 0) { this.start('point', POINT, t); inside = true; } }   // something new to show: he points at it at once
    if (playing || (this.mode === 'point' && inside && aim)) { /* to the end */ }
    else if (still) { this.mode = 'still'; this.g = show >= 0 ? POINT : p.kPoint > 0.5 ? SHOW[0] : IDLE[0]; } else if (speaking) this.choose(p.kPoint > 0.5 ? 'show' : 'talk', p.kPoint > 0.5 ? SHOW : TALK, t); else this.choose('idle', IDLE, t);
    const g = this.g, into = t - this.from;

    // ---------- where to show something: the arm on that side reaches towards it ----------
    if (aim) { if (aim.distanceTo(this.aimWas) > 0.35) this.aimN++; this.aimWas.copy(aim); if (Math.abs(aim.x) > 0.25 || into < dt * 1.5 || still) this.showWas = aim.x > 0 ? 1 : -1; }
    const showSide = aim ? this.showWas : -1;   // 1: his left arm
    const shown = (point: boolean): Hand => {
      const at = this.along(aim ?? this.v4.set(0.9 * showSide, 1.3, 0.7), showSide === 1 ? 1 : -1, Math.min(m.reach ?? 1, point && !still ? 0.522 : 0.420), point ? 0 : 0.12);
      return hand([at.x, at.y, at.z], [0.35, -1, -0.35], point ? 0.10 : 0.95, point ? 0 : -0.20, 0, point ? [0.75, 0.0, 1.15, 1.25, 1.30] : [0.02, 0.08, 0.14, 0.20, 0.26], point ? 0 : 0.5);
    };
    const pick = (h: Gesture['r'] | null): Hand => (h === null ? REST : h === 'show' ? shown(false) : h === 'point' ? shown(true) : h);
    let gl = pick(g.l), gr = pick(g.r);
    if ((g.r === 'show' || g.r === 'point') && showSide === 1) [gl, gr] = [gr, gl];
    if (this.mode === 'play' && this.hand === 1) [gl, gr] = [gr, gl];

    // ---------- blend what he is doing ----------
    const says = still ? 0 : clamp(Math.sin(t * 1.1) * 2 + 1.2, 0, 1), much = 0.88 + 0.24 * Math.abs(Math.sin(this.n * 2.7 + 0.6));   // the hands rest when the words do; no two gestures are equally big
    const every = 0.62 + (this.n % 3) * 0.07, stroke = (lag: number) => { const a = (into - lag) / every, q = a * Math.PI * 2; return Math.sin(q + 0.45 * Math.sin(q)) * (0.6 + 0.4 * Math.sin(a * 2.4 + this.n)) * g.beat * ss(into, 0.5, 1.0) * (1 - ss(into, g.time - 0.45, g.time - 0.05)) * (0.3 + 0.7 * says); };
    const turnNow = gait && !still ? gait.turn : 0, spinNow = dt > 0.001 && !still && !gait?.snap ? clamp((turnNow - this.turned) / dt, -14, 14) : 0; this.turned = turnNow; this.spin += (spinNow - this.spin) * Math.min(1, dt * 12);
    const mixHand = (k: 1 | -1): number[] => {
      const o = new Array<number>(N).fill(0), add = (h: Hand, w: number) => { if (w > 0) for (let i = 0; i < N; i++) o[i] += h[i] * w; };
      const way = k === 1 ? this.wayL : this.wayR, lag = k === 1 ? 0.07 : 0, to = (k === 1 ? gl : gr).slice();
      if (g.beat && !still) { to[0] = 0.200 + (to[0] - 0.200) * much; to[2] *= 0.94 + 0.06 * much; }
      way.to(to, `${this.mode}${this.n}|${showSide}|${typeof g.r === 'string' ? this.aimN : 0}`, t - lag, still);
      const G = way.x.slice();
      if (!still) {   // small strokes that fall with the words, wrist after hand; and held still, a hand is never frozen
        if (g.beat) { const a = stroke(lag); G[1] += a * 0.022; G[2] -= a * 0.012; G[7] += stroke(lag + 0.09) * 0.10; }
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
      if (walk > 0) {   // the elbow bends as the arm comes forward and opens again as it falls back
        const q = p.phase * STRIDE, a = 0.06 + Math.sin(q) * k * 0.40 * big, len = 0.508 - 0.034 * big * (0.5 + 0.5 * Math.sin(q - 0.55) * k);
        add(hand([0.258 - 0.022 * big * Math.max(0, Math.sin(q) * k), 1.418 - Math.cos(a) * len, 0.008 + Math.sin(a) * len], [0.3, 0, -1], 0.10, 0.05 + a * 0.15, 0, [0.22, 0.34, 0.42, 0.50, 0.56], 0), walk);
      }
      if (wk > 0) {
        if (k === this.hand) { const w = still ? 0 : t * 9.2; add(hand([0.375 + Math.sin(w) * 0.044, 1.545 - Math.sin(w) ** 2 * 0.008, 0.190], [0.75, -1, -0.05], 0.05, -0.08, still ? 0 : Math.sin(w - 0.7) * 0.20, [0.02, 0.05, 0.07, 0.10, 0.15], 0.8), wk); }
        else add(REST, wk);
      }
      // An arm that hangs trails when he sets off or turns, and swings on when he stops. A raised one is held by its muscles.
      const loose = k === 1 ? this.looseL : this.looseR, X = k === 1 ? this.L : this.R, free = (1 - sit) * (1 - 0.8 * ss(X.x[1], 0.95, 1.2));
      const palm = this.palm[k === 1 ? 0 : 1], thumb = this.thumb[k === 1 ? 0 : 1], v = X.v, along = (q: Vector3) => v[0] * k * q.x + v[1] * q.y + v[2] * q.z;
      loose.update((pull - k * 0.23 * this.spin) * 0.62, gait && !still ? clamp(gait.bank, -2.5, 2.5) * 0.5 : 0, along(palm), along(thumb), dt, still);
      o[0] += clamp(loose.aside * k, -0.02, 0.05) * free; o[1] += Math.abs(loose.swing) * 0.12 * free; o[2] += clamp(loose.swing, -0.09, 0.09) * free;
      return o;
    };
    this.beat += ((g.beat && !still ? stroke(0.05) * 0.007 * tell : 0) - this.beat) * (still ? 1 : Math.min(1, dt * 14));
    this.pace += (walk - this.pace) * (still ? 1 : Math.min(1, dt * 2.5)); const quick = 1 + Math.min(this.pace, walk) * 0.9;   // once he is walking, the arms keep pace with the legs
    this.L.to(mixHand(1), dt, still, quick); this.R.to(mixHand(-1), dt, still, quick);

    // ---------- trunk, head and hips ----------
    const s = Math.sin(p.phase * STRIDE), stand = Math.max(0, 1 - sit - walk);
    // His weight goes from leg to leg, and leans over the leg on the side he is showing something.
    const A = this.wayL.x, B = this.wayR.x, open = 1 - walk, side = clamp((A[0] * ss(A[1], 0.95, 1.15) - B[0] * ss(B[1], 0.95, 1.15)) * 0.05, -0.016, 0.016);
    const sway = still ? 0 : ((Math.sin(t * 0.42) + 0.5 * Math.sin(t * 0.23 + 2) > 0 ? 1 : -1) * 0.018 * (1 - tell * 0.6) + side) * stand;
    const aimY = aim ? Math.atan2(aim.x, aim.z) : 0, shows = g.r === 'show' || g.r === 'point';
    const twist = shows && !gait?.snap ? clamp(aimY * 0.8 - Math.sign(aimY) * 0.76, -0.34, 0.34) * (still ? 1 : ss(into, 0.05, 0.6) * (1 - ss(into, g.time - 0.4, g.time))) : 0;   // for something beside or behind him the back turns too
    const env = still ? 1 : ss(into, 0.08, 0.45) * (1 - ss(into, g.time - 0.45, g.time - 0.05)), shake = still ? 0 : (g.shake ?? 0) * env * Math.sin(t * 21) * (0.6 + 0.4 * Math.sin(t * 3.1));
    this.raised = (g.lift ?? 0) * env; this.shaken = shake;
    const lean = (B[2] + A[2]) * 0.055 * open + (g.bow ?? 0) * env, turn = (B[2] - A[2]) * 0.26 * open + twist * stand;   // the back moves with the arms, not after them
    const eye = m.eye, seeY = eye ? clamp(wrap(Math.atan2(eye.x, eye.z)), -0.85, 0.85) : 0, seeX = eye ? clamp(-Math.atan2(eye.y - 1.62, Math.hypot(eye.x, eye.z)), -0.35, 0.35) : 0;
    const glance = aim && shows && tell + wave - wk > 0.5 && !still ? ss(into, 0.05, 0.35) * (1 - ss(into, 1.0, 1.4)) : 0;   // he looks at what he shows, then back at you
    const lookY = clamp(aimY, -0.95, 0.95), lookX = aim ? clamp(-Math.atan2(aim.y - 1.62, Math.hypot(aim.x, aim.z)), -0.35, 0.35) : 0, aware = seat ? seat.look : 1;
    const nod = still ? 0 : talk * (Math.sin(t * 5.1) * 0.022 + Math.sin(t * 2.3 + 1) * 0.020) + (g.nod ?? 0) * talk * Math.sin(ss(into, 0.4, 1.1) * Math.PI) * 0.07;
    const away = g.look && !still && stand > 0.8 ? ss(into, 0.25, 0.6) * (1 - ss(into, 1.5, 1.9)) : 0;   // a look at his watch
    const hy = ((seeY * (1 - glance) + lookY * glance) * (1 - away) + (g.look?.[0] ?? 0) * away) * aware * (1 - walk * 0.4), hx = ((seeX * (1 - glance) + lookX * glance) * (1 - away) + (g.look?.[1] ?? 0) * away) * aware;
    const bank = gait && !still ? clamp(gait.bank * 0.035, -0.07, 0.07) : 0, lead = gait && !still ? clamp(gait.turn * 0.10, -0.24, 0.24) : 0;
    this.body.to([
      pull * 0.052 + 0.02 * stand + 0.07 * walk + 0.12 * sit * (seat?.keys ?? 0) + lean, turn + lead, -sway * 0.8 - bank, sway,
      hx + nod + 0.13 * (seat?.keys ?? 0), hy, (still ? 0 : Math.sin(t * 0.7) * 0.018) - hy * 0.10 + talk * Math.sin(t * 1.3) * 0.025 + (g.tip ?? 0) * env, turn,
    ], dt, still);
    const [bx0, by, bz, sx, headX, headY, headZ] = this.body.x, bx = bx0 + (seat?.lean ?? 0), b = this.b, breathe = still ? 0 : Math.sin(t * 1.6);
    // Lowest when both feet are down, highest when he passes over one of them: one smooth wave, never a drop on the heel.
    const front = (0.30 - BACK - 0.026) * big, least = 0.110 + 0.012 * big + Math.sqrt(((this.T + this.S) * 0.994) ** 2 - front * front), most = Math.min(0.938, least + 0.036 * big), hips = least + (most - least) * (0.5 + 0.5 * Math.cos(p.phase * STRIDE * 2));
    b.pelvis.position.set(sx + s * -0.012 * walk, 0.948 * stand + hips * walk + 0.72 * sit, -Math.abs(sx) * 0.2 - 0.02 * sit);
    b.pelvis.rotation.set(0.02 * walk + clamp(bx - 0.05, -0.12, 0.12) * 0.3 * (1 - sit), s * 0.08 * walk * big, sx * 0.9);
    b.chest.rotation.set(bx + breathe * 0.007 + this.beat + shake * 0.016, by - s * 0.20 * walk * big, bz - sx * 0.3);
    b.head.rotation.set(headX - bx * 0.8 - (g.shake ?? 0) * env * 0.10 + shake * 0.010, clamp(headY - by * 0.9, -1.05, 1.05) + s * 0.08 * walk * big, headZ - bz * 0.5);
    this.gaze.x = clamp((hy - headY) * 0.9, -0.3, 0.3); this.gaze.y = clamp((headX - nod - hx) * 0.5, -0.15, 0.15);

    [1, -1].forEach((k, i) => { const on = aim && g.r === 'point' && showSide === k && !walk ? 1 : 0; this.finger[i] += (on * (still ? 1 : ss(into, 0.10, 0.60)) - this.finger[i]) * (still ? 1 : 1 - Math.exp(-dt * 9)); });
    this.arm('l', 1, this.L.x, breathe, this.looseL, aim, this.finger[0]); this.arm('r', -1, this.R.x, breathe, this.looseR, aim, this.finger[1]);
    this.steps(walk, sit, p.phase, dt, still, gait);
    // Bending happens in the hips first, then in the back.
    if (seat) { b.pelvis.rotation.x += seat.lean * 0.45; b.chest.rotation.x -= seat.lean * 0.25; }
    // The hips sink just enough for both feet to reach the floor, which gives the walk its natural rise and fall.
    const reach = (this.T + this.S) * (0.994 + 0.004 * stand), P = b.pelvis.position, up = 0.05; let low = P.y;
    if (sit < 0.6) this.ankles.forEach((q, i) => { const hx = b.lHip.position.x * (i ? -1 : 1), lim = q.y + up + Math.sqrt(Math.max(0.05, reach * reach - (q.x - hx - P.x) ** 2 - (q.z - P.z) ** 2)), soft = 0.012 - 0.008 * stand, h2 = clamp(0.5 + (0.5 * (low - lim)) / soft, 0, 1); low = low + (lim - low) * h2 - soft * h2 * (1 - h2); });
    P.y += (low - P.y) * (1 - ss(sit, 0.2, 0.6));
    this.leg('l', 1, this.ankles[0]); this.leg('r', -1, this.ankles[1]);
  }

  /** Where each foot has to be: planted on the floor while he stands (with a small step when he has turned away from it), or striding. */
  private steps(walk: number, sit: number, phase: number, dt: number, still: boolean, g: Gait | null) {
    const c = g ? Math.cos(g.yaw) : 1, s = g ? Math.sin(g.yaw) : 0, S = g ? g.scale : 1, big = g ? g.stride : 1, drift = g ? g.drift : 0;
    const spot = (i: number) => { const k = i ? -1 : 1; return { x: (0.128 + 0.010 * sit) * k, z: -0.012 + k * 0.018 * (1 + sit) + 0.355 * sit, yaw: k * 0.16 }; };
    // Turning and arriving are done in small steps that follow the body; the long even stride is for really going somewhere.
    const speed = g ? Math.hypot(g.vx, g.vz) : 1, spin = g ? Math.abs(g.turn) : 0;
    if (!g) this.striding = true; else if (g.snap || still || walk < 0.12) this.striding = false;
    else if (this.striding ? speed < 0.55 && g.push < 0.2 : speed > 0.30 && g.push > 0 && spin < 2.4 && Math.abs(drift) < 0.95) this.striding = !this.striding;
    this.stridden += ((this.striding ? 1 : 0) - this.stridden) * (still || !g ? 1 : 1 - Math.exp(-dt * 16)); const roll1 = walk * this.stridden;
    const slack = 1 + 0.5 * sit, brisk = 0.34 - 0.13 * sit;   // rolling along on a chair he shuffles: short, quick steps
    const lift = [0, 0], tip = [0, 0], here = [spot(0), spot(1)];
    if (g) {
      // He puts each foot where he will need it a moment later, already turned the way he is turning.
      const out = (q: { x: number; z: number; yaw: number }, step: number) => {
        const ahead = (step < 1 ? (1 - step) * brisk + 0.09 : 0.20) * (1 - 0.4 * sit), ty = g.yaw + g.turn * ahead * (1 - sit), tc = Math.cos(ty), ts = Math.sin(ty);
        return { x: g.x + (q.x * tc + q.z * ts) * S + g.vx * ahead, z: g.z + (q.z * tc - q.x * ts) * S + g.vz * ahead, yaw: ty + q.yaw };
      };
      const err = this.feet.map((f, i) => { const o = out(spot(i), 1); return Math.hypot(o.x - f.x, o.z - f.z) / (0.075 * slack) + Math.abs(wrap(o.yaw - f.yaw)) / (0.30 * slack); });
      this.feet.forEach((f, i) => {
        const o = out(spot(i), f.s);
        const u = (((phase * STRIDE) / (Math.PI * 2) + (i ? 0.75 : 0.25)) % 1 + 1) % 1;
        if (!f.ok || g.snap || still) { Object.assign(f, o); f.s = 1; f.air = false; f.ok = true; }
        else if (this.striding && f.s >= 1) {   // walking: the shoe stays where it landed until it lifts, then swings to the next spot
          if (u < 0.6) f.air = false;
          else {
            const w = (u - 0.6) / 0.4; if (!f.air) { f.air = true; f.w0 = Math.min(w, 0.9); f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }
            const e = ss(w, f.w0, 1), k = i ? -1 : 1, A = (0.30 - BACK + (1 - w) * 0.4) * big, dir = g.yaw + drift, wy = g.yaw + g.turn * 0.25 * (1 - w), wc = Math.cos(wy) * 0.085 * k, ws = Math.sin(wy) * 0.085 * k;   // the spot on the floor where it will land, not one that runs along with him
            f.x = f.fx + (g.x + (wc + Math.sin(dir) * A) * S - f.fx) * e; f.z = f.fz + (g.z + (Math.cos(dir) * A - ws) * S - f.fz) * e; f.yaw = f.fyaw + wrap(wy + k * 0.06 + clamp(drift, -0.6, 0.6) * 0.4 - f.fyaw) * e;
          }
        }
        else if (f.air) { f.air = false; f.s = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }   // stopped in the middle of a step: finish it
        else if (f.s >= 1 && err[i] > 1 && err[i] >= err[1 - i] && this.feet[1 - i].s > (err[i] > 2.2 ? 0.8 : 0.92)) { f.s = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; }
        if (f.s < 1) {
          f.s = Math.min(1, f.s + dt / (brisk / (1 + 0.35 * clamp(err[i] - 1, 0, 1.6) * (1 - sit)))); const e = ss(f.s, 0.10, 0.94); f.x = f.fx + (o.x - f.fx) * e; f.z = f.fz + (o.z - f.fz) * e; f.yaw = f.fyaw + wrap(o.yaw - f.fyaw) * e;
          lift[i] = Math.sin(f.s * Math.PI) * 0.050; tip[i] = Math.sin(f.s * Math.PI * 2) * 0.13;
        }
        const dx = (f.x - g.x) / S, dz = (f.z - g.z) / S; here[i] = { x: dx * c - dz * s, z: dx * s + dz * c, yaw: wrap(f.yaw - g.yaw) };
      });
    }
    this.ankles.forEach((q, i) => {
      const k = i ? -1 : 1, h = here[i]; const on = g ? 1 : 1 - walk; q.x = h.x * on + (g ? 0 : 0.085 * k * walk); q.y = 0.075 + lift[i]; q.z = h.z * on; q.pitch = tip[i]; q.yaw = h.yaw * on + (g ? 0 : 0.06 * k * walk);
      // A leg left far behind (the first step after a turn) comes up on its toes instead of pulling the hips down.
      if (g && walk > 0) { const ox = q.x - 0.092 * k, far = Math.hypot(ox, q.z), over = Math.max(0, far - 0.35), give = (over * over) / (over + 0.09) * walk; if (give > 0) { q.x -= (ox / far) * give * 0.75; q.z -= (q.z / far) * give * 0.75; q.y += give * 0.8; q.pitch += give * 2; } }
      if (roll1 > 0.001) {
        const u = (((phase * STRIDE) / (Math.PI * 2) + (k === 1 ? 0.25 : 0.75)) % 1 + 1) % 1, A = 0.30 * big;   // heel down at 0, pushes off at 0.6, swings to 1
        let fz: number, fy = 0, fp: number;
        if (u < 0.6) { const off = ss(u, 0.38, 0.6); fz = A - (2 * A * u) / 0.6 + off * TOES * big; fy = off * 0.085 * big; fp = -0.32 * big * (1 - ss(u, 0, 0.12)) + off * 0.75 * big; }
        else { const w = (u - 0.6) / 0.4, e = ss(w, 0, 1); fz = -A + TOES * big * (1 - e) + 2 * A * e; fy = 0.085 * big * (1 - e) + Math.sin(w * Math.PI) ** 2 * 0.050 * (0.5 + 0.5 * big); fp = (0.75 * (1 - ss(w, 0, 0.6)) - 0.32 * ss(w, 0.5, 1)) * big; }
        if (!g) q.z += (fz - BACK * big) * walk;
        else if (u < 0.6) { const roll = ss(u, 0.38, 0.6) * TOES * big * roll1; q.x += Math.sin(q.yaw) * roll; q.z += Math.cos(q.yaw) * roll; }   // rolling over the toes
        else { const roll = (1 - ss(u, 0.6, 1)) * TOES * big * roll1; q.x += Math.sin(q.yaw) * roll; q.z += Math.cos(q.yaw) * roll; }
        // He lands on the heel: the toes are up, so the ankle is a little higher and further back until the foot rolls flat.
        const heel = Math.max(0, -fp) / 0.32; q.x -= Math.sin(q.yaw) * 0.026 * heel * roll1; q.z -= Math.cos(q.yaw) * 0.026 * heel * roll1; q.y += 0.012 * heel * roll1;
        q.y += fy * roll1; q.pitch += fp * roll1;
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

  private v1 = new Vector3(); private v2 = new Vector3(); private v3 = new Vector3(); private v4 = new Vector3(); private v5 = new Vector3();
  /** A place in the room as seen from his chest: the space in which hands are placed. */
  private toChest(at: Vector3, out: Vector3) {
    const P = this.b.pelvis, C = this.b.chest;
    return out.copy(at).sub(P.position).applyQuaternion(this.q3.copy(P.quaternion).invert()).sub(C.position).applyQuaternion(this.q3.copy(C.quaternion).invert()).add(this.rest.chest);
  }
  /** Where to hold a hand (outward, up, forward) so that the forearm points straight at a place. `far`: how far to stretch out; `low`: hold it lower, to present rather than point. */
  private along(at: Vector3, k: 1 | -1, far: number, low: number): Vector3 {
    const n = k === 1 ? 'l' : 'r', clav = this.b[`${n}Clav`], { U, F } = this;
    const T = this.toChest(at, this.v1), S = this.v2.copy(this.b[`${n}Sh`].position).applyQuaternion(clav.quaternion).add(clav.position).add(this.rest.chest); T.x *= k; S.x *= k;
    const t = this.v3.copy(T).sub(S), away = t.length(); t.divideScalar(away || 1);
    t.set(clamp(t.x, -0.55, 1), clamp(t.y, -0.80, 0.90), Math.max(t.z, -0.22)).normalize();   // as far back as a shoulder goes
    const r = Math.min(far, Math.max(0.30, (away - 0.20) * 0.85)), bend = Math.acos(clamp((r * r - U * U - F * F) / (2 * U * F), -1, 1));   // close by he does not stretch his arm out over it
    const p = this.v4.set(0.35, -1, -0.35); p.addScaledVector(t, -p.dot(t)).normalize();
    const elbow = this.v5.copy(S).addScaledVector(t, Math.cos(bend) * U).addScaledVector(p, Math.sin(bend) * U);
    p.copy(S).addScaledVector(t, away).sub(elbow).normalize();
    return elbow.addScaledVector(p, F).setY(elbow.y - low);
  }
  private palm = [new Vector3(-1, 0, 0), new Vector3(1, 0, 0)]; private thumb = [new Vector3(0, 0, 1), new Vector3(0, 0, 1)]; private q4 = new Quaternion();
  private arm(n: 'l' | 'r', k: 1 | -1, h: number[], breathe: number, loose: Loose, aim: Vector3 | null, finger: number) {
    const b = this.b, r = this.rest, clav = b[`${n}Clav`], lift = ss(h[1], 1.22, 1.62), reach = ss(h[2], 0.15, 0.45);
    clav.rotation.set(0, -k * reach * 0.16, k * (lift * 0.30 + breathe * 0.008 - 0.02 + this.raised * 0.30 + this.shaken * 0.035));
    // from chest space into the collar bone's space
    this.a.set(h[0] * k, h[1], h[2]).sub(r.chest).sub(clav.position).applyQuaternion(this.q2.copy(clav.quaternion).invert()).sub(b[`${n}Sh`].position);
    this.e.set(h[3] * k, h[4], h[5]).applyQuaternion(this.q2);
    const bend = this.twoBone(this.a, this.e, this.U, this.F, 1);
    this.q2.setFromUnitVectors(DOWN, this.d1); this.q3.copy(this.q2).invert().multiply(this.q1);
    const tw = wrap(2 * Math.atan2(this.q3.y, this.q3.w)), turn = h[6] * k;
    b[`${n}Sh`].quaternion.copy(this.q2).multiply(this.q3.setFromAxisAngle(UPV, tw * 0.3)); b[`${n}Sh2`].rotation.set(0, tw * 0.7, 0);
    b[`${n}El`].rotation.set(-bend, 0, 0); b[`${n}El2`].rotation.set(0, turn * 0.6, 0);
    b[`${n}Hand`].quaternion.setFromAxisAngle(UPV, turn * 0.4).multiply(this.q3.setFromEuler(this.eu.set(-(h[8] + loose.tilt), 0, -k * (h[7] + loose.bend))));
    // which way the palm and the thumb point now, for the hand to trail behind its own movement
    const f = this.q4.copy(clav.quaternion).multiply(b[`${n}Sh`].quaternion).multiply(b[`${n}Sh2`].quaternion).multiply(b[`${n}El`].quaternion).multiply(this.q3.setFromAxisAngle(UPV, turn)), i0 = k === 1 ? 0 : 1; this.palm[i0].set(-k, 0, 0).applyQuaternion(f); this.thumb[i0].set(0, 0, 1).applyQuaternion(f);
    const fan = [0.10, 0.02, -0.06, -0.15];
    ['Idx', 'Mid', 'Rng', 'Pky'].forEach((f, i) => {
      const c = h[10 + i] + loose.curl * (1 + i * 0.12); b[n + f].rotation.set(-fan[i] * h[14], 0, -k * c * 0.85); b[`${n}${f}2`].rotation.z = -k * Math.max(0, c) * 1.15; b[`${n}${f}3`].rotation.z = -k * Math.max(0, c) * 0.75;
    });
    if (aim && finger > 0.001) {   // the wrist makes the last correction, so the finger really points at the thing
      const at = this.toChest(aim, this.v1).sub(this.v2.set(h[0] * k, h[1], h[2])).sub(this.v3.copy(b[`${n}Idx`].position).applyQuaternion(f)).applyQuaternion(this.q3.copy(f).invert()).normalize();
      const way = this.v2.copy(b[`${n}Idx3`].position).applyQuaternion(b[`${n}Idx2`].quaternion).add(b[`${n}Idx2`].position).applyQuaternion(b[`${n}Idx`].quaternion).normalize();
      const want = this.q2.setFromUnitVectors(way, at), angle = 2 * Math.acos(Math.min(1, Math.abs(want.w))); if (angle > 0.70) want.slerp(this.q3.identity(), 1 - 0.70 / angle);
      const hand = b[`${n}Hand`], own = this.q3.setFromEuler(this.eu.set(-(h[8] + loose.tilt), 0, -k * (h[7] + loose.bend))); hand.quaternion.setFromAxisAngle(UPV, turn * 0.4).multiply(own.slerp(want, finger));
    }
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
