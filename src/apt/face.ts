/**
 * What his face does: where he looks, when he blinks, how he smiles and how his mouth moves while he talks.
 * Only numbers, so it can be tested without a picture; me.ts turns them into shapes.
 */
export interface FaceState { jaw: number; close: number; smile: number; round: number; raise: number; /** One brow higher than the other. */ tilt: number; /** 0 open, 1 shut. */ lid: number; x: number; y: number }
/** How a mouth stands while a sound is made: how far open, how round, how wide. */
export interface Mouth { open: number; round: number; wide: number }
export interface FaceInput {
  t: number; dt: number; talk: number;
  /** No movement wanted: one friendly face. */
  still?: boolean;
  /** Where the eyes have to turn beyond the head. */
  gaze?: { x: number; y: number };
  /** The pointer rests on him. */
  hover?: boolean;
  /** Something good just happened (0 to 1). */
  joy?: number;
  /** The mouth of a real recording, while one plays. */
  voice?: Mouth | null;
}

/** Repeatable chance: the same moment looks the same on every visit. */
export const chance = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** A mouth that says something, without a recording: about three syllables a second, each with a sound of its own, and short rests between phrases. */
export function babble(t: number, talk: number): Mouth & { close: number } {
  const say = talk * clamp(Math.sin(t * 1.1) * 2 + 1.2), turn = (t * 19 + 1.7 * Math.sin(t * 2.3)) / (Math.PI * 2), n = Math.floor(turn), u = turn - n;
  const loud = Math.sin(u * Math.PI) ** 1.3 * (0.5 + 0.5 * chance(n)) * say, sound = chance(n + 0.37);   // "o" and "u", "e" and "i", or "a"
  const lips = chance(n + 0.71) < 0.3 ? Math.max(0, 1 - Math.min(u, 1 - u) / 0.16) * say : 0;             // m, b and p close them for a moment
  return { open: loud * (sound < 0.3 ? 0.5 : sound < 0.62 ? 0.42 : 0.95), round: sound < 0.3 ? loud * 0.9 : 0, wide: sound >= 0.3 && sound < 0.62 ? loud * 0.6 : 0, close: say * (0.46 + 0.5 * lips) };
}

export class FaceLife {
  readonly now: FaceState = { jaw: 0, close: 0, smile: 0.25, round: 0, raise: 0, tilt: 0, lid: 0, x: 0, y: 0 };
  private blinkAt = -9; private nextBlink = 1.6; private n = 0;
  private lookUntil = 0; private look = { x: 0, y: 0 };
  private spoke = -99; private lit = 0; private last = 0;

  tick(i: FaceInput): FaceState {
    const f = this.now, { t } = i, dt = Math.min(Math.max(i.dt, 0), 0.1);
    if (i.still) return Object.assign(f, { jaw: 0, close: 0, smile: 0.35, round: 0, raise: 0, tilt: 0, lid: 0, x: 0, y: 0 });
    if (t < this.last - 1) { this.blinkAt = this.spoke = -99; this.nextBlink = this.lookUntil = t; } this.last = t;
    const joy = clamp(i.joy ?? 0), hover = i.hover ? 1 : 0, speaking = i.voice ? Math.max(i.voice.open, i.voice.round) > 0.04 : i.talk > 0.3;
    const to = (key: keyof FaceState, v: number, speed: number) => { f[key] += (v - f[key]) * (1 - Math.exp(-dt * speed)); };

    // ---- eyes: never quite still. They rest on you in small quick jumps, and now and then on something else ----
    if (t >= this.lookUntil) {
      const n = ++this.n, away = !hover && !joy && chance(n) < 0.14, w = away ? 0.24 : 0.045, x = (chance(n + 0.2) * 2 - 1) * w, y = (chance(n + 0.6) * 2 - 1) * w * 0.5;
      if (Math.abs(x - this.look.x) > 0.16 && t - this.blinkAt > 0.8) this.nextBlink = Math.min(this.nextBlink, t);   // people blink when they look somewhere else
      this.look = { x, y }; this.lookUntil = t + (away ? 0.5 + chance(n + 0.4) * 0.5 : 0.35 + chance(n + 0.4) ** 2 * 1.5);
    }
    to('x', clamp(this.look.x + (i.gaze?.x ?? 0), -0.4, 0.4), 42); to('y', clamp(this.look.y + (i.gaze?.y ?? 0), -0.22, 0.22), 42);

    // ---- blinking: shut quickly, open a little slower; sometimes twice ----
    if (t >= this.nextBlink) { this.blinkAt = t; this.nextBlink = t + (chance(this.n + t) < 0.16 ? 0.32 : 2.1 + chance(t) * 3.4); }
    const b = t - this.blinkAt, shut = b < 0 || b > 0.2 ? 0 : b < 0.075 ? b / 0.075 : 1 - (b - 0.075) / 0.125;
    this.lit += (joy - this.lit) * (1 - Math.exp(-dt * 7));
    f.lid = Math.max(clamp(shut * shut * (3 - 2 * shut)), 0.10 * this.lit);   // a real smile reaches the eyes (the lower lids come up with the cheeks)

    // ---- mouth ----
    if (speaking) this.spoke = t;
    const m = i.voice ? { ...i.voice, close: 0.46 * clamp(1 - i.voice.open * 1.6) } : babble(t, i.talk), quiet = t - this.spoke;
    if (speaking) { to('jaw', m.open * (1 - 0.4 * this.lit), 26); to('round', m.round, 20); to('close', m.close * (1 - this.lit), 26); to('smile', Math.max(0.12 + m.wide * 0.8, this.lit, hover * 0.4), 9); }
    else {
      // Done talking: he keeps smiling a moment, then rests with his lips together; every now and then the big smile comes back.
      const big = Math.max(this.lit, hover, quiet < 2.2 || Math.sin(t * 0.52 + 0.8) > 0.55 ? 1 : 0);
      to('jaw', 0.25 * this.lit, 10); to('round', 0, 14); to('close', 1 - big, 5); to('smile', Math.max(0.28 + 0.22 * big, this.lit), 5);
    }

    // ---- brows ----
    const stress = i.voice ? clamp(i.voice.open * 1.4 - 0.5) * 0.5 : i.talk * Math.max(0, Math.sin(t * 1.9)) * Math.max(0, Math.sin(t * 0.8));
    to('raise', Math.max(stress * 0.7, hover * 0.9, this.lit * 0.75), 9); to('tilt', hover * 0.45 * (1 - this.lit) + stress * 0.15 * Math.sign(Math.sin(t * 0.37)), 7);
    return f;
  }
}
