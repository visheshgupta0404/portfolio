import {
  ACESFilmicToneMapping, CanvasTexture, LinearFilter, CatmullRomCurve3, Color, DirectionalLight, Fog, HalfFloatType, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  PCFSoftShadowMap, PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, Scene, SpotLight, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, type Material, type Object3D,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadContent, safeUrl } from '../data/source';
import { Guide, STAND, mixPose, pointPose, sitPose, talkPose, walkPose, wavePose, type Pose } from '../workshop/guide';
import { createAudio } from '../workshop/audio';
import { createScreen } from '../game/screens';
import type { Sky } from '../game/acts';
import { openTerminal } from '../ui/terminal';
import { openGame } from '../ui/game';
import { setupTracking, track } from '../ui/track';
import { loadAvatar } from './avatar';
import { materialsIn, mergeStatic, shareMaterials } from './merge';
import { setupEditorEntry } from '../editor/entry';
import { buildAptActs, type AptAct } from './acts';
import { buildShell } from './shell';
import { furnish } from './furnish';
import { DOORS, ROOMS, doorPoints, roomAt, route, room as roomDef, type RoomId } from './layout';
import { buildTimeline, type TourPart } from './timeline';
import { createMinimap } from './minimap';
import { openPanel } from './panel';
import '../game/game.css';
import './apt.css';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const SKY: Record<Sky, { top: string; bottom: string; sun: string; si: number; hemi: number; sunVis: number; moon: number; city: number }> = {
  sunset: { top: '#3b2a6b', bottom: '#ff8a5b', sun: '#ffb070', si: 2.4, hemi: 0.55, sunVis: 1, moon: 0, city: 0.15 },
  dusk: { top: '#1e1745', bottom: '#b0567c', sun: '#e39ab0', si: 1.2, hemi: 0.45, sunVis: 0.3, moon: 0.3, city: 0.5 },
  night: { top: '#060a1c', bottom: '#1b2550', sun: '#8fa8ff', si: 0.6, hemi: 0.36, sunVis: 0, moon: 1, city: 1 },
  late: { top: '#04060f', bottom: '#121a3a', sun: '#7f97ff', si: 0.5, hemi: 0.32, sunVis: 0, moon: 1, city: 1 },
  midnight: { top: '#03040b', bottom: '#0d1430', sun: '#7f97ff', si: 0.45, hemi: 0.3, sunVis: 0, moon: 1, city: 0.9 },
  deep: { top: '#020308', bottom: '#0a0f24', sun: '#7088ff', si: 0.4, hemi: 0.26, sunVis: 0, moon: 0.8, city: 0.7 },
  sunrise: { top: '#5d8fe0', bottom: '#f2b874', sun: '#ffe0a8', si: 2.2, hemi: 0.7, sunVis: 1, moon: 0, city: 0.08 },
};

const SAY: Record<string, string> = {
  guide: 'Thanks for stopping by!', cat: 'The cat has reviewed every bug I ever wrote.', fridge: 'Fuel for 3 AM debugging 🥤',
  can: "Energy drink #2 today. Don't tell anyone.", pc: 'CPU: Python · GPU: AI/ML · RAM: databases · PSU: coffee.',
  calendar: 'The full timeline is on the hallway wall.', rack: 'These servers run on curiosity and free tiers.',
  bugjar: 'Every bug I squashed lives here now. They glow when I think about them.', mat: 'Please take your bugs off at the door.',
  height: 'Each mark is a level-up. Still growing.', drawer: 'Certificates are being sorted into this drawer.',
};

