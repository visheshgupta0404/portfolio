/**
 * Moves the host around the flat like a person with weight: he turns his body, sets off, keeps an even pace, slows down in
 * time and turns to you as he arrives. The steps are counted from the ground he really covers, so his feet never slide.
 */
export interface Gait {
  /** Where he is, which way he faces, and how big he is drawn. */
  x: number; z: number; yaw: number; scale: number;
  /** 0 standing … 1 walking; length of his steps (1 = normal); direction he moves in, seen from his body. */
  amount: number; stride: number; drift: number;
  /** Speeding up (+) or slowing down (−) forwards in m/s², sideways pull in a bend, and how fast he turns. */
  push: number; bank: number; turn: number;
  vx: number; vz: number;
  /** He was put somewhere else just now, not walked there. */
  snap: boolean;
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const ss = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Ground covered by one full pair of normal steps, in metres. */
export const CYCLE = 0.92;

export class Walker {
  readonly g: Gait = { x: 0, z: 0, yaw: 0, scale: 0.92, amount: 0, stride: 0.5, drift: 0, push: 0, bank: 0, turn: 0, vx: 0, vz: 0, snap: true };
  /** Walking phase, as the walking pose counts it. */
  phase = 0; private ax = 0; private az = 0;
  left = 0;
  get speed() { return Math.hypot(this.g.vx, this.g.vz); }
  get walking() { return this.g.amount > 0.02 || this.left > 0.05; }

  place(x: number, z: number, yaw: number) { Object.assign(this.g, { x, z, yaw, amount: 0, stride: 0.5, drift: 0, push: 0, bank: 0, turn: 0, vx: 0, vz: 0, snap: true }); this.left = this.ax = this.az = 0; }

  /** Moved by something else for now (his chair, or getting up from it), but with the speed that goes with it, so he can walk on from there. */
  carry(x: number, z: number, yaw: number, dt: number) {
    const g = this.g, k = 1 - Math.exp(-dt * 20); g.snap = false;
    if (dt > 0.001) { g.vx += ((x - g.x) / dt - g.vx) * k; g.vz += ((z - g.z) / dt - g.vz) * k; g.turn += (wrap(yaw - g.yaw) / dt - g.turn) * k; }
    g.x = x; g.z = z; g.yaw = wrap(yaw); g.amount *= 1 - k; g.push *= 1 - k; g.bank *= 1 - k; this.left = this.ax = this.az = 0;
  }

  /** Heads for (x, z) and faces `face` once there. `free`: how free he is to go (0 while getting up from a chair). */
  step(x: number, z: number, face: number, dt: number, free = 1) {
    const n = Math.max(1, Math.ceil(dt * 90)), h = Math.min(dt, 0.1) / n; this.g.snap = false;
    for (let i = 0; i < n; i++) this.tick(x, z, face, h, free);
  }

  private tick(x: number, z: number, face: number, h: number, free: number) {
    const g = this.g, dx = x - g.x, dz = z - g.z, far = Math.hypot(dx, dz); this.left = far;
    if (h <= 0) return;
    const way = far > 1e-4 ? Math.atan2(dx, dz) : g.yaw, off = Math.abs(wrap(way - g.yaw));
    // An unhurried pace; quicker when there is a long way to go. He first turns towards where he is going.
    const pace = clamp(0.80 + far * 0.32, 1.0, 1.65) * free * (far > 0.45 ? 1 - 0.85 * ss(off, 0.5, 1.7) : 1);
    const v = Math.min(pace, Math.sqrt(2 * 1.5 * far), far * 3.2), tx = far > 1e-4 ? (dx / far) * v : 0, tz = far > 1e-4 ? (dz / far) * v : 0;
    let ax = (tx - g.vx) * 7, az = (tz - g.vz) * 7; const a = Math.hypot(ax, az), most = 3.4; if (a > most) { ax *= most / a; az *= most / a; }
    const give = 1 - Math.exp(-h * 11); this.ax += (ax - this.ax) * give; this.az += (az - this.az) * give; ax = this.ax; az = this.az;   // a body leans into its push: the force builds up, it does not switch on
    g.vx += ax * h; g.vz += az * h; g.x += g.vx * h; g.z += g.vz * h;
    const speed = Math.hypot(g.vx, g.vz);
    // He looks where he walks, and starts turning to you over the last steps.
    const go = ss(far, 0.12, 0.65), want = wrap(face + wrap(way - face) * go), w = 5.0;
    g.turn += (wrap(want - g.yaw) * w * w - g.turn * 2 * w) * h; g.turn = clamp(g.turn, -3.0, 3.0); g.yaw = wrap(g.yaw + g.turn * h);
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw), soft = 1 - Math.exp(-h * 9);
    g.push += (ax * s + az * c - g.push) * soft; g.bank += (g.turn * speed - g.bank) * soft;
    g.amount += (ss(speed, 0.06, 0.42) - g.amount) * (1 - Math.exp(-h * 12));
    g.stride += (clamp(0.42 + speed * 0.55, 0.42, 1.2) - g.stride) * soft;
    if (speed > 0.05) g.drift += wrap(wrap(Math.atan2(g.vx, g.vz) - g.yaw) - g.drift) * (1 - Math.exp(-h * 14));
    if (g.amount < 0.01) this.phase = (Math.round(this.phase / Math.PI - 0.33 + 0.5) - 0.17) * Math.PI;   // the next walk begins with a foot about to lift
    this.phase += (speed * h) / (CYCLE * g.stride) * Math.PI;
  }
}
