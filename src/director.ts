import Lenis from 'lenis';
import type { ParticleEngine, Placement } from './particles/engine';
import type { Shape } from './particles/shapes/core';
import { buildShape } from './particles/shapes/registry';
import { locate, sceneCenters } from './particles/scroll';
import type { Scene } from './story/render';

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isPhone = () => innerWidth < 800;
export const finePointer = matchMedia('(pointer: fine)').matches;

/** Transition style used when morphing INTO scene i (see shaders.ts): every chapter changes differently. */
const STYLE_INTO = [4, 1, 2, 3, 5, 4, 2, 3, 5, 1, 2, 4, 3, 5];
const styleInto = (i: number) => STYLE_INTO[i % STYLE_INTO.length];

/**
 * Owns the animation loop. Scroll decides which two scenes the particles morph between;
 * a temporary "override" (hover on a skill, easter eggs) can take over and then hand back.
 */
export class Director {
  readonly lenis: Lenis | null = reducedMotion ? null : new Lenis({ autoRaf: false, lerp: 0.09 });
  private centers: number[] = [];
  private cache = new Map<string, Promise<Shape>>();
  private ov: { from: Shape; to: Shape; k: number; t: number; target: number; spec: string } | null = null;
  private ovToken = 0;
  private mouse = { x: 0, y: 0, on: 0, last: 0, down: false };
  private current = { a: 0, b: 0, p: 0 };
  readonly scrollProgress = { value: 0 };
  private listeners: ((k: number) => void)[] = [];
  private lastScene = -1;

