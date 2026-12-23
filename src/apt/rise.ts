/**
 * Getting up from the desk, as one movement you can also play backwards: hands off the keys and a look over the shoulder,
 * the chair rolls back and turns to the right, a lean with both hands on the armrests, then up and out in one go.
 * The chair rolls on a little by itself afterwards.
 */
export interface Seat {
  /** 1 sitting … 0 standing. */ sit: number;
  /** Hands on the keyboard, hands on the armrests (what is left hangs or speaks). */ keys: number; arms: number;
  /** Bending forward from the hips. */ lean: number;
  /** How much he is looking at you. */ look: number;
}
export interface Rise extends Seat { x: number; z: number; yaw: number; chair: { x: number; z: number; yaw: number; sink: number } }

export const SEAT = { x: -7.4, z: -5.93 }, ASIDE = { x: -6.42, z: -5.42, yaw: 1.12 };
/** Seconds until he is on his feet, and until the chair is still. */
export const ON_FEET = 2.25, REST = 3.5;
const STEP_OUT = 0.33;
/** Where he stands the moment he is up. */
export const STOOD = { x: ASIDE.x + Math.sin(ASIDE.yaw) * STEP_OUT, z: ASIDE.z + Math.cos(ASIDE.yaw) * STEP_OUT, yaw: ASIDE.yaw };

const lin = (u: number, a: number, b: number) => Math.min(1, Math.max(0, (u - a) / (b - a)));
const ss = (u: number, a: number, b: number) => { const t = lin(u, a, b); return t * t * (3 - 2 * t); };
/** A push that rolls out: quick to start, slow to stop. */
const roll = (p: number) => 1 - (1 - p) ** 2.4 * (1 + 2.4 * p);

export function rising(u: number): Rise {
  // One push back and one to the side: first clear of the desk, then across, turning on the way.
  const back = roll(lin(u, 0.32, 1.25)), over = roll(lin(u, 0.46, 1.62)), turn = roll(lin(u, 0.44, 1.66));
  const yaw = Math.PI + (ASIDE.yaw - Math.PI) * turn, x = SEAT.x + (ASIDE.x - SEAT.x) * over, z = SEAT.z + (ASIDE.z - SEAT.z) * back;
  // He leans before he lifts, and is already on his way when he straightens up.
  const out = STEP_OUT * lin(u, 1.45, ON_FEET) ** 1.7, sit = 1 - ss(u, 1.58, 2.18);
  const sx = Math.sin(ASIDE.yaw), sz = Math.cos(ASIDE.yaw), kick = 0.17 * roll(lin(u, 1.72, REST - 0.2));
  return {
    x: x + sx * out, z: z + sz * out, yaw, sit,
    keys: 1 - ss(u, 0.06, 0.34), arms: ss(u, 0.24, 0.62) * (1 - ss(u, 1.86, 2.16)),
    lean: 0.10 * ss(u, 0.34, 0.60) * (1 - ss(u, 0.7, 1.1)) + 0.52 * ss(u, 1.18, 1.66) * (1 - ss(u, 1.74, ON_FEET + 0.05)), look: ss(u, 0.0, 0.42),
    chair: { x: x - sx * kick, z: z - sz * kick, yaw: yaw - 0.34 * roll(lin(u, 1.78, REST)), sink: 0.014 * sit },
  };
}
