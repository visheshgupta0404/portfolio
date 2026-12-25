import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  Points, RepeatWrapping, SRGBColorSpace, ShaderMaterial, type Material, type Texture,
} from 'three';
import { DOOR_H, WALL_H, WALL_T, type DoorDef, type RoomDef } from './layout';
import { CPU, blank } from '../game/paint';
import { tex as drawn } from '../game/textures';
import { walnut } from '../workshop/textures';
import { boxShape, planeShape } from './solids';

/** The architecture of the home: raised ceilings with hidden light, walnut doors, slim windows, ribbed glass, and the city outside. */
const std = (color: string, roughness = 0.6, metalness = 0, map: Texture | null = null) => new MeshStandardMaterial({ color, roughness, metalness, map });
const put = (p: Object3D, geo: BufferGeometry, m: Material, x: number, y: number, z: number, shadow = false) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; p.add(o); return o; };
const box = (p: Object3D, w: number, h: number, d: number, m: Material, x: number, y: number, z: number, shadow = false) => put(p, boxShape(w, h, d), m, x, y, z, shadow);
const paint = (w: number, h: number, f: (q: CanvasRenderingContext2D) => void) => {
  const c = blank(); c.width = w; c.height = h; f(c.getContext('2d', CPU)!);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
};

export const black = std('#15161a', 0.45, 0.5);   // window bars and door frames
const steel = std('#a9adb5', 0.3, 0.9);

let ribs: Texture | null = null; const panes = new Map<string, Material>();
/** Ribbed glass, lit by the room behind it: its light comes through, its shapes do not. `n`: how many times the ribs repeat. */
const ribbed = (tint: string, k: number, n: number) => {
  const key = `${tint}${k}${n}`; let m = panes.get(key); if (m) return m;
  ribs ??= paint(512, 64, (q) => { for (let i = 0; i < 32; i++) { const g = q.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, '#3a3a3a'); g.addColorStop(0.3, '#f4f4f4'); g.addColorStop(0.55, '#a8a8a8'); g.addColorStop(1, '#2c2c2c'); q.fillStyle = g; q.fillRect(i * 16, 0, 16, 64); } });
  const t = ribs.clone(); t.wrapS = RepeatWrapping; t.repeat.x = n;
  panes.set(key, m = new MeshStandardMaterial({ color: '#30333a', roughness: 0.12, metalness: 0.2, emissive: new Color(tint).multiplyScalar(0.55 * k), emissiveMap: t, map: t })); return m;
};