  constructor(
    private engine: ParticleEngine,
    readonly scenes: Scene[],
    private shapes: Shape[],
    private start: Shape,
    private count: number,
  ) {
    this.measure();
    let timer = 0;
    addEventListener('resize', () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => { engine.resize(); this.measure(); }, 120);
    });
    new ResizeObserver(() => this.measure()).observe(document.body);

    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      this.mouse.y = -((e.clientY / innerHeight) * 2 - 1);
      this.mouse.last = performance.now();
    }, { passive: true });
    // Hold the mouse on empty space to scatter particles; release and they re-form.
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && !(e.target as Element).closest('a,button,input,.card,.chip,[role=dialog]')) this.mouse.down = true;
    });
    addEventListener('pointerup', () => { this.mouse.down = false; });
    // Click (or tap) on empty space: the particles burst away from that point and re-form.
    addEventListener('click', (e) => {
      if ((e.target as Element).closest('a,button,input,textarea,select,label,.card,.chip,[role=dialog],nav,footer')) return;
      if (getSelection()?.toString()) return;
      engine.burst((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    });
  }

  private measure() { this.centers = sceneCenters(this.scenes.map((s) => s.el)); }

  onSceneChange(fn: (k: number) => void) { this.listeners.push(fn); }

  scrollTo(target: HTMLElement | number) {
    if (this.lenis) this.lenis.scrollTo(target, { duration: 1.6 });
    else if (typeof target === 'number') scrollTo(0, target);
    else target.scrollIntoView();
  }

  private place(i: number): Placement {
    if (i < 0) return { x: 0, y: 0, scale: 1 };
    const { w, h } = this.engine.view;
    if (isPhone()) return { x: 0, y: h * 0.23, scale: Math.min(0.72, w / 5.6) };
    // Editor open: keep the shape in the part of the screen the panel doesn't cover.
    if (document.documentElement.classList.contains('editing')) return { x: -w * 0.22, y: 0, scale: Math.min(0.95, h / 5.6, (w * 0.4) / 4) };
    const dir = this.scenes[i].side === 'left' ? 1 : -1;
    return { x: dir * w * 0.24, y: 0, scale: Math.min(1.05, h / 5.4, (w * 0.4) / 4) };
  }

  private shapeFor(spec: string, color: string): Promise<Shape> {
    const key = `${spec}|${color}`;
    if (!this.cache.has(key)) this.cache.set(key, buildShape(spec, this.count, color, 99));
    return this.cache.get(key)!;
  }

  /** Temporarily morph into another shape (e.g. a skill name). Resolves when started. */
  async morphTo(spec: string, color: string) {
    const token = ++this.ovToken;
    const shape = await this.shapeFor(spec, color);
    if (token !== this.ovToken) return;
    const k = this.current.p < 0.5 ? this.current.a : this.current.b;
    const showing = this.ov && this.ov.t > 0.5 ? this.ov.to : this.shapes[k];
    this.ov = { from: showing, to: shape, k, t: 0, target: 1, spec };
  }

  /** Morph back to the scroll-driven scene. */
  release() {
    this.ovToken++;
    if (!this.ov) return;
    if (this.ov.from !== this.shapes[this.ov.k]) { this.ov.from = this.shapes[this.ov.k]; this.ov.t = 1; }
    this.ov.target = 0;
  }

  get overriding() { return !!this.ov; }

  /** A glowing ring wave across the shape on screen (used when hovering project cards). */
  pulse() {
    const k = this.current.p < 0.5 ? this.current.a : this.current.b;
    const pl = this.place(k);
    this.engine.ripple(pl.x, pl.y);
  }

  /** Swap a scene's shape after load (e.g. real GitHub data arrives). */
  replaceShape(i: number, shape: Shape) {
    if (i < 0 || i >= this.shapes.length) return;
    this.shapes[i] = shape;
    this.ver++;
  }
  private ver = 0;

  start_() {
    const INTRO_MS = reducedMotion ? 1 : 2600;
    const t0 = performance.now();
    let last = t0, vel = 0;
    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      this.lenis?.raf(now);
      this.engine.trackFrame(now - last);
      last = now;
      const scroll = this.lenis ? this.lenis.scroll : scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      this.scrollProgress.value = Math.min(1, scroll / max);
      vel += (Math.max(-1, Math.min(1, (this.lenis?.velocity ?? 0) / 60)) - vel) * 0.1;

      const intro = Math.min(1, (now - t0) / INTRO_MS);
      let key: string, A: Shape, B: Shape, pa: Placement, pb: Placement, p: number, style: number;
      if (intro < 1) {
        key = `intro|${this.ver}`; A = this.start; B = this.shapes[0]; pa = this.place(-1); pb = this.place(0); p = intro; style = 4;
      } else {
        this.current = locate(scroll, this.centers);
        const near = this.current.p < 0.5 ? this.current.a : this.current.b;
        if (near !== this.lastScene) { this.lastScene = near; this.listeners.forEach((f) => f(near)); }
        if (this.ov && near !== this.ov.k) this.release();           // scrolled away: hand back
        if (this.ov) {
          const o = this.ov;
          const speed = reducedMotion ? 1 : dt / 900;
          o.t += Math.max(-speed, Math.min(speed, o.target - o.t));
          if (o.t >= 1 && o.from !== this.shapes[o.k]) { o.from = this.shapes[o.k]; }  // seamless: t=1 shows "to" either way
          key = `ov|${o.k}|${o.spec}|${o.from === this.shapes[o.k] ? 's' : 'x'}`;
          A = o.from; B = o.to; pa = pb = this.place(o.k); p = o.t; style = 4;
          if (o.target === 0 && o.t <= 0) this.ov = null;
        } else {
          const { a, b } = this.current;
          key = `${a}|${b}|${this.ver}`; A = this.shapes[a]; B = this.shapes[b]; pa = this.place(a); pb = this.place(b); p = this.current.p;
          style = styleInto(Math.max(a, b));
        }
      }
      this.engine.setPair(key, A, B, reducedMotion ? 0 : style);
      this.mouse.on += ((now - this.mouse.last < 1500 ? 1 : 0) - this.mouse.on) * 0.05;
      this.engine.update({
        progress: p, placeA: pa, placeB: pb, time: now / 1000, velocity: vel,
        scroll, mouse: this.mouse, opacity: isPhone() ? 0.6 : 1,
      });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
