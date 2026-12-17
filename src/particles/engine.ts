import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, MathUtils, PerspectiveCamera, Points, Scene,
  ShaderMaterial, Sphere, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { MODES, type Shape } from './shapes/core';
import { morphFragment, morphVertex, starFragment, starVertex } from './shaders';

export interface Placement { x: number; y: number; scale: number }
export interface EngineOptions { count: number; size: number; reducedMotion: boolean }

/**
 * One Points object morphing between two target shapes on the GPU.
 * The CPU only copies a new pair of shapes into the buffers when the pair changes.
 */
export class ParticleEngine {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(35, 1, 0.1, 100);
  private scene = new Scene();
  private geo = new BufferGeometry();
  private mat: ShaderMaterial;
  private starMat: ShaderMaterial;
  private points: Points;
  private n: number;
  private pairKey = '';
  private frameTimes: number[] = [];
  private lowPower = false;
  view = { w: 1, h: 1 };

  constructor(canvas: HTMLCanvasElement, private opts: EngineOptions) {
    this.n = opts.count;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(new Color('#05060a'));
    this.camera.position.z = 10;

    const n = this.n;
    const rand = new Float32Array(n * 4);
    for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
    const dyn = (len: number, size: number) => new BufferAttribute(new Float32Array(len * size), size).setUsage(DynamicDrawUsage);
    this.geo.setAttribute('position', dyn(n, 3));
    this.geo.setAttribute('posB', dyn(n, 3));
    this.geo.setAttribute('colA', dyn(n, 3));
    this.geo.setAttribute('colB', dyn(n, 3));
    this.geo.setAttribute('aMeta', dyn(n, 2));
    this.geo.setAttribute('aRand', new BufferAttribute(rand, 4));
    this.geo.boundingSphere = new Sphere(new Vector3(), 100);

    this.mat = new ShaderMaterial({
      vertexShader: morphVertex,
      fragmentShader: morphFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uProgress: { value: 0 }, uTime: { value: 0 }, uAudio: { value: 0 }, uSize: { value: opts.size }, uPR: { value: 1 },
        uMouse: { value: new Vector3(99, 99, 0) }, uMouseOn: { value: 0 }, uOpacity: { value: 1 },
        uDrift: { value: opts.reducedMotion ? 0 : 1 }, uMotion: { value: opts.reducedMotion ? 0 : 1 },
        uModeA: { value: 0 }, uModeB: { value: 0 }, uVel: { value: 0 },
        uOffA: { value: new Vector4(0, 0, 0, 1) }, uOffB: { value: new Vector4(0, 0, 0, 1) },
        uTheme: { value: 0 }, uGlitch: { value: 0 }, uStyle: { value: 0 },
        uBurst: { value: new Vector4(0, 0, 0, -99) }, uRipple: { value: new Vector4(0, 0, 0, -99) }, uPushR: { value: 0.75 }, uPushS: { value: 0.28 },
      },
    });
    this.points = new Points(this.geo, this.mat);
    this.scene.add(this.points);