let falloff: Texture | null = null;
/** A raised ceiling with light hidden in its edge. Returns the height the round lamp hangs at. */
export function ceiling(p: Object3D, r: RoomDef): number {
  const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, dark = r.id === 'gaming' || r.id === 'lab' || r.id === 'server';
  const rim = r.id === 'hall' ? 0.45 : 0.85, up = TRAY, iw = w - rim * 2, id = d - rim * 2, tone = dark ? '#2a2c35' : '#b9b1a6', body = std(tone, 0.95);
  for (const [bw, bd, x, z] of [[w, rim, cx, r.z0 + rim / 2], [w, rim, cx, r.z1 - rim / 2], [rim, id, r.x0 + rim / 2, cz], [rim, id, r.x1 - rim / 2, cz]] as const) put(p, planeShape(bw, bd), body, x, WALL_H, z).rotation.x = Math.PI / 2;
  put(p, planeShape(iw, id), body, cx, WALL_H + up, cz).rotation.x = Math.PI / 2;
  falloff ??= paint(8, 128, (q) => { const g = q.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#777'); g.addColorStop(1, '#000'); q.fillStyle = g; q.fillRect(0, 0, 8, 128); });
  const glow = new MeshBasicMaterial({ color: new Color(r.light).multiplyScalar(1.25) });
  const soft = new MeshBasicMaterial({ map: falloff, color: new Color(r.light).multiplyScalar(dark ? 0.32 : 0.4), blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true });
  for (const [len, across, x, z, ry] of [[iw, id, cx, r.z0 + rim, 0], [iw, id, cx, r.z1 - rim, Math.PI], [id, iw, r.x0 + rim, cz, Math.PI / 2], [id, iw, r.x1 - rim, cz, -Math.PI / 2]] as const) {
    const g = new Group(); g.position.set(x, WALL_H, z); g.rotation.y = ry; p.add(g);
    put(g, planeShape(len, up), body, 0, up / 2, 0); box(g, len, 0.022, 0.012, glow, 0, 0.03, 0.01);
    const a = Math.min(1.1, across / 2), s = put(g, planeShape(len, a), soft, 0, up - 0.004, a / 2); s.rotation.x = -Math.PI / 2; s.raycast = () => {};
  }
  return WALL_H + up - 0.03;
}
/** How far the middle of a ceiling is raised. */
export const TRAY = 0.24;

/** A walnut door with a long steel handle; the Project room's doors have a ribbed glass panel. `hinge` space: x 0…w, both faces at z ±0.0225. */
export function dressDoor(hinge: Object3D, leaf: Mesh, d: DoorDef) {
  const w = d.w - 0.02, cx = d.w / 2, H = DOOR_H - 0.02, hx = d.w - 0.085;
  leaf.material = doorM ??= std('#d3b190', 0.5, 0, walnut());
  for (const s of [-1, 1]) {
    const f = s * 0.0225;
    if (d.a === 'lab' || d.b === 'lab') {
      const o = put(hinge, planeShape(w - 0.24, H - 0.3), ribbed('#7fb0ff', 0.8, 1), cx, DOOR_H / 2, f + s * 0.003); if (s < 0) o.rotation.y = Math.PI;
      for (const e of [-1, 1]) { box(hinge, 0.02, H - 0.28, 0.01, black, cx + e * (w / 2 - 0.12), DOOR_H / 2, f + s * 0.005); box(hinge, w - 0.22, 0.02, 0.01, black, cx, DOOR_H / 2 + e * (H / 2 - 0.15), f + s * 0.005); }
    } else for (const y of [0.55, 1.1]) box(hinge, w, 0.006, 0.004, black, cx, y, f);
    put(hinge, new CylinderGeometry(0.013, 0.013, 0.62, 12), steel, hx, 1.0, f + s * 0.055);
    for (const y of [0.76, 1.24]) box(hinge, 0.014, 0.014, 0.055, steel, hx, y, f + s * 0.028);
  }
}
let doorM: Material | null = null;

/** Slim black window bars. `g` space: x along the wall. Small windows also get a sill. */
export function bars(g: Object3D, len: number, y0: number, y1: number, sill: boolean) {
  const h = y1 - y0, thick = WALL_T + 0.04, n = Math.max(2, Math.round(len / 1.95));
  for (const y of [y0, y1]) box(g, len + 0.08, 0.055, thick, black, 0, y, 0, true);
  for (const s of [-1, 1]) box(g, 0.055, h, thick, black, s * len / 2, (y0 + y1) / 2, 0, true);
  for (let i = 1; i < n; i++) box(g, 0.026, h, 0.07, black, -len / 2 + (len / n) * i, (y0 + y1) / 2, 0, true);
  if (sill) box(g, len + 0.2, 0.04, WALL_T + 0.24, black, 0, y0 - 0.02, 0);
}

/** One face of the ribbed glass strip in the wall between two rooms. `side` +1 faces +x; `tint` is the light of the room behind it. */
export function glassWall(p: Object3D, x: number, z0: number, z1: number, side: 1 | -1, tint: string) {
  const len = z1 - z0, g = new Group(); g.position.set(x, 0, (z0 + z1) / 2); g.rotation.y = side * Math.PI / 2; p.add(g);
  put(g, planeShape(len, 2.6), ribbed(tint, 1.1, len), 0, 1.4, 0.086);
  for (const y of [0.1, 2.7]) box(g, len + 0.06, 0.05, 0.03, black, 0, y, 0.09);
  for (const q of [-1, 0, 1]) box(g, 0.04, 2.6, 0.03, black, q * len / 2, 1.4, 0.09);
}

/** The city around the building: real blocks with lit windows, streets far below and traffic on them. */
export interface City { facade: Texture; tick(t: number): void; set(top: Color, bottom: Color, night: number): void }
export function city(p: Object3D): City {
  let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const G = -34, PITCH = 13, u = { top: { value: new Color() }, bottom: { value: new Color() }, night: { value: 0.3 }, t: { value: 0 }, map: { value: null as Texture | null } };
  const lit: [string, number][] = [];   // chosen now, painted later: the same dice go on to place the houses
  for (let y = 0; y < 32; y++) { const floor = rnd() < 0.12; for (let x = 0; x < 32; x++) { const on = rnd() < (floor ? 0.85 : 0.34); lit.push([on ? ['#ffcf85', '#ffe2b0', '#ffb968', '#cfe3ff', '#fff3dc'][rnd() * 5 | 0] : '#12141c', on ? 0.45 + rnd() * 0.55 : 1]); } }
  const tex = u.map.value = drawn(1024, 1024, (q) => {
    q.fillStyle = '#000'; q.fillRect(0, 0, 1024, 1024);
    lit.forEach(([color, k], i) => { q.fillStyle = color; q.globalAlpha = k; q.fillRect((i % 32) * 32 + 6, (i / 32 | 0) * 32 + 7, 20, 17); q.globalAlpha = 1; });
  }, 1, [1, 1]);
  tex.anisotropy = 8; tex.name = 'gaming';   // seen through its window first
  const P: number[] = [], U: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], tops: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], n: number, uv: number[], k: number) => { const i = P.length / 3; P.push(...a, ...b, ...c, ...d); U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); for (let j = 0; j < 4; j++) { N.push(n); C.push(k); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const block = (x: number, z: number, w: number, d: number, y0: number, y1: number, k: number) => {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, ou = rnd() * 32 | 0, ov = rnd() * 32 | 0, q = (l: number) => [ou / 32, ov / 32, (ou + Math.max(2, Math.round(l / 0.5))) / 32, (ov + Math.round((y1 - y0) / 0.8)) / 32];
    quad([a, y0, e], [b, y0, e], [b, y1, e], [a, y1, e], 0.6, q(w), k); quad([b, y0, c], [a, y0, c], [a, y1, c], [b, y1, c], 0.6, q(w), k);
    quad([b, y0, e], [b, y0, c], [b, y1, c], [b, y1, e], 1.15, q(d), k); quad([a, y0, c], [a, y0, e], [a, y1, e], [a, y1, c], 1.0, q(d), k);
    quad([a, y1, e], [b, y1, e], [b, y1, c], [a, y1, c], -1, [0, 0, 0, 0], k);
  };
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const x = i * PITCH, z = j * PITCH, r = Math.hypot(x, z); if (r > 76 || (Math.abs(x) < 34 && Math.abs(z) < 34)) continue;
    const near = r < 50, tall = !near && rnd() < 0.3, h = near ? 14 + rnd() * 17 : tall ? 40 + rnd() * 15 : 22 + rnd() * 16, w = 6.5 + rnd() * 3, d = 6.5 + rnd() * 3, k = 0.45 + rnd() * 1.0;
    block(x, z, w, d, G, G + h, k); if (tall) { block(x, z, w * 0.62, d * 0.62, G + h, G + h + 4 + rnd() * 4, k); tops.push(x, G + h + 8.6, z); } else if (rnd() < 0.5) block(x + w * 0.2, z, w * 0.3, d * 0.3, G + h, G + h + 1.6, k * 0.8);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setAttribute('face', new BufferAttribute(new Float32Array(N), 1)); g.setAttribute('tint', new BufferAttribute(new Float32Array(C), 1)); g.setIndex(I);
  const m = new ShaderMaterial({
    uniforms: u, vertexShader: 'attribute float face, tint; varying vec3 w; varying vec2 v; varying float f, k; void main(){ w = position; v = uv; f = face; k = tint; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, bottom; uniform float night; uniform sampler2D map; varying vec3 w; varying vec2 v; varying float f, k;
      void main(){ vec3 wall = (bottom * 0.045 + top * 0.20) * k * abs(f); vec3 lit = f > 0.0 ? texture2D(map, v).rgb * mix(0.55, 1.25, night) : vec3(0.0);
        vec3 c = wall + lit + vec3(1.0, 0.55, 0.22) * exp(-(w.y + 34.0) / 6.0) * 0.30; float d = length(w.xz);
        gl_FragColor = vec4(mix(c, bottom * 0.62 + top * 0.1, smoothstep(34.0, 86.0, d) * 0.62), 1.0); }`,
  });
  p.add(new Mesh(g, m));
  const ground = new Mesh(planeShape(156, 156), new ShaderMaterial({
    uniforms: u, vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `uniform vec3 top, bottom; varying vec3 w; void main(){ vec2 a = abs(fract(w.xz / 13.0) - 0.5) * 13.0; float s = max(smoothstep(4.4, 5.6, a.x), smoothstep(4.4, 5.6, a.y)); float d = length(w.xz);
      vec3 c = mix(top * 0.2 + 0.004, vec3(0.42, 0.22, 0.09), s * 0.75); gl_FragColor = vec4(mix(c, bottom * 0.62 + top * 0.1, smoothstep(24.0, 92.0, d) * 0.72), 1.0); }`,
  })); ground.rotation.x = -Math.PI / 2; ground.position.y = G; p.add(ground);
  // traffic: white lights one way, red the other
  const n = 520, cp = new Float32Array(n * 3), cd = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const lane = (Math.floor(rnd() * 12) - 6) * PITCH + PITCH / 2, way = rnd() < 0.5 ? -1 : 1, ax = rnd() < 0.5 ? 1 : 0; cp.set([lane + way * 0.9, rnd() * 150, 0], i * 3); cd.set([way * (3 + rnd() * 3), ax, rnd()], i * 3); }
  const cg = new BufferGeometry(); cg.setAttribute('position', new BufferAttribute(cp, 3)); cg.setAttribute('run', new BufferAttribute(cd, 3));
  const cars = new Points(cg, new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `uniform float t; attribute vec3 run; varying vec3 c; void main(){ float a = mod(position.y + run.x * t, 150.0) - 75.0; vec3 q = run.y > 0.5 ? vec3(a, -33.6, position.x) : vec3(position.x, -33.6, a);
      vec4 e = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * e; bool to = dot(q.xz, run.y > 0.5 ? vec2(run.x, 0.0) : vec2(0.0, run.x)) < 0.0; c = to ? vec3(1.0, 0.9, 0.7) : vec3(1.0, 0.12, 0.06); gl_PointSize = clamp(210.0 / -e.z, 2.0, 8.0); }`,
    fragmentShader: 'varying vec3 c; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c * 1.5, smoothstep(0.5, 0.1, r)); }',
  })); cars.frustumCulled = false; p.add(cars);
  const tg = new BufferGeometry(); tg.setAttribute('position', new BufferAttribute(new Float32Array(tops), 3));
  const lamps = new Points(tg, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'void main(){ vec4 e = viewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * e; gl_PointSize = clamp(300.0 / -e.z, 3.0, 9.0); }', fragmentShader: 'uniform float t; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.6,0.12,0.08) * (0.45 + 0.55 * smoothstep(-0.2, 0.6, sin(t * 2.0))), smoothstep(0.5, 0.05, r)); }' })); p.add(lamps);
  return { facade: tex, tick: (t) => { u.t.value = t; }, set: (a, b, k) => { u.top.value.copy(a); u.bottom.value.copy(b); u.night.value = k; } };
}
