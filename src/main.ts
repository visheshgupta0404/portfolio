import Lenis from 'lenis';
import './styles.css';
import { loadContent } from './data/source';
import { renderStory, type Scene } from './story/render';
import { ParticleEngine, webglAvailable, type Placement } from './particles/engine';
import { buildShape } from './particles/shapes/registry';
import { cloud } from './particles/shapes/library';
import { mulberry32 } from './particles/shapes/core';
import { locate, sceneCenters } from './particles/scroll';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = () => innerWidth < 800;

async function boot() {
  const content = await loadContent();
  document.documentElement.style.setProperty('--accent', content.settings.accent);
  const scenes = renderStory(content, document.getElementById('story')!, document.getElementById('nav')!);
  setupReveal();

  const loader = document.getElementById('loader')!;
  if (!webglAvailable()) {
    document.body.classList.add('no-webgl');
    loader.remove();
    return;
  }

  const count = Math.round(content.settings.particles * (isPhone() ? 0.4 : 1));
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const engine = new ParticleEngine(canvas, { count, size: content.settings.particleSize, reducedMotion: reduced });
  engine.resize();

  await document.fonts.ready;
  const shapes = await Promise.all(scenes.map((s, i) => buildShape(s.spec, count, s.color, i + 11)));
  const start = cloud({ n: count, color: content.settings.accent, rng: mulberry32(3) });
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 800);

  runLoop(engine, scenes, shapes, start);
}

function runLoop(engine: ParticleEngine, scenes: Scene[], shapes: Awaited<ReturnType<typeof buildShape>>[], start: ReturnType<typeof cloud>) {
  const lenis = reduced ? null : new Lenis({ autoRaf: false, lerp: 0.09 });
  let centers = sceneCenters(scenes.map((s) => s.el));

  const place = (i: number): Placement => {
    if (i < 0) return { x: 0, y: 0, scale: 1 };
    const { w, h } = engine.view;
    if (isPhone()) return { x: 0, y: h * 0.23, scale: Math.min(0.72, w / 5.6) };
    const dir = scenes[i].side === 'left' ? 1 : -1;
    return { x: dir * w * 0.24, y: 0, scale: Math.min(1.05, h / 5.4, (w * 0.4) / 4) };
  };

  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { engine.resize(); centers = sceneCenters(scenes.map((s) => s.el)); }, 120);
  });
  new ResizeObserver(() => { centers = sceneCenters(scenes.map((s) => s.el)); }).observe(document.body);

  const mouse = { x: 0, y: 0, on: 0, last: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = -((e.clientY / innerHeight) * 2 - 1);
    mouse.last = performance.now();
  }, { passive: true });

  const INTRO_MS = reduced ? 1 : 2600;
  const t0 = performance.now();
  let last = t0, vel = 0;

  const frame = (now: number) => {
    lenis?.raf(now);
    engine.trackFrame(now - last);
    last = now;
    const scroll = lenis ? lenis.scroll : scrollY;
    vel += (Math.max(-1, Math.min(1, (lenis?.velocity ?? 0) / 60)) - vel) * 0.1;

    let a: number, b: number, p: number;
    const intro = Math.min(1, (now - t0) / INTRO_MS);
    if (intro < 1) { a = -1; b = 0; p = intro; }
    else ({ a, b, p } = locate(scroll, centers));

    engine.setPair(`${a}|${b}`, a < 0 ? start : shapes[a], shapes[b]);
    mouse.on += ((now - mouse.last < 1500 ? 1 : 0) - mouse.on) * 0.05;
    engine.update({
      progress: p, placeA: place(a), placeB: place(b), time: now / 1000, velocity: vel,
      scroll, mouse, opacity: isPhone() ? 0.6 : 1,
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function setupReveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.18 });
  document.querySelectorAll('.copy').forEach((el) => io.observe(el));
}

boot().catch((err) => {
  console.error(err);
  document.getElementById('loader')?.remove();
  document.body.classList.add('no-webgl');
});
