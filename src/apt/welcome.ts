/**
 * Someone rang the doorbell. He switches the light on, comes to the door, opens it, says hello, and walks ahead of you into the
 * About me room. This keeps the time and knows the places; main.ts moves him, the door and the light.
 */
export const COMES_FROM = { x: -7.3, z: -0.35 }, AT_DOOR = { x: -9.15, z: -0.2 };
/** Down the hallway and through the door of the About me room. */
const WAY: readonly [number, number][] = [[-7.15, -0.35], [-7.0, -2.0]];
/** Seconds after the ring: the light comes on, the door opens, he speaks, he turns to go ahead, and you follow. */
export const LIGHT = 0.35, OPENS = 1.15, HELLO = 1.7, TURNS = 3.1, FOLLOW = 0.85;
/** He walks a little faster than usual: he should not be in your way. */
export const BRISK = 1.22;
const NEAR = 0.45, WAIT = 4;

export class Welcome {
  /** Seconds since the bell rang; below zero: nobody rang. */
  t = -1; private waited = 0; private leg = -1; private said = false;
  get on() { return this.t >= 0; }
  /** He is walking ahead of you. */
  get leading() { return this.on && this.leg >= 0; }
  get open() { return this.t >= OPENS; }
  /** 0 to 1: the light behind the door and over it. */
  get light() { const k = Math.min(1, Math.max(0, (this.t - LIGHT) / 0.5)); return k * k * (3 - 2 * k); }
  /** Returns whether he has to set off now. Ringing again while he is on his way changes nothing. */
  ring(): boolean { if (this.on) return false; this.t = 0; this.waited = 0; this.leg = -1; this.said = false; return true; }
  end() { this.t = -1; this.leg = -1; }
  /** `ready`: he can be seen. Until then the door stays shut, for four seconds at most. Returns true at the moment he says hello. */
  tick(dt: number, ready: boolean): boolean {
    if (!this.on) return false;
    if (!ready && this.t + dt >= OPENS && this.t < OPENS && this.waited < WAIT) { this.waited += dt; return false; }
    this.t += dt;
    if (this.said || this.t < HELLO) return false;
    return (this.said = true);
  }
  /** You are coming in: he goes ahead. */
  lead() { if (this.on && this.leg < 0) this.leg = 0; }
  /** Where he is heading from (x, z). `stand`: his place in the About me room. */
  target(x: number, z: number, stand: readonly [number, number]): readonly [number, number] {
    if (this.leg < 0) return [AT_DOOR.x, AT_DOOR.z];
    while (this.leg < WAY.length && Math.hypot(WAY[this.leg][0] - x, WAY[this.leg][1] - z) < NEAR) this.leg++;
    return WAY[this.leg] ?? stand;
  }
}
