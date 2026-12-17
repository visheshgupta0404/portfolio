import './styles.css';
import { loadContent, safeUrl } from './data/source';
import type { Content } from './data/types';
import { renderStory } from './story/render';
import { ParticleEngine, webglAvailable } from './particles/engine';
import { buildShape } from './particles/shapes/registry';
import { cloud } from './particles/shapes/library';
import { mulberry32 } from './particles/shapes/core';
import { Director, finePointer, isPhone, reducedMotion } from './director';
import { Loader } from './ui/loader';
import { setupRail, setupTheme, smoothAnchors, toast } from './ui/chrome';
import { setupCursor, setupMagnetic, setupScramble } from './ui/motion';
import { setupPalette, type Command } from './ui/palette';
import { setupEggs } from './ui/eggs';
import { setupEditorEntry } from './editor/entry';
import { bridge } from './editor/bridge';
import { setupTracking } from './ui/track';
import { loadGithub } from './ui/github';
import { setupContact } from './ui/contact';
import { setupDeepDive } from './ui/deepdive';
import { setupSound } from './ui/sound';
import { setupErrorReporting } from './ui/errors';

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();

setupErrorReporting();

async function boot() {
  const loaderEl = document.getElementById('loader')!;
  const content = await loadContent();
  const loader = new Loader(loaderEl, initials(content.profile.name), reducedMotion);
  loader.set(0.15);
  document.documentElement.style.setProperty('--accent', content.settings.accent);
  const scenes = renderStory(content, document.getElementById('story')!, document.getElementById('nav')!);
  setupReveal();

  if (!webglAvailable()) {
    document.body.classList.add('no-webgl');
    setupUi(content, null, () => {});
    setupExtras(content);
    void loadGithub();
    setupEditorEntry();
    await loader.done();
    return;
  }

  const count = Math.round(content.settings.particles * (isPhone() ? 0.4 : 1));
  const engine = new ParticleEngine(document.getElementById('gl') as HTMLCanvasElement,
    { count, size: content.settings.particleSize, reducedMotion });
  engine.resize();

  await document.fonts.ready;
  loader.set(0.3);
  let built = 0;
  const shapes = await Promise.all(scenes.map((s, i) => buildShape(s.spec, count, s.color, i + 11).then((sh) => {
    loader.set(0.3 + (0.7 * ++built) / scenes.length);
    return sh;
  })));
  const start = cloud({ n: count, color: content.settings.accent, rng: mulberry32(3) });

  const director = new Director(engine, scenes, shapes, start, count);
  setupUi(content, director, (light) => engine.setTheme(light));
  setupSkillHover(director, content);
  setupShapeHovers(director, content);
  setupEggs(director, () => engine.triggerGlitch(), content.profile.github);
  bridge.preview = (spec, color) => { director.morphTo(spec, color); };
  bridge.release = () => director.release();
  setupExtras(content, director);
  setupSound((v) => { engine.audioLevel = v; });
  const ghIndex = scenes.findIndex((s) => s.el.id === 'github');
  void loadGithub().then(async (weeks) => {
    if (!weeks || ghIndex < 0) return;
    director.replaceShape(ghIndex, await buildShape('github:commits', count, scenes[ghIndex].color, ghIndex + 11, { commits: weeks }));
  });
  setupEditorEntry();
  await loader.done();
  director.start_();
}

/** Analytics, contact form and project pages (work with or without WebGL). */
function setupExtras(c: Content, director?: Director) {
  setupTracking();
  setupContact(c.contact?.turnstileSiteKey ?? '');
  setupDeepDive(c.projects, (p) => {
    if (!director) return;
    if (p) director.morphTo(p.shape, p.color); else director.release();
  });
}