async function boot() {
  setupTracking();
  setupEditorEntry();   // hidden: 5 taps on VG, Ctrl+Shift+E, or the private path (no /admin)
  const bootEl = document.getElementById('a-boot');
  const bootStep = (i: number) => bootEl?.querySelectorAll('li')[i]?.classList.add('done');
  const content = await loadContent();
  bootStep(0);
  const acts = buildAptActs(content);
  const canvas = document.getElementById('g-gl') as HTMLCanvasElement;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;   // refreshed every other frame below (the sun never moves)

  const scene = new Scene();
  scene.background = new Color('#040408');
  scene.fog = new Fog('#040408', 30, 90);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.18;
  const camera = new PerspectiveCamera(50, 1, 0.08, 200);

  const shell = buildShell(scene);
  bootStep(1);
  const shellMats = new Set<Material>(); materialsIn(scene, shellMats);   // walls, floors, sky: fade per panel, never shared
  const F = furnish(shell, content, acts);
  // Merge static furniture per room (big draw-call cut). Keep anything that moves, fades or is clicked.
  {
    const keep = new Set<Object3D>([
      ...shell.doors.map((d) => d.leaf), ...F.clickables.map((c) => c.obj), ...shell.ceilings,
      ...F.trophies.map((t) => t.mesh), ...F.carts.map((c) => c.mesh),
    ]);
    // Materials that animate, fade or glow on hover keep their own instance.
    const live = new Set<Material>(shellMats);
    keep.forEach((o) => materialsIn(o, live));
    const Fm = F as unknown as Record<string, unknown>;
    for (const k of ['led', 'rugGlow', 'neon']) if (Fm[k]) live.add(Fm[k] as Material);
    Object.values(F.screens).forEach((m) => live.add(m));
    [...F.stationGlow, ...F.skillNodes, ...F.rackLeds].forEach((m) => live.add(m as unknown as Material));
    F.frames.forEach((f) => live.add(f.mat)); F.signs.forEach((f) => live.add(f.mat)); F.trophies.forEach((t) => live.add(t.glow));
    const shared = Object.values(shell.rooms).reduce((n, g) => n + shareMaterials(g, live), 0);
    let b = 0, a2 = 0;
    const add = (r: { before: number; after: number }) => { b += r.before; a2 += r.after; };
    for (const g of Object.values(shell.rooms)) add(mergeStatic(g, keep));
    for (const o of keep) add(mergeStatic(o, new Set([...keep].filter((x) => x !== o))));   // inside each moving/clickable piece
    if (import.meta.env.DEV) console.info(`shared ${shared} materials · merged ${b} → ${a2} meshes`);
  }
  bootStep(2);

  // ---------- lights: a fixed small set that moves with the tour ----------
  const hemi = new HemisphereLight('#9aa8d0', '#1a1420', 0.5); scene.add(hemi);
  const sun = new DirectionalLight('#ffb070', 2.4);
  sun.position.set(-26, 12, 4); sun.target.position.set(-4, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 2, far: 60 });
  const key = new PointLight('#ffd7a8', 9, 10, 1.4); key.position.set(-7, 2.9, 4); scene.add(key);
  const accentL = new PointLight('#8b5cf6', 6, 9, 1.6); accentL.position.set(-7, 2.6, -4); scene.add(accentL);
  const spot = new SpotLight('#ffffff', 0, 9, 0.45, 0.7, 1.3); spot.position.set(-7, 3.1, -3); scene.add(spot, spot.target);

  // ---------- screens ----------
  type SId = AptAct['screenId'];
  const scr = Object.fromEntries((['gaming', 'study', 'lab', 'trophy', 'server', 'living'] as SId[]).map((id) => {
    const s = createScreen(); F.screens[id].map = s.texture; F.screens[id].needsUpdate = true; return [id, s];
  })) as Record<SId, ReturnType<typeof createScreen>>;
  // living-room TV: news ticker until the epilogue
  const tk = document.createElement('canvas'); tk.width = 1024; tk.height = 576;
  const tickTex = new CanvasTexture(tk); tickTex.colorSpace = SRGBColorSpace;
  tickTex.generateMipmaps = false; tickTex.minFilter = LinearFilter;   // redrawn live: no mipmap rebuilds
  const news = [`NOW: ${content.profile.openTo}`, ...content.projects.filter((p) => p.visible !== false).slice(0, 3).map((p) => `SHIPPED: ${p.title}, ${p.subtitle}`), 'WEATHER: clear skies, 100% chance of code'];
  let latest = '';
  const drawTicker = (t: number) => {
    const q = tk.getContext('2d')!;
    q.fillStyle = '#0a1020'; q.fillRect(0, 0, 1024, 576);
    q.fillStyle = '#ef4444'; q.fillRect(0, 0, 1024, 90); q.fillStyle = '#fff'; q.font = '900 52px Inter, "Segoe UI", sans-serif'; q.fillText('VG NEWS · LIVE', 34, 64);
    q.fillStyle = '#e8ecf4'; q.font = '800 46px Inter, "Segoe UI", sans-serif';
    const head = news[Math.floor(Math.max(0, t) / 5) % news.length] ?? '';
    q.fillText(head.slice(0, 34), 40, 230); q.fillText(head.slice(34, 68), 40, 290);
    q.fillStyle = '#1e293b'; q.fillRect(0, 470, 1024, 106);
    q.fillStyle = '#facc15'; q.font = '700 38px ui-monospace, Consolas, monospace';
    const line = `${latest ? `LATEST COMMIT: ${latest}   ·   ` : ''}${news.join('   ·   ')}   ·   `;
    const w = q.measureText(line).width, off = (t * 120) % w;
    q.fillText(line + line, 20 - off, 536);
    tickTex.needsUpdate = true;
  };
  let weeks: number[] | null = null;
  fetch('/api/github', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (Array.isArray(d?.weeks)) weeks = d.weeks.map(Number);
    if (d?.recent?.[0]?.name) latest = String(d.recent[0].name).slice(0, 40);
  }).catch(() => {});

  const guide = new Guide(content.settings.accent);
  scene.add(guide.root);
  let avatarPose: ((p: Pose) => void) | null = null;
  void loadAvatar(guide).then((f) => { avatarPose = f; });
  const audio = createAudio();

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.5, 0.6, 0.85);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- the tour timeline ----------
  const chair = new Vector3(-7.4, 0, -5.55);
  const tour = buildTimeline(acts, chair, route);
  document.getElementById('g-scroll')!.style.height = `${tour.units * 60 + 100}vh`;
  const lineMat = new MeshBasicMaterial({ color: new Color('#8b5cf6') });
  const lines = tour.segs.map((s) => { const g = new TubeGeometry(s.curve, 200, 0.025, 8, false); const m = new Mesh(g, lineMat); m.position.y = 0.03; scene.add(m); return { g, total: g.index!.count }; });
  // the visitor's walk in: outside → front door → living room → hallway → gaming-room door
  const walkIn = new CatmullRomCurve3([
    new Vector3(-5.2, 1.65, 10.4), new Vector3(-5.2, 1.65, 8.2), new Vector3(-5.3, 1.68, 6.4), new Vector3(-6.4, 1.7, 4.0),
    new Vector3(-7.0, 1.7, 2.1), new Vector3(-7.0, 1.7, 0.5), new Vector3(-7.0, 1.75, -0.6), new Vector3(-6.6, 1.85, -1.9),
  ], false, 'centripetal');

  // ---------- HUD ----------
  const $ = (id: string) => document.getElementById(id)!;
  const bubble = $('g-bubble'), card = $('g-card'), bar = $('g-bar'), lvl = $('g-level'), title = $('g-title'), toast = $('g-toast'), intro = $('g-intro');
  intro.querySelector('h1')!.textContent = content.profile.name;
  intro.querySelector('p:not(.g-press)')!.textContent = content.profile.headline;
  const el = (tag: string, cls: string, text: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  let shownCard = -2, shownTitle = -2, toastUntil = 0;
  const earned = new Set<number>();
  const showCard = (i: number) => {
    if (i === shownCard) return;
    shownCard = i;
    bubble.classList.toggle('on', i >= 0); card.classList.remove('on');
    if (i < 0) return;
    requestAnimationFrame(() => { if (shownCard === i) card.classList.add('on'); });   // replay the line-by-line reveal
    const a = acts[i];
    bubble.textContent = a.bubble;
    card.replaceChildren(el('p', 'g-eyebrow', `${a.act} · ${a.eyebrow}`), el('h2', 'g-heading', a.title), el('p', 'g-body', a.body));
    if (a.tags?.length) { const t = el('div', 'g-tags', ''); a.tags.forEach((x) => t.append(el('span', 'g-tag', x))); card.append(t); }
  };
  const showTitle = (i: number) => {
    if (i === shownTitle) return;
    shownTitle = i;
    title.classList.toggle('on', i >= 0);
    if (i < 0) return;
    const a = acts[i];
    title.replaceChildren(el('p', 'g-act', `─── ${a.act} · ${roomDef(a.room).name} ───`), el('h1', 'g-act-title', a.heading), el('p', 'g-act-sub', a.sub), el('p', 'g-cart', `▶ cartridge: ${a.cart}`));
  };
  const award = (i: number) => {
    if (earned.has(i)) return;
    earned.add(i);
    toast.replaceChildren(el('span', 'g-toast-icon', '🏆'), el('span', 'g-toast-k', 'ACHIEVEMENT UNLOCKED'), el('strong', '', acts[i].achievement));
    toast.classList.add('on'); toastUntil = performance.now() + 2600;
  };
  const soundBtn = $('g-sound') as HTMLButtonElement;
  soundBtn.addEventListener('click', () => { const on = audio.toggle(); soundBtn.setAttribute('aria-pressed', String(on)); soundBtn.textContent = on ? '♪ ON' : '♪ OFF'; });
  let soundOn = () => soundBtn.getAttribute('aria-pressed') === 'true';

  // ---------- navigation ----------
  const scrollToUnit = (x: number) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: (x / tour.units) * max, behavior: reduced ? 'auto' : 'smooth' });
  };
  const jumpTo = (i: number) => scrollToUnit(i < 0 ? 0 : tour.holdAt(i));
  const map = createMinimap($('a-map'), (r: RoomId) => {
    const i = acts.findIndex((a) => a.room === r);
    if (r === 'hall') return scrollToUnit(tour.enter + tour.enterLen * 0.6);
    if (i >= 0) jumpTo(i);
  });
  $('a-start').addEventListener('click', () => scrollToUnit(tour.door + 0.6));

  // ---------- text version (screen readers, search engines, no WebGL) ----------
  const textV = $('a-text');
  textV.replaceChildren(el('h2', '', `${content.profile.name}: the story, as text`), ...acts.flatMap((a) => {
    const sec = document.createElement('section');
    sec.append(el('h3', '', `${a.act}: ${a.heading}`), el('p', '', a.sub), el('h4', '', a.title), el('p', '', a.body));
    if (a.tags?.length) sec.append(el('p', '', a.tags.join(' · ')));
    return [sec];
  }), (() => { const p = el('p', '', 'Short on time? '); const l = document.createElement('a'); l.href = '/resume'; l.textContent = 'Read the one-page essentials.'; p.append(l); return p; })());

  // ---------- modes + pause menu ----------
  // Speedrun: the tour plays itself, a few seconds per stop. Any scroll, key or click hands control back.
  let auto = false, autoAt = 0;
  const stopAuto = () => { if (auto) { auto = false; document.body.classList.remove('speedrun'); } };
  const startAuto = () => { auto = true; autoAt = performance.now() + 1500; document.body.classList.add('speedrun'); scrollToUnit(tour.door + 0.6); };
  $('a-speed').addEventListener('click', startAuto);
  addEventListener('wheel', stopAuto, { passive: true });
  addEventListener('touchstart', stopAuto, { passive: true });
  const questLog = () => openPanel('Quest log', `${visitedActs.size} of ${acts.length} stops seen · ${secrets.size} of 3 secrets found. Pick a stop to go there.`, acts.map((a, i) => ({
    label: `${visitedActs.has(i) ? '✓' : '○'}  ${a.act} · ${a.heading}`, run: () => { stopAuto(); jumpTo(i); },
  })));
  const menu = () => openPanel('Paused', 'The apartment waits for you.', [
    { label: '▶  Resume', run: () => {} },
    { label: '📜  Quest log', run: questLog },
    { label: auto ? '⏸  Stop the speedrun' : '⏩  Speedrun from the start', run: () => (auto ? stopAuto() : startAuto()) },
    { label: soundOn() ? '🔇  Sound off' : '🔊  Sound on', run: () => soundBtn.click() },
    { label: '⚡  Essentials (one page, no 3D)', run: () => { location.href = '/resume'; } },
    { label: '↺  Restart from the front door', run: () => { stopAuto(); scrollTo({ top: 0, behavior: 'auto' }); } },
  ]);
  $('a-menu').addEventListener('click', menu);
  const visitedActs = new Set<number>();

  // ---------- hover + click ----------
  const ray = new Raycaster(), ndc = new Vector2(9, 9), tip = $('g-tip');
  const targets = [...F.clickables, { key: 'guide', obj: guide.root as Object3D, label: 'Say hi' }];
  let hovered: (typeof targets)[number] | null = null, hoverDirty = false, sayUntil = 0, sayLine = '';
  const say = (line: string) => { sayUntil = performance.now() + 2800; sayLine = line; };
  const glow = (o: Object3D, on: boolean) => o.traverse((m) => {
    const mats = (m as unknown as { material?: Material | Material[] }).material;
    for (const mt of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const sm = mt as Material & { emissive?: Color; userData: { base?: Color } };
      if (!sm.emissive || mt === F.led) continue;
      if (!sm.userData.base) sm.userData.base = sm.emissive.clone();
      sm.emissive.copy(on ? sm.userData.base.clone().add(new Color(0.12, 0.12, 0.16)) : sm.userData.base);
    }
  });
  const shown = (o: Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  addEventListener('pointermove', (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); hoverDirty = true; tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`; }, { passive: true });
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(targets.map((x) => x.obj), true);
    for (const h of hits) {
      if (!shown(h.object) && !(h.object as Mesh).userData.hit) continue;
      let o: Object3D | null = h.object;
      while (o) { const f = targets.find((x) => x.obj === o); if (f) return shown(f.obj.parent) ? f : null; o = o.parent; }
    }
    return null;
  };
  let closeUp = -1, closeUntil = 0;
  let dingCtx: AudioContext | null = null;
  const ding = () => {
    if (!soundOn()) return;
    dingCtx ??= new AudioContext();
    const t0 = dingCtx.currentTime;
    for (const [f, d] of [[880, 0], [660, 0.32]] as const) {
      const o = dingCtx.createOscillator(), g = dingCtx.createGain();
      o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.25, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.6);
      o.connect(g).connect(dingCtx.destination); o.start(t0 + d); o.stop(t0 + d + 0.65);
    }
  };
  const ACT_OF: Record<string, string> = { desk: 'prologue', origin: 'origin', skills: 'skills', coop: 'coop', live: 'live', player2: 'player2', labscreen: 'gameover', tv: 'player2' };
  const speaker = () => openPanel('Smart speaker', 'Ask me where to go.', acts.filter((a, i) => i === 0 || a.act !== acts[i - 1].act).map((a) => ({
    label: { prologue: 'Who are you?', origin: 'How did it start?', skills: 'What can you do?', 'project:0': 'Show me the projects', gameover: 'Ever failed?', coop: 'Beyond code?', live: 'What are you building now?', player2: 'How do I reach you?' }[a.key] ?? a.title,
    run: () => jumpTo(acts.indexOf(a)),
  })));
  // ---------- secrets ----------
  const FRIDGE = ['Fuel for 3 AM debugging 🥤', 'Leftover pizza from the last hackathon 🍕', 'A sticky note: “cache invalidation is hard”', 'Cold brew. Lots of cold brew. ☕', 'Nothing left. Ship it anyway.'];
  let catClicks = 0, catUntil = 0, fridgeN = 0, eightBit = false;
  const secrets = new Set<string>();
  const secret = (name: string) => {
    if (secrets.has(name)) return;
    secrets.add(name);
    toast.replaceChildren(el('span', 'g-toast-icon', '🤫'), el('span', 'g-toast-k', 'SECRET FOUND'), el('strong', '', name));
    toast.classList.add('on'); toastUntil = performance.now() + 2800;
    track('apt-secret', name, true);
  };
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let konami = 0;
  addEventListener('keydown', (e) => {
    konami = e.key === KONAMI[konami] ? konami + 1 : e.key === KONAMI[0] ? 1 : 0;
    if (konami === KONAMI.length) { eightBit = !eightBit; say(eightBit ? '🎮 8-bit mode ON' : '8-bit mode off'); secret('Konami Kid'); }
  }, true);
  const catObj = F.clickables.find((c) => c.key === 'cat')?.obj;
  const catY = catObj?.position.y ?? 0;
  // Live visitor counter (all-time unique visitors; no personal data), shown on the epilogue card.
  fetch('/api/visitors').then((r) => (r.ok ? r.json() : null)).then((v: { total?: number } | null) => {
    const end = acts[acts.length - 1];
    if (v && typeof v.total === 'number' && v.total > 0 && end) end.tags = [...(end.tags ?? []), `You're visitor #${v.total.toLocaleString()}`];
  }).catch(() => {});
  const resumeUrl = () => safeUrl(content.profile.resume) || '/resume';
  addEventListener('click', (e) => {
    if ((e.target as Element).closest('button,a,dialog,.g-card,.a-map,.a-panel')) return;
    const h = pick();
    if (!h) return;
    track('apt-click', h.key.split(':')[0], true);
    if (h.key === 'cat' && ++catClicks >= 5) { catClicks = 0; catUntil = performance.now() + 1800; say('🐈 *does a backflip*'); secret('Cat Whisperer'); return; }
    if (h.key === 'fridge') { say(FRIDGE[fridgeN++ % FRIDGE.length]); if (fridgeN === FRIDGE.length) secret('Fridge Raider'); return; }
    if (SAY[h.key]) return say(SAY[h.key]);
    if (h.key === 'chair') return jumpTo(-1);
    if (h.key === 'desk') return openTerminal(content, { game: () => openGame(content, () => {}), theme: () => {}, go: () => {}, morph: () => {} });
    if (h.key === 'arcade') return openGame(content, () => {});
    if (h.key === 'resume') { window.open(resumeUrl(), '_blank', 'noopener,noreferrer'); return; }
    if (h.key === 'speaker') return speaker();
    if (h.key === 'drawer' && content.certificates?.length) {
      return openPanel('Certificate drawer', 'Things I studied for and finished.', content.certificates.map((c) => ({
        label: `${c.title}${c.issuer ? ` · ${c.issuer}` : ''}${safeUrl(c.url) ? ' ↗' : ''}`,
        run: () => { const u = safeUrl(c.url); if (u) window.open(u, '_blank', 'noopener,noreferrer'); },
      })));
    }
    if (h.key === 'doorbell') { ding(); say('Coming! 🏃'); if (scrollY < 40) setTimeout(() => scrollToUnit(tour.door + 0.6), 900); return; }
    if (h.key.startsWith('trophy:')) { closeUp = Number(h.key.slice(7)); closeUntil = performance.now() + 4200; say(h.label); return; }
    if (h.key.startsWith('frame:') || h.key.startsWith('letter:')) return say(h.label);
    const k = h.key.startsWith('act:') ? acts[Number(h.key.slice(4))]?.key : ACT_OF[h.key] ?? h.key;
    const i = acts.findIndex((a) => a.key === k);
    if (i >= 0) jumpTo(i);
  });
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' || e.key === 'p') { e.preventDefault(); menu(); return; }
    if (e.key === 'q') { questLog(); return; }
    stopAuto();
    if (konami >= 4) return;   // typing the Konami code: don't move the tour
    const cur = curAct;
    if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); jumpTo(Math.min(acts.length - 1, cur + 1)); }
    if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); jumpTo(cur - 1); }
  });

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 64 : 50; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  // ---------- frame ----------
  const camPos = new Vector3(-5.2, 1.65, 10.4), camLook = new Vector3(-5.2, 1.5, 7);
  const wantPos = new Vector3(), wantLook = new Vector3(), head = new Vector3(), tmp = new Vector3(), tmp2 = new Vector3(), spotAt = new Vector3(-7.4, 1, -6.9);
  const tanS = new Vector3(0, 0, -1), sway = new Vector2(), keyAt = new Vector3(-5.2, 2.9, 4), accAt = new Vector3(-7, 2.6, -4);
  const cA = new Color(), cB = new Color(), cC = new Color(), white = new Color('#ffffff');
  // ---------- quality levels ----------
  const QUALITY = [
    { name: 'high', pr: Math.min(devicePixelRatio, 1.25), bloom: true, shadowEvery: 2 },
    { name: 'medium', pr: 1, bloom: true, shadowEvery: 4 },
    { name: 'low', pr: 0.75, bloom: false, shadowEvery: 0 },
  ];
  const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  let qLevel = phone ? 1 : 0, Q = QUALITY[qLevel], fpsSum = 0, fpsN = 0, lastNow = 0;
  const setQuality = (i: number) => {
    qLevel = i; Q = QUALITY[i];
    bloom.enabled = Q.bloom;
    renderer.shadowMap.enabled = Q.shadowEvery > 0;
    if (!pixelOn) { renderer.setPixelRatio(Q.pr); composer.setPixelRatio(Q.pr); resize(); }
    document.body.dataset.quality = Q.name;
  };
  let frameNo = 0, bestLvl = 1, pixelUntil = 0, pixelOn = 0, flashedOrigin = false;
  const lvlUp = $('a-lvlup');
  setQuality(qLevel);
  let lastHex = '', lastLvl = '', lastBar = -1, smooth = 0, walked = 0, lastU = 0, facing = Math.PI, curAct = -1, lastClock = 0, lastTick = 0;
  const clock0 = performance.now();
  const visited = new Set<RoomId>();
  const lookPoint = (a: AptAct, into: Vector3) => (a.look === 'camera' ? into.copy(camPos) : F.anchors[a.look].getWorldPosition(into));
  const dist2 = (r: (typeof ROOMS)[number], p: Vector3) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.z0 - p.z, 0, p.z - r.z1));

  let prevT = performance.now(), lastBubble = '';
  const lookDir = new Vector3();
  const frame = (now: number) => {
    const t = (now - clock0) / 1000;
    // Time-based smoothing: same feel at 30, 60 or 144 fps (k is the per-frame amount at 60 fps).
    const dt = Math.min(0.1, Math.max(0, (now - prevT) / 1000)); prevT = now;
    const sm = (k: number) => (reduced ? 1 : 1 - Math.pow(1 - k, dt * 60));
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    smooth += (Math.min(1, scrollY / max) - smooth) * sm(0.09);
    if (Math.abs(smooth - lastBar) > 0.0005) { lastBar = smooth; bar.style.transform = `scaleX(${smooth})`; }
    const x = smooth * tour.units;
    const part: TourPart = tour.at(x);

    // ---------- guide ----------
    let pose: Pose = sitPose(t), stopIdx = -1, actIdx = 0, blendK = 1, holdK = 0, titleIdx = -1;
    if (part.kind === 'door' || part.kind === 'enter') {
      guide.root.position.copy(chair); facing = Math.PI;
    } else if (part.kind === 'stand') {
      const k = MathUtils.smoothstep(part.k, 0.1, 1);
      pose = k < 0.02 ? sitPose(t) : mixPose(sitPose(t), STAND, k);
      guide.root.position.lerpVectors(chair, tour.segs[0].curve.getPoint(0), Math.max(0, (k - 0.6) / 0.4));
      facing = MathUtils.lerp(Math.PI, Math.PI * 0.8, k);
      titleIdx = part.k > 0.15 ? 0 : -1;
    } else {
      const seg = (part as Extract<TourPart, { act: number }>).act, a = acts[seg], c = tour.segs[seg].curve;
      actIdx = seg;
      if (part.kind === 'walk') {
        const k = MathUtils.smootherstep(part.k, 0, 1);
        blendK = seg === 0 ? 1 : k;
        const u = Math.min(0.9999, k);
        const p = c.getPointAt(u), tan = c.getTangentAt(u);
        walked += Math.abs(u - lastU) * tour.segs[seg].len * 3.4; lastU = u;
        guide.root.position.copy(p);
        facing = Math.atan2(tan.x, tan.z);
        tanS.lerp(tan, sm(0.08)).normalize();
        pose = mixPose(STAND, walkPose(walked), Math.min(1, Math.min(part.k, 1 - part.k) * 6));
        if (part.k < 0.75 && seg > 0 && acts[seg - 1].room !== a.room) titleIdx = seg;
        if (part.k > 0.85) stopIdx = seg;
      } else {
        lastU = 0;
        holdK = part.k;
        guide.root.position.copy(c.getPointAt(0.9999));
        const look = lookPoint(a, tmp);
        facing = Math.atan2(look.x - guide.root.position.x, look.z - guide.root.position.z);
        pose = a.pose === 'wave' ? wavePose(t) : a.pose === 'point' ? pointPose(t) : talkPose(t);
        stopIdx = seg;
        if (holdK > 0.25) award(seg);
      }
    }
    curAct = stopIdx >= 0 ? stopIdx : part.kind === 'walk' ? part.act - 1 : -1;
    if (now < sayUntil && part.kind !== 'door' && part.kind !== 'enter') { pose = wavePose(t); facing = Math.atan2(camPos.x - guide.root.position.x, camPos.z - guide.root.position.z); }
    guide.root.rotation.y += Math.atan2(Math.sin(facing - guide.root.rotation.y), Math.cos(facing - guide.root.rotation.y)) * sm(0.15);
    guide.apply(pose);
    avatarPose?.(pose);
    head.copy(guide.root.position).setY(1.45);

    // ---------- act theme ----------
    const A = acts[actIdx], P = acts[Math.max(0, actIdx - 1)];
    const color = cA.set(P.color).lerp(cB.set(A.color), blendK);
    F.led.emissive.copy(color); F.rugGlow.emissive.copy(color);
    accentL.color.copy(color); lineMat.color.copy(color).multiplyScalar(2.2);
    const hex = color.getHexString();
    if (hex !== lastHex) { lastHex = hex; document.documentElement.style.setProperty('--act', `#${hex}`); }
    const early = part.kind === 'door' || part.kind === 'enter' || part.kind === 'stand';
    const sa = SKY[early ? 'sunset' : P.sky], sb = SKY[early ? 'sunset' : A.sky], k = early ? 1 : blendK;
    const mix = (p: number, q: number) => p + (q - p) * k;
    shell.sky.top.set(sa.top).lerp(cC.set(sb.top), k); shell.sky.bottom.set(sa.bottom).lerp(cC.set(sb.bottom), k);
    sun.color.set(sa.sun).lerp(cC.set(sb.sun), k); sun.intensity = mix(sa.si, sb.si);
    (shell.sky.sun.material as { opacity: number }).opacity = mix(sa.sunVis, sb.sunVis);
    (shell.sky.moon.material as { opacity: number }).opacity = mix(sa.moon, sb.moon);
    shell.sky.windows.opacity = mix(sa.city, sb.city);
    shell.sky.skyline.color.copy(shell.sky.bottom).multiplyScalar(0.12);
    const stage = early ? 0.2 : stopIdx >= 0 ? 1 : 0.55;
    hemi.intensity = mix(sa.hemi, sb.hemi) * (1 - stage * 0.35);

    // lights follow the camera's room (key) and the act's room (accent + spot)
    const camRoom = roomAt(camPos.x, camPos.z) ?? roomAt(head.x, head.z) ?? 'living';
    const kr = roomDef(camRoom);
    keyAt.lerp(tmp2.set((kr.x0 + kr.x1) / 2, 2.9, (kr.z0 + kr.z1) / 2), sm(0.06));
    key.position.copy(keyAt); key.color.lerp(cC.set(kr.light), sm(0.08));
    key.intensity = camRoom === 'hall' ? 5 : camRoom === 'outside' as RoomId ? 3 : 8 - stage * 2.5;
    const ar = roomDef(early ? 'gaming' : A.room);
    accAt.lerp(tmp2.set((ar.x0 + ar.x1) / 2, 2.6, (ar.z0 + ar.z1) / 2), sm(0.06));
    accentL.position.copy(accAt); accentL.intensity = 5 + stage * 2;
    spotAt.lerp(F.anchors[early ? 'desk' : A.spot].getWorldPosition(tmp2), sm(0.06));
    spot.target.position.copy(spotAt);
    spot.position.set(MathUtils.lerp(accAt.x, spotAt.x, 0.4), 3.05, MathUtils.lerp(accAt.z, spotAt.z, 0.4));
    spot.color.copy(white).lerp(color, 0.35);
    spot.intensity = early ? 8 : 8 + stage * 8;   // the spot sits ~1 m from its target: more washes posters out under bloom

    // ---------- rooms: draw only what's near, fade walls in the way, open doors ----------
    for (const r of ROOMS) {
      const near = dist2(r, camPos) < 5.5 || dist2(r, head) < 3 || r.id === 'hall';
      if (shell.rooms[r.id].visible !== near) shell.rooms[r.id].visible = near;
    }
    shell.fadeWalls(camPos, early ? camPos : head);
    for (const d of shell.doors) {
      const m = doorPoints(d.def).mid;
      const nearC = Math.hypot(camPos.x - m[0], camPos.z - m[1]), nearG = Math.hypot(head.x - m[0], head.z - m[1]);
      d.want = d.def.b === 'outside' ? (part.kind === 'door' ? MathUtils.smoothstep(part.k, 0.45, 0.95) : 1) : nearC < 2.4 || nearG < 2.2 ? 1 : 0;
      d.open += (d.want - d.open) * sm(0.07);
      d.leaf.rotation.y = d.open * 1.55;
    }
    const cur = early ? null : A.room, nxt = acts[Math.min(acts.length - 1, actIdx + 1)].room;
    for (const s of F.signs) { const on = s.room === cur ? 1.5 : s.room === nxt ? 0.9 : 0.35; s.mat.color.setScalar(s.mat.color.r + (on - s.mat.color.r) * 0.08); }
    const fx = early ? camPos : head;
    for (const f of F.frames) { const near = Math.abs(fx.x - f.x) < 1.8 && Math.abs(fx.z) < 2.2 ? 0.55 : 0.04; f.mat.emissiveIntensity += (near - f.mat.emissiveIntensity) * sm(0.06); }

    // ---------- screens ----------
    const blink = Math.floor(t * 2) % 2 === 0;
    const idle = (id: SId) => acts.find((a) => a.screenId === id)!;
    for (const id of ['gaming', 'study', 'lab', 'trophy', 'server'] as SId[]) {
      const a = !early && A.screenId === id ? A : acts.slice(0, actIdx + 1).reverse().find((q) => q.screenId === id) ?? idle(id);
      const hp = a.screen === 'boss' && a === A ? (stopIdx === actIdx ? 1 - holdK * 0.9 : 1) : a.screen === 'boss' && acts.indexOf(a) < actIdx ? 0.1 : 1;
      if (shell.rooms[a.room].visible) scr[id].draw(a, hp, blink, weeks);
    }
    if (A.key === 'player2' && !early) { if (F.screens.living.map !== scr.living.texture) { F.screens.living.map = scr.living.texture; F.screens.living.needsUpdate = true; } scr.living.draw(A, 1, blink, weeks); }
    else {
      if (F.screens.living.map !== tickTex) { F.screens.living.map = tickTex; F.screens.living.needsUpdate = true; }
      if (shell.rooms.living.visible && now - lastTick > 80) { lastTick = now; drawTicker(t); }
    }
    const skillsIdx = acts.findIndex((a) => a.key === 'skills');
    const skillP = actIdx > skillsIdx ? 1 : actIdx === skillsIdx && stopIdx === actIdx ? holdK * 1.2 : 0;
    F.skillNodes.forEach((m, i) => m.color.set('#22d3ee').multiplyScalar(skillP * F.skillNodes.length > i ? 2.4 : 0.25));
    const coop = A.key === 'coop' && stopIdx === actIdx;
    F.trophies.forEach((tr, i) => {
      tr.glow.emissiveIntensity += (((coop && holdK * F.trophies.length * 1.3 > i) || i === closeUp ? 0.9 : 0) - tr.glow.emissiveIntensity) * sm(0.1);
      const up = i === closeUp && now < closeUntil;
      tr.mesh.position.lerp(tmp2.copy(tr.home).setZ(up ? tr.home.z + 0.5 : tr.home.z).setY(up ? tr.home.y + 0.1 : tr.home.y), sm(0.1));
      tr.mesh.rotation.y = up ? t * 2 : tr.mesh.rotation.y * (1 - sm(0.1));
    });
    if (now > closeUntil) closeUp = -1;
    F.rackLeds.forEach((m, i) => m.color.set(Math.sin(t * (5 + i * 3) + i) > 0 ? '#22c55e' : '#0b3d1e').multiplyScalar(2));
    F.stationGlow.forEach((m, i) => { m.emissiveIntensity = A.key === `project:${i}` ? 2.4 : acts.findIndex((a) => a.key === `project:${i}`) < actIdx ? 1.2 : 0.3; });
    F.carts.forEach((c, i) => c.mesh.position.lerp(!early && i === actIdx ? F.slot : c.home, sm(0.08)));
    F.neon.color.set('#ff4fd8').multiplyScalar(2.2 * (0.96 + Math.sin(t * 3) * 0.04));
    F.codeTex.offset.y = reduced ? 0 : (t * 0.035) % 1;
    if (now - lastClock > 10000) { lastClock = now; F.clock.draw(); }

    // ---------- HUD ----------
    showCard(stopIdx);
    if (stopIdx >= 0) visitedActs.add(stopIdx);
    // Wow moments: LEVEL UP burst on a new level; a short 8-bit flashback as the origin story opens.
    if (stopIdx >= 0 && A.level > bestLvl) {
      bestLvl = A.level;
      if (!reduced) { lvlUp.textContent = `LEVEL UP · LVL ${A.level}`; lvlUp.classList.remove('on'); void lvlUp.offsetWidth; lvlUp.classList.add('on'); }
    }
    if (!reduced && !flashedOrigin && stopIdx >= 0 && A.key === 'origin') { flashedOrigin = true; pixelUntil = now + 1600; }
    const wantPixel = now < pixelUntil ? 0.18 : eightBit ? 0.3 : 0;
    if (wantPixel !== pixelOn) {
      pixelOn = wantPixel;
      renderer.setPixelRatio(wantPixel || Q.pr); composer.setPixelRatio(wantPixel || Q.pr); resize();
      renderer.domElement.classList.toggle('pixel', !!wantPixel);
    }
    if (catObj) {
      const ck = catUntil > now ? 1 - (catUntil - now) / 1800 : 0;
      catObj.position.y = catY + (ck ? Math.sin(ck * Math.PI) * 0.45 : 0);
      catObj.rotation.z = ck ? ck * Math.PI * 2 : 0;
    }
    if (auto && now > autoAt) {
      if (stopIdx === actIdx && stopIdx >= 0) {
        if (stopIdx >= acts.length - 1) stopAuto();
        else { jumpTo(stopIdx + 1); autoAt = now + 6500; }
      } else if (x < tour.holdAt(0) - 0.05) { jumpTo(0); autoAt = now + 9000; }
    }
    showTitle(titleIdx);
    const calling = part.kind === 'enter' && part.k > 0.25 && part.k < 0.8;
    if (now < sayUntil || calling) { bubble.textContent = calling ? 'In here! 👋 Come in, come in.' : sayLine; bubble.classList.add('on'); shownCard = -3; }
    else if (shownCard === -3) showCard(stopIdx);
    if (toastUntil && now > toastUntil) { toast.classList.remove('on'); toastUntil = 0; }
    const lv = `LVL ${early ? 1 : A.level}/9`;
    if (lv !== lastLvl) { lastLvl = lv; lvl.textContent = lv; }
    intro.classList.toggle('gone', x > 0.08);
    document.body.classList.toggle('at-door', x < 0.08);
    audio.setTyping(part.kind === 'enter' || (part.kind === 'stand' && part.k < 0.3)); audio.tick(now);
    const where = (stopIdx >= 0 ? A.room : roomAt(head.x, head.z)) as RoomId | null;
    if (!early && where) visited.add(where);
    if (early) { const r = roomAt(camPos.x, camPos.z); if (r) visited.add(r); }
    map.update(early ? camPos : head, early ? (roomAt(camPos.x, camPos.z) ?? null) : where, visited);
    if (hoverDirty) {
      hoverDirty = false;
      const h = pick();
      if (h !== hovered) {
        if (hovered) glow(hovered.obj, false);
        hovered = h; if (h) glow(h.obj, true);
        document.body.style.cursor = h ? 'pointer' : '';
        tip.textContent = h?.label ?? ''; tip.classList.toggle('on', !!h);
      }
    }
    lines.forEach((l, i) => {
      const d = part.kind === 'walk' && part.act === i ? Math.min(1, MathUtils.smootherstep(part.k, 0, 1) + 0.004) : !early && i < actIdx + (part.kind === 'hold' ? 1 : 0) ? 1 : 0;
      l.g.setDrawRange(0, Math.floor((l.total * d) / 6) * 6);
    });

    // ---------- camera ----------
    if (part.kind === 'door') {
      wantPos.set(-5.2, 1.65, 10.4 - part.k * 0.6); wantLook.set(-5.2, 1.45, 6.5);
    } else if (part.kind === 'enter') {
      const u = MathUtils.smootherstep(part.k, 0, 1);
      walkIn.getPointAt(u, wantPos);
      walkIn.getPointAt(Math.min(1, u + 0.12), wantLook);
      if (u > 0.82) wantLook.lerp(tmp.set(-7.4, 1.1, -6.9), (u - 0.82) / 0.18);
      else wantLook.y -= 0.1;
    } else if (part.kind === 'stand') {
      wantPos.set(-6.0, 1.9, -2.1); wantLook.copy(head).lerp(tmp.set(-7.4, 1.3, -6.9), 0.4);
    } else if (part.kind === 'walk') {
      wantPos.copy(head).addScaledVector(tanS, -2.9).setY(2.15);
      wantLook.copy(head).addScaledVector(tanS, 2.2).setY(1.35);
    } else {
      const a = A, rr = roomDef(a.room);
      if (a.look === 'camera') {
        const cx = (rr.x0 + rr.x1) / 2, cz = (rr.z0 + rr.z1) / 2;
        const dir = tmp.set(cx - head.x + (a.key === 'prologue' ? 0.9 : 0), 0, cz - head.z + (a.key === 'prologue' ? 2.2 : 0)).normalize();
        wantPos.copy(head).addScaledVector(dir, 3.2).setY(1.85); wantLook.copy(head).setY(1.3);
      } else {
        const look = lookPoint(a, tmp);
        const away = tmp2.set(head.x - look.x, 0, head.z - look.z).normalize();
        const side = new Vector3(-away.z, 0, away.x);
        wantPos.copy(head).addScaledVector(away, 2.9).addScaledVector(side, 1.0).setY(2.1);
        wantLook.copy(head).lerp(look, 0.6);
      }
      wantPos.x = MathUtils.clamp(wantPos.x, rr.x0 + 0.35, rr.x1 - 0.35); wantPos.z = MathUtils.clamp(wantPos.z, rr.z0 + 0.35, rr.z1 - 0.35);
    }
    const ck = sm(part.kind === 'enter' || part.kind === 'door' ? 0.12 : 0.055);
    camPos.lerp(wantPos, ck); camLook.lerp(wantLook, ck);
    // Cap how fast the view can turn (~150°/s) so walk starts and stop changes never whip the camera round.
    if (!reduced) {
      tmp.subVectors(camLook, camPos); const dist = tmp.length() || 1; tmp.divideScalar(dist);
      const ang = lookDir.lengthSq() > 0.5 ? lookDir.angleTo(tmp) : 0, maxA = 2.6 * dt;
      if (ang > maxA) { lookDir.lerp(tmp, maxA / ang).normalize(); camLook.copy(camPos).addScaledVector(lookDir, dist); } else lookDir.copy(tmp);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (!reduced) {
      sway.x += ((Math.abs(ndc.x) < 2 ? ndc.x : 0) - sway.x) * sm(0.04); sway.y += ((Math.abs(ndc.y) < 2 ? ndc.y : 0) - sway.y) * sm(0.04);
      camera.rotateY(-sway.x * 0.035); camera.rotateX(sway.y * 0.02);
    }
    const sp = (part.kind === 'enter' ? tmp.copy(head).setY(1.6) : tmp.copy(head).setY(2.05)).project(camera);
    // Anchored by its tail (bottom-left) just right of the head, so it never hides what the guide presents.
    const bx = MathUtils.clamp((sp.x * 0.5 + 0.5) * innerWidth + 18, 12, innerWidth - 292), by = MathUtils.clamp((-sp.y * 0.5 + 0.5) * innerHeight - 8, 130, innerHeight - 60);
    const bt = `translate(${Math.round(bx)}px, ${Math.round(sp.z > 1 ? innerHeight * 0.3 : by)}px) translate(0, -100%)`;
    if (bt !== lastBubble) { lastBubble = bt; bubble.style.transform = bt; }
    if (Q.shadowEvery && frameNo % Q.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
    frameNo++;
    // Auto quality: if the last ~3 s averaged under 30 fps, step down one level (never back up mid-visit).
    // Skip gaps over 250 ms (tab in background, window covered, debugger): those aren't the GPU being slow.
    if (lastNow && now - lastNow < 250) { fpsSum += now - lastNow; fpsN++; } else if (lastNow) { fpsSum = 0; fpsN = 0; }
    lastNow = now;
    if (fpsN >= 180) {
      const fps = 1000 / (fpsSum / fpsN); fpsSum = 0; fpsN = 0;
      if (fps < 30 && qLevel < QUALITY.length - 1 && !document.hidden && !pixelOn) setQuality(qLevel + 1);
    }
    composer.render();
    requestAnimationFrame(frame);
  };
  // Upload every texture behind the boot screen so rooms don't hitch the first time they're seen.
  // (Shader warm-up was tried and dropped: compiling with every room visible left materials
  // undrawable on Intel/ANGLE until they were recompiled.)
  scene.traverse((o) => {
    const mats = (o as unknown as { material?: Material | Material[] }).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap'] as const) {
        const tex = (m as unknown as Record<string, { isTexture?: boolean } | null>)[k];
        if (tex?.isTexture) renderer.initTexture(tex as never);
      }
    }
  });
  requestAnimationFrame(frame);
  // Boot screen: tick the last line after the first frames are on screen, then fade out.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    bootStep(3);
    setTimeout(() => { bootEl?.classList.add('gone'); setTimeout(() => bootEl?.remove(), 700); }, reduced ? 0 : 350);
  }));
  (window as unknown as { __apt: unknown }).__apt = { tour, acts, scrollToUnit, DOORS, lights: { spot, accentL, key, hemi }, bloom, camera, guide, renderer, scene };
}

boot().catch((e) => {
  console.error(e);
  // No WebGL (or something broke): never leave a blank page. Point to the essentials.
  const box = document.createElement('div'); box.className = 'a-fail';
  const p = document.createElement('p'); p.textContent = "The 3D apartment couldn't start in this browser.";
  const a = document.createElement('a'); a.href = '/resume'; a.className = 'a-btn primary'; a.textContent = '⚡ Open the one-page essentials';
  box.append(p, a); document.body.append(box);
});