    // faint star layer
    const S = 3200, sp = new Float32Array(S * 3), seed = new Float32Array(S);
    for (let i = 0; i < S; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 40; sp[i * 3 + 1] = (Math.random() - 0.5) * 24; sp[i * 3 + 2] = -4 - Math.random() * 24;
      seed[i] = Math.random();
    }
    const sg = new BufferGeometry();
    sg.setAttribute('position', new BufferAttribute(sp, 3));
    sg.setAttribute('aSeed', new BufferAttribute(seed, 1));
    sg.boundingSphere = new Sphere(new Vector3(), 100);
    this.starMat = new ShaderMaterial({
      vertexShader: starVertex, fragmentShader: starFragment, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uScroll: { value: 0 }, uOpacity: { value: 1 }, uPar: { value: new Vector2() } },
    });
    this.scene.add(new Points(sg, this.starMat));
  }

  resize() {
    const pr = Math.min(devicePixelRatio, this.lowPower ? 1 : 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    const h = 2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)) * this.camera.position.z;
    this.view = { w: h * this.camera.aspect, h };
    this.mat.uniforms.uPR.value = pr;
    this.starMat.uniforms.uPR.value = pr;
  }

  /** Load shapes a and b into the buffers (only when the pair actually changes). */
  setPair(key: string, a: Shape, b: Shape, style = 0) {
    this.mat.uniforms.uStyle.value = style;
    if (key === this.pairKey) return;
    this.pairKey = key;
    const g = this.geo.attributes;
    (g.position.array as Float32Array).set(a.pos);
    (g.posB.array as Float32Array).set(b.pos);
    (g.colA.array as Float32Array).set(a.col);
    (g.colB.array as Float32Array).set(b.col);
    const meta = g.aMeta.array as Float32Array;
    for (let i = 0; i < this.n; i++) { meta[i * 2] = a.meta[i]; meta[i * 2 + 1] = b.meta[i]; }
    for (const k of ['position', 'posB', 'colA', 'colB', 'aMeta']) g[k].needsUpdate = true;
    this.mat.uniforms.uModeA.value = MODES.indexOf(a.mode);
    this.mat.uniforms.uModeB.value = MODES.indexOf(b.mode);
  }

  private theme = 0;
  private themeTarget = 0;
  private glitch = 0;
  private dark = new Color('#05060a');
  private light = new Color('#eef1f6');
  private clear = new Color('#05060a');

  /** Day/night: particles recolour in a wave across the screen. */
  setTheme(light: boolean) { this.themeTarget = light ? 1 : 0; }
  triggerGlitch() { this.glitch = 1; }
  private clock = 0;
  /** Screen point (-1..1) to the z=0 world plane. */
  private world(x: number, y: number) { return [(x * this.view.w) / 2, (y * this.view.h) / 2] as const; }
  /** Click: blow particles away from a screen point; they fall back on their own. */
  burst(x: number, y: number) { const [wx, wy] = this.world(x, y); (this.mat.uniforms.uBurst.value as Vector4).set(wx, wy, 0, this.clock); }
  /** Hover: a glowing ring wave from a world point. */
  ripple(wx: number, wy: number) {
    const r = this.mat.uniforms.uRipple.value as Vector4;
    if (this.clock - r.w > 0.9) r.set(wx, wy, 0, this.clock);
  }
  /** 0..1 loudness from the ambient sound; smoothed here. */
  audioLevel = 0;
  private audio = 0;

  update(s: {
    progress: number; placeA: Placement; placeB: Placement; time: number; velocity: number;
    scroll: number; mouse: { x: number; y: number; on: number; down: boolean }; opacity: number;
  }) {
    const u = this.mat.uniforms;
    const step = this.opts.reducedMotion ? 1 : 0.022;
    this.theme += Math.max(-step, Math.min(step, this.themeTarget - this.theme));
    u.uTheme.value = this.theme;
    this.clear.copy(this.dark).lerp(this.light, Math.min(1, Math.max(0, this.theme * 1.25 - 0.1)));
    this.renderer.setClearColor(this.clear);
    this.starMat.uniforms.uOpacity.value = 1 - this.theme;
    this.glitch *= 0.94;
    u.uGlitch.value = this.glitch < 0.02 ? 0 : this.glitch;
    u.uPushR.value += ((s.mouse.down ? 1.7 : 0.75) - u.uPushR.value) * 0.12;
    u.uPushS.value += ((s.mouse.down ? 1.4 : 0.28) - u.uPushS.value) * 0.12;
    this.audio += ((this.opts.reducedMotion ? 0 : this.audioLevel) - this.audio) * 0.2;
    u.uAudio.value = this.audio < 0.005 ? 0 : this.audio;
    u.uProgress.value = s.progress;
    u.uTime.value = s.time;
    this.clock = s.time;
    u.uVel.value = this.opts.reducedMotion ? 0 : s.velocity;
    u.uOpacity.value = s.opacity;
    (u.uOffA.value as Vector4).set(s.placeA.x, s.placeA.y, 0, s.placeA.scale);
    (u.uOffB.value as Vector4).set(s.placeB.x, s.placeB.y, 0, s.placeB.scale);
    (u.uMouse.value as Vector3).set((s.mouse.x * this.view.w) / 2, (s.mouse.y * this.view.h) / 2, 0);
    u.uMouseOn.value = this.opts.reducedMotion ? 0 : s.mouse.on;
    if (!this.opts.reducedMotion) {
      this.points.rotation.y += (s.mouse.x * 0.16 - this.points.rotation.y) * 0.04;
      this.points.rotation.x += (-s.mouse.y * 0.08 - this.points.rotation.x) * 0.04;
    }
    this.starMat.uniforms.uTime.value = s.time;
    this.starMat.uniforms.uScroll.value = s.scroll * 0.002;
    if (!this.opts.reducedMotion) {
      const par = this.starMat.uniforms.uPar.value as Vector2;
      par.x += (-s.mouse.x * 0.35 - par.x) * 0.03;
      par.y += (-s.mouse.y * 0.2 - par.y) * 0.03;
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Auto low-power mode: if frames are slow early on, halve particles and drop pixel ratio. */
  trackFrame(dtMs: number) {
    if (this.lowPower || this.frameTimes.length > 120) return;
    this.frameTimes.push(dtMs);
    if (this.frameTimes.length === 120) {
      const sorted = [...this.frameTimes].sort((a, b) => a - b);
      if (sorted[60] > 26) {
        this.lowPower = true;
        this.geo.setDrawRange(0, Math.floor(this.n / 2));
        this.resize();
        console.info('[particles] low-power mode on');
      }
    }
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