function setupUi(c: Content, director: Director | null, onTheme: (light: boolean) => void) {
  const theme = setupTheme(onTheme);
  document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', theme.toggle));

  const go = (id: string) => { const el = document.getElementById(id); if (el) director ? director.scrollTo(el) : el.scrollIntoView(); };
  const open = (url: string | undefined) => { const u = safeUrl(url); if (u) window.open(u, '_blank', 'noopener,noreferrer'); };
  const commands = (): Command[] => [
    { group: 'Go to', label: 'Top', run: () => go('top') },
    ...c.chapters.filter((x) => x.place === 'before').map((ch) => ({ group: 'Chapter', label: ch.title, run: () => go(ch.slug) })),
    ...c.projects.map((p, i) => ({ group: 'Project', label: `${p.title}: ${p.subtitle}`, run: () => go(i === 0 ? 'projects' : `p-${p.slug}`) })),
    ...(c.beyond.visible ? [{ group: 'Go to', label: 'Beyond code', run: () => go('beyond') }] : []),
    { group: 'Go to', label: 'Contact', run: () => go('contact') },
    ...(c.profile.resume ? [{ group: 'Action', label: 'Open resume', run: () => open(c.profile.resume) }] : []),
    {
      group: 'Action', label: 'Copy email', hint: c.profile.email, run: () => {
        navigator.clipboard?.writeText(c.profile.email).then(() => toast('Email copied'), () => toast(c.profile.email));
      },
    },
    { group: 'Link', label: 'GitHub', run: () => open(c.profile.github) },
    { group: 'Link', label: 'LinkedIn', run: () => open(c.profile.linkedin) },
    ...(c.profile.leetcode ? [{ group: 'Link', label: 'LeetCode', run: () => open(c.profile.leetcode) }] : []),
    { group: 'Action', label: 'Toggle light / dark theme', run: theme.toggle },
    { group: 'Fun', label: 'Play Guess the Stack', run: play },
    { group: 'Fun', label: 'Open terminal', hint: '`', run: term },
  ];
  const morph = (spec: string | null) => { if (!director) return; if (spec) director.morphTo(spec, c.settings.accent); else director.release(); };
  function play() { void import('./ui/game').then((m) => m.openGame(c, morph)); }
  function term() {
    void import('./ui/terminal').then((m) => m.openTerminal(c, {
      game: play, theme: theme.toggle, go, morph, sound: () => document.querySelector<HTMLButtonElement>('.sound-btn')?.click(),
    }));
  }
  document.querySelectorAll('.game-btn').forEach((b) => b.addEventListener('click', play));
  document.querySelectorAll('.term-btn').forEach((b) => b.addEventListener('click', term));
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if ((e.key !== '`' && e.code !== 'Backquote') || e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, [contenteditable], dialog')) return;
    e.preventDefault();
    term();
  });
  const pal = setupPalette(commands);
  document.querySelectorAll('.pal-btn').forEach((b) => b.addEventListener('click', pal.open));

  if (director) {
    smoothAnchors(director);
    if (!isPhone()) setupRail(director);
  }
  if (finePointer && !reducedMotion) { setupCursor(); setupMagnetic(); }
  setupScramble(reducedMotion);
}

/** Project cards send a glowing ripple across their shape; "Email me" spells LET'S BUILD over the globe. */
function setupShapeHovers(director: Director, c: Content) {
  if (!finePointer) return;
  document.querySelectorAll<HTMLElement>('.card').forEach((card) => card.addEventListener('pointerenter', () => director.pulse()));
  const outro = c.chapters.find((x) => x.place === 'end');
  document.querySelectorAll<HTMLElement>('a.btn.primary[href^="mailto:"]').forEach((btn) => {
    btn.addEventListener('pointerenter', () => director.morphTo("text:LET'S BUILD", outro?.color ?? c.settings.accent));
    btn.addEventListener('pointerleave', () => director.release());
  });
}

/** Hover (or tap) a skill chip and the particles spell it; leave and they return. */
function setupSkillHover(director: Director, c: Content) {
  const color = c.chapters.find((x) => x.showSkills)?.color ?? c.settings.accent;
  let leaveTimer = 0;
  let active: string | null = null;
  document.querySelectorAll<HTMLElement>('[data-skill]').forEach((chip) => {
    const skill = chip.dataset.skill!;
    const enter = () => {
      clearTimeout(leaveTimer);
      if (active === skill) return;
      active = skill;
      document.querySelectorAll('[data-skill]').forEach((x) => x.classList.toggle('on', x === chip));
      director.morphTo(`text:${skill}`, color);
    };
    const leave = () => {
      leaveTimer = window.setTimeout(() => {
        active = null;
        chip.classList.remove('on');
        director.release();
      }, 280);
    };
    chip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') enter(); });
    chip.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') leave(); });
    chip.addEventListener('focus', enter);
    chip.addEventListener('blur', leave);
    chip.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { if (active === skill) leave(); else enter(); } });
  });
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
