import {
  ACESFilmicToneMapping, CatmullRomCurve3, Color, DirectionalLight, Fog, HalfFloatType, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  PCFShadowMap, PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, Scene, SpotLight, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, type Material, type Object3D, type Texture,
} from 'three';
import { Walker } from './walker';
import { ON_FEET, REST, STOOD, rising } from './rise';
import { fullDensity, Pace, Picture } from './picture';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { contentOnce, safeUrl } from '../data/source';
import { fontReady } from '../data/font';
import { intro as film } from '../intro';
import { Guide, STAND, mixPose, pointPose, sitPose, talkPose, walkPose, wavePose, type Pose } from '../workshop/guide';
import { audio, pressSound, whenHeard, wish } from './hear';
import { songFor } from './sound';
import { createBlinkingScreen } from '../game/screens';
import { arrived as latePictures, isReplaced, paintLater, setDetail, paintNow } from '../game/paint';
import type { Sky } from '../game/acts';
import { openTerminal } from '../ui/terminal';
import { openGame } from '../ui/game';
import { setupTracking, track } from '../ui/track';
import type { Avatar } from './me';
import { fetchModel } from './model';
import { materialsIn, mergePlain, mergeStatic, shareMaterials } from './merge';
import { setupEditorEntry } from '../editor/entry';
import { buildAptActs, githubSteps, projectStop, resumePicture, type AptAct } from './acts';
import { createGithubBoard } from './board';
import { shownWork } from './stack';
import { buildShell } from './shell';
import { furnish } from './furnish';
import { DOORS, ROOMS, WINDOWS, doorPoints, roomAt, room as roomDef, type RoomId } from './layout';
import { buildRail, roomName, type Sample, type TourPart } from './rail';
import { createPlayer } from './player';
import { createCard, openCaseStudy } from './card';
import { createSharp, openPicture } from './sharp';
import { createLinkWall, type Blob } from './linkwall';
import { keepCrisp } from './crisp';
import { fitDistance, fovOf, frameStops, stacked } from './fit';
import { loadIcons } from './logos';
import { wordCount, type Block } from '../data/casestudy';
import type { GithubStats } from '../data/types';
import { iconOf, iconOfUrl } from '../data/icons';
import { createMinimap } from './minimap';
import { openPanel } from './panel';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Light that comes from everywhere, by room: enough to see what is there, dark enough for the screens and lamps to shine. */
const AMBIENT: Record<RoomId, number> = { gaming: 0.95, study: 0.75, lab: 0.85, hall: 0.7, living: 0.7, server: 0.9, trophy: 0.95 };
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
  rack: 'These servers run on curiosity and free tiers.',
  bugjar: 'Every bug I squashed lives here now. They glow when I think about them.', mat: 'Please take your bugs off at the door.',
  height: 'Each mark is a level-up. Still growing.', drawer: 'Certificates are being sorted into this drawer.',
};

/** Every texture used inside a subtree. */
fetchModel();   // on its way as soon as the code is here, while the rooms are being built
const MAPS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap'] as const;
const texturesIn = (root: Object3D) => {
  const found = new Set<Texture>();
  root.traverse((o) => {
    const mats = (o as unknown as { material?: Material | Material[] }).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) for (const k of MAPS) {
      const tx = (m as unknown as Record<string, Texture | null | undefined>)[k];
      if (tx?.isTexture) found.add(tx);
    }
  });
  return found;
};

/** Lets the browser draw the loading screen between two heavy steps. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

async function boot() {
  setupTracking();
  const ownersDoor = setupEditorEntry();   // hidden: ring the doorbell 5 times, 5 taps on VG, Ctrl+Shift+E, or the private path (no /admin)
  const content = await contentOnce();
  film.progress(0.12);
  void loadIcons([...content.skills.map(iconOf), ...[`mailto:${content.profile.email}`, content.profile.linkedin, content.profile.github, content.profile.leetcode ?? ''].map(iconOfUrl)]);
  const acts = buildAptActs(content);
  const canvas = document.getElementById('g-gl') as HTMLCanvasElement;
  const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  await Promise.all([film.started, fontReady()]);   // signs and screens are painted once: with the right letters
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;   // the check waits for the graphics card, once per program
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;   // refreshed every other frame below (the sun never moves)

  const scene = new Scene();
  scene.background = new Color('#040408');
  scene.fog = new Fog('#040408', 30, 90);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.18;
  const camera = new PerspectiveCamera(50, 1, 0.08, 200);

  await breathe();
  paintLater(); setDetail(phone ? 1.25 : 2);
  const shell = buildShell(scene, { name: content.profile.name, line: content.profile.headline.split('·')[0].trim() || 'Portfolio' });
  film.progress(0.2);
  const shellMats = new Set<Material>(); materialsIn(scene, shellMats);   // walls, floors, sky: fade per panel, never shared
  await breathe();
  const F = furnish(shell, content, acts);
  await breathe();
  // Merge static furniture per room (big draw-call cut). Keep anything that moves, fades or is clicked.
  {
    const keep = new Set<Object3D>([
      ...shell.doors.map((d) => d.leaf), ...F.clickables.map((c) => c.obj), ...shell.ceilings,
      ...F.trophies.map((t) => t.mesh), ...F.stack.keys.map((q) => q.mesh), ...F.carts.map((c) => c.mesh), F.chair.top, F.chair.base, ...F.fans, ...F.blobs,
    ]);
    // Materials that animate, fade or glow on hover keep their own instance.
    const live = new Set<Material>(shellMats);
    const Fm = F as unknown as Record<string, unknown>;
    for (const k of ['led', 'rugGlow', 'neon']) if (Fm[k]) live.add(Fm[k] as Material);
    Object.values(F.screens).forEach((m) => live.add(m));
    [...F.stationGlow, ...F.rackLeds].forEach((m) => live.add(m as unknown as Material));
    F.frames.forEach((f) => live.add(f.mat)); F.signs.forEach((f) => live.add(f.mat)); F.trophies.forEach((t) => live.add(t.glow));
    let plain = 0;
    for (const g of Object.values(shell.rooms)) plain += mergePlain(g, keep, live);
    for (const o of keep) plain += mergePlain(o, new Set([...keep].filter((x) => x !== o)), live, true);
    keep.forEach((o) => materialsIn(o, live));
    const shared = Object.values(shell.rooms).reduce((n, g) => n + shareMaterials(g, live), 0);
    let b = 0, a2 = 0;
    const add = (r: { before: number; after: number }) => { b += r.before; a2 += r.after; };
    for (const g of Object.values(shell.rooms)) add(mergeStatic(g, keep));
    for (const o of keep) add(mergeStatic(o, new Set([...keep].filter((x) => x !== o))));   // inside each moving/clickable piece
    keepCrisp(scene);
    if (import.meta.env.DEV) console.info(`${plain} plain parts joined · shared ${shared} materials · merged ${b} → ${a2} meshes`);
  }
  film.progress(0.34);

  // ---------- lights: a fixed small set that moves with the tour ----------
  const hemi = new HemisphereLight('#9aa8d0', '#1a1420', 0.5); scene.add(hemi);
  const sun = new DirectionalLight('#ffb070', 2.4);
  sun.position.set(-26, 12, 4); sun.target.position.set(-4, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 2, far: 60 });
  const key = new PointLight('#ffd7a8', 9, 10, 1.4); key.position.set(-7, 2.9, 4); scene.add(key);
  const accentL = new PointLight('#8b5cf6', 6, 9, 1.6); accentL.position.set(-7, 2.6, -4); scene.add(accentL);
  const spot = new SpotLight('#ffffff', 0, 9, 0.45, 0.7, 1.3); spot.position.set(-7, 3.1, -3); scene.add(spot, spot.target);

  // ---------- screens ----------
  type SId = NonNullable<AptAct['screenId']>;
  const scr = Object.fromEntries((['gaming', 'lab', 'trophy'] as SId[]).map((id) => {
    const s = createBlinkingScreen(); F.screens[id].map = s.texture; F.screens[id].needsUpdate = true; return [id, s];
  })) as Record<SId, ReturnType<typeof createBlinkingScreen>>;
  const inRooms = materialsIn(scene), shownScreens = (['gaming', 'lab', 'trophy'] as SId[]).filter((id) => inRooms.has(F.screens[id]));   // some only exist when their story is switched on
  latePictures.push(...scr.gaming.both(acts[0], 1));
  // GitHub room: the wall shows the real contribution graph, the panel explains it
  const board = createGithubBoard(); F.screens.server.map = board.texture; F.screens.server.color.setScalar(0.76); F.screens.server.needsUpdate = true;
  let onGithub = () => {};
  fetch('/api/github', { credentials: 'same-origin', cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((d: GithubStats | null) => {
    if (!d?.recent || !d.languages) throw new Error('no data');
    board.draw(d);
    const live = acts.find((a) => a.key === 'live');
    if (live) { live.steps = githubSteps(d, content.githubNote); onGithub(); }
  }).catch(() => {
    board.draw(null, true);
    const live = acts.find((a) => a.key === 'live');
    if (live) { live.steps[0].blocks = [{ t: 'p', text: 'The live graph is unavailable right now. You can see it on my GitHub profile.' }]; onGithub(); }
  });

  const guide = new Guide(content.settings.accent);
  scene.add(guide.root);
  // The simple figure stays as the shape you can click; it is only seen if the owner's character cannot be loaded.
  const standIn = [...guide.root.children];
  standIn.forEach((o) => { o.visible = false; o.traverse((m) => { m.userData.hit = true; }); });
  let avatar: Avatar | null = null, hostReady = false, talkUntil = 0, talkKey = '', hostAct = 0, hostAt: RoomId | null = null, riseU = 0;
  const walker = new Walker();
  const eyeAt = new Vector3(), aimAt = new Vector3(), UP = new Vector3(0, 1, 0);
  const rung = new Set<string>();

  const picture = new Picture(renderer, scene, camera), pace = new Pace();

  // ---------- the tour timeline ----------
  const rail = buildRail(frameStops(acts, innerWidth, innerHeight));
  document.getElementById('g-scroll')!.style.height = `calc(${rail.units.toFixed(2)} * max(60vh, 420px) + 100vh)`;
  history.scrollRestoration = 'manual'; scrollTo(0, 0);
  // A thin line of light on the floor runs ahead of you to the next stop.
  const lineMat = new MeshBasicMaterial({ color: new Color('#8b5cf6'), transparent: true, opacity: 0.9 });
  const lines = rail.segs.map((s) => {
    if (s.sameRoom) return null;
    const pts = s.path.filter((_, i) => i % 3 === 0 || i === s.path.length - 1);
    const g = new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), 160, 0.018, 6, false), m = new Mesh(g, lineMat);
    m.position.y = 0.02; m.visible = false; scene.add(m); return { m };
  });

  // ---------- HUD ----------
  const $ = (id: string) => document.getElementById(id)!;
  const bubble = $('g-bubble'), card = $('g-card'), title = $('g-title'), toast = $('g-toast'), intro = $('g-intro');
  const el = (tag: string, cls: string, text: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  let shownTitle = -2, toastUntil = 0;
  // Lower third while walking into a room: which room, and what it is for.
  const showTitle = (i: number) => {
    if (i === shownTitle) return;
    shownTitle = i;
    title.classList.toggle('on', i >= 0);
    if (i >= 0) title.replaceChildren(el('p', 't-k', 'Next room'), el('p', 't-room', roomName(acts[i].room)), el('p', 't-line', acts[i].roomLine));
  };
  const soundBtn = $('g-sound') as HTMLButtonElement;
  const showSound = () => {   // "on" only when it can be heard: a browser may still wait for a click (scrolling does not count)
    const waits = wish.on && !audio.on; soundBtn.classList.toggle('asks', waits);
    soundBtn.setAttribute('aria-pressed', String(audio.on)); soundBtn.replaceChildren(...(waits ? ['♪ ', el('span', 'a-ask-t', 'Turn on '), 'sound'] : [audio.on ? '♪ ON' : '♪ OFF']));
  };
  soundBtn.addEventListener('click', () => { pressSound(); showSound(); });
  whenHeard(showSound); showSound();

  // ---------- moving through the tour ----------
  const dip = $('a-dip');
  const dwell = (i: number, s: number) => {
    const words = wordCount((acts[i].steps[s]?.blocks ?? []).filter((b): b is Block => ['p', 'ul', 'stats', 'flow'].includes(b.t)));
    // Short enough to keep moving; anyone who wants to read on taps to stop.
    return acts[i].key === 'prologue' ? Math.min(4, Math.max(2.8, words / 9 + 1)) : Math.min(6.8, Math.max(3, words / 6 + 1));
  };
  const pauseBtn = $('a-pause'); pauseBtn.addEventListener('click', () => player.toggle());
  let pauseLabel = '', toured = false;   // has the tour played by itself yet?
  // Any tap or click is a visitor taking over: stop, so nothing moves under their finger. Play/pause and sound are not.
  addEventListener('click', (e) => { if (player.playing && !(e.target as Element).closest('#a-pause,#a-start,#g-sound')) player.pause(); }, true);
  const player = createPlayer(rail, {
    dwell, reduced,
    onPlay: (on) => { document.body.classList.toggle('playing', on); if (on) toured = true; },
    sameRoom: (i, j) => acts[i].room === acts[j].room,
    direct: (to) => startMove(to),
    cut: (run) => { dip.classList.add('on'); setTimeout(() => { mv.on = false; run(); setTimeout(() => dip.classList.remove('on'), 90); }, reduced ? 0 : 260); },
  });
  const jumpTo = (i: number) => (i < 0 ? player.top() : player.go(i, 0));
  /** The very last step: there is no next one, so the panel offers the way back to the home screen. */
  const atEnd = () => curAct === acts.length - 1 && rail.stepAt(player.x) === acts[curAct].steps.length - 1;
  const goHome = () => { player.top(); setTimeout(() => startBtn.focus({ preventScroll: true }), reduced ? 50 : 400); };
  const cardUi = createCard(card, (s) => { player.pause(); if (curAct >= 0) player.go(curAct, s); }, (a) => { player.pause(); track('project', a.project?.slug ?? ''); openCaseStudy(a); }, () => { player.pause(); if (atEnd()) goHome(); else player.next(); }, { list: acts.flatMap((a, i) => (a.project ? [{ i, key: a.key, title: a.title, n: a.project.index + 1 }] : [])), go: (i) => { player.pause(); jumpTo(i); } });
  onGithub = () => cardUi.refresh();
  const mapBox = $('a-map'), map = createMinimap(mapBox, (r: RoomId) => {
    const i = acts.findIndex((a) => a.room === r);
    if (i >= 0) jumpTo(i);
  });
  const minutes = Math.max(1, Math.round((rail.segs.reduce((n, s, i) => n + s.walk * 1.1 + acts[i].steps.reduce((m, _, k) => m + dwell(i, k) + 1.6, 0), 0)) / 60));
  $('a-mins').textContent = `${minutes} min`;
  const startBtn = $('a-start');
  startBtn.addEventListener('click', () => player.play(1));
  const firstProject = acts.findIndex((a) => a.project && a.project.index >= 0);
  const projBtn = $('a-projects'); projBtn.hidden = firstProject < 0; projBtn.addEventListener('click', () => jumpTo(firstProject));

  // ---------- text version (screen readers, search engines, no WebGL) ----------
  const textV = $('a-text');
  textV.replaceChildren(el('h2', '', `${content.profile.name}: the story, as text`), ...acts.flatMap((a) => {
    const sec = document.createElement('section');
    sec.append(el('h3', '', `${roomName(a.room)}: ${a.title}`));
    if (a.project) sec.append(el('p', '', a.project.subtitle));
    for (const s of a.project?.sections ?? a.steps) {
      const text = 'title' in s ? s.title : s.label;
      sec.append(el('h4', '', text), ...s.blocks.flatMap((b) => (b.t === 'p' ? [b.text] : b.t === 'ul' ? b.items : b.t === 'flow' ? b.items.map((x) => `${x.name}: ${x.text}`) : b.t === 'stats' ? b.items.map((x) => `${x.value} ${x.label}`) : b.t === 'pairs' ? b.items.map((x) => `${x.name}: ${x.text}`) : b.t === 'groups' ? b.items.map((x) => `${x.name}: ${x.tags.join(', ')}`) : b.t === 'links' ? b.items.map((x) => `${x.label}: ${x.url.replace(/^mailto:|\?.*$/g, '')}`) : [])).map((t) => el('p', '', t)));
    }
    return [sec];
  }), (() => { const p = el('p', '', 'Short on time? '); const l = document.createElement('a'); l.href = '/resume'; l.textContent = 'Read the one-page essentials.'; p.append(l); return p; })());

  // ---------- modes + pause menu ----------
  const questLog = () => { player.pause(); openPanel('All stops', `${visitedActs.size} of ${acts.length} stops seen · ${secrets.size} of 3 secrets found. Pick a stop to go there.`, acts.map((a, i) => ({
    label: `${visitedActs.has(i) ? '✓' : '○'}  ${roomName(a.room)} · ${a.stop}`, run: () => { player.pause(); jumpTo(i); },
  }))); };
  const menu = () => { player.pause(); openPanel('Menu', 'Space plays or pauses. → is next, ← is back.', [
    { label: toured && player.x > 0 && !atEnd() ? '▶  Continue the tour' : '▶  Play the tour', run: () => player.toggle() },
    { label: '📜  All stops', run: questLog },
    { label: '⏩  Fast tour (double speed)', run: () => player.fast() },
    { label: wish.on ? '🔇  Sound off' : '🔊  Sound on', run: () => soundBtn.click() },
    { label: '⚡  Essentials (one page, no 3D)', run: () => { location.href = '/resume'; } },
    { label: '↺  Restart from the front door', run: () => { player.pause(); player.top(); } },
  ]); };
  $('a-menu').addEventListener('click', menu);
  const visitedActs = new Set<number>();

  // ---------- bright or night ----------
  const litRooms = new Set<RoomId>(); let brightK = 0;
  /** The main lights: of one room (its wall switch) or of the whole home (the terminal). Answers with a line to show. */
  const switchLights = (id?: RoomId): string => {
    if (id) { if (!litRooms.delete(id)) litRooms.add(id); return litRooms.has(id) ? 'Lights on 💡' : 'Lights off 🌙'; }
    if (litRooms.size) litRooms.clear(); else ROOMS.forEach((r) => litRooms.add(r.id));
    return litRooms.size ? 'Lights on: bright theme. Type theme again for night.' : 'Lights off: night theme.';
  };
  const terminal = () => { player.pause(); openTerminal(content, {
    game: () => openGame(content, () => {}), theme: () => switchLights(), morph: () => {},
    go: (_id, slug) => { const i = projectStop(acts, slug); if (i < 0) return false; jumpTo(i); },
  }); };

  // ---------- hover + click ----------
  const ray = new Raycaster(), ndc = new Vector2(9, 9), tip = $('g-tip');
  const targets = [...F.clickables, { key: 'guide', obj: guide.root as Object3D, label: 'Say hi' }];
  let hovered: (typeof targets)[number] | null = null, hoverDirty = false, hoverNext = 0, sayUntil = 0, sayLine = '';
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
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); hoverDirty = true; mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`; }, { passive: true });
  const mouse = { x: -1, y: -1, t: 0 };
  /** Nothing in the room lights up behind a panel or button, or under a mouse left lying still while the tour plays. */
  const mouseBusy = (now: number) => (player.playing && now - mouse.t > 2500) || !!document.elementFromPoint(mouse.x, mouse.y)?.closest('button,a,dialog,.g-card,.a-map,.a-panel');
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(targets.map((x) => x.obj), true);
    const wall = ray.intersectObjects(shell.solids, false).find((w) => ((w.object as Mesh).material as Material).opacity > 0.5)?.distance ?? Infinity;
    for (const h of hits) {
      if (h.distance > wall + 0.05) return null;   // behind a wall or a closed door
      if (!shown(h.object) && !(h.object as Mesh).userData.hit) continue;
      let o: Object3D | null = h.object;
      while (o) { const f = targets.find((x) => x.obj === o); if (f) return shown(f.obj.parent) ? f : null; o = o.parent; }
    }
    return null;
  };
  let headSeen = true, closeUp = -1, closeUntil = 0, pressed = -1, pressedAt = 0;
  let rings: number[] = [], welcome = 0;
  const ACT_OF: Record<string, string> = { desk: 'prologue', skills: 'skills', coop: 'coop', live: 'live', player2: 'player2', labscreen: 'gameover' };
  const speaker = () => openPanel('Smart speaker', 'Ask me where to go.', acts.filter((a, i) => i === 0 || a.key === 'project:0' || a.act !== acts[i - 1].act).map((a) => ({
    label: { prologue: 'Who are you?', skills: 'What can you do?', experience: 'Where have you worked?', 'project:0': 'Show me the projects', gameover: 'Ever failed?', coop: 'Beyond code?', live: 'What are you building now?', player2: 'How do I reach you?' }[a.key] ?? a.title,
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
  const openUrl = (url: string) => {
    const u = safeUrl(url); if (!u) return;
    const a = document.createElement('a'); a.href = u; a.rel = 'noopener noreferrer';
    if (/^\/files\/.+\.pdf$/.test(u)) a.download = u.slice(7); else if (!u.startsWith('mailto:')) a.target = '_blank';
    a.click();
  };
  addEventListener('click', (e) => {
    if ((e.target as Element).closest('button,a,dialog,.g-card,.a-map,.a-panel')) return;
    const touch = (e as PointerEvent).pointerType === 'touch';
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const h = pick();
    if (touch) ndc.set(9, 9);   // a finger does not hover
    if (!h) return;
    track('apt-click', h.key.split(':')[0], true);
    if (h.key === 'cat' && ++catClicks >= 5) { catClicks = 0; catUntil = performance.now() + 1800; say('🐈 *does a backflip*'); secret('Cat Whisperer'); return; }
    if (h.key === 'fridge') { say(FRIDGE[fridgeN++ % FRIDGE.length]); if (fridgeN === FRIDGE.length) secret('Fridge Raider'); return; }
    if (SAY[h.key]) return say(SAY[h.key]);
    player.pause();
    if (h.key.startsWith('project:') || h.key === 'experience') { const i = acts.findIndex((a) => a.key === h.key); if (i >= 0) { if (i === curAct) openCaseStudy(acts[i]); else jumpTo(i); } return; }
    if (h.key === 'chair') return jumpTo(0);
    if (h.key === 'desk') return terminal();
    if (h.key === 'arcade') return openGame(content, () => {});
    if (h.key === 'resume') { const pic = resumePicture(content.profile.resume); return pic ? openPicture(pic, 'My resume', resumeUrl()) : openUrl(resumeUrl()); }
    if (h.key.startsWith('link:')) return openUrl(h.key.slice(5));
    if (h.key.startsWith('skill:')) { pressed = Number(h.key.slice(6)); pressedAt = performance.now(); return say(h.label); }
    if (h.key === 'speaker') return speaker();
    if (h.key === 'drawer' && content.certificates?.length) {
      return openPanel('Certificate drawer', 'Things I studied for and finished.', content.certificates.map((c) => ({
        label: `${c.title}${c.issuer ? ` · ${c.issuer}` : ''}${safeUrl(c.url) ? ' ↗' : ''}`,
        run: () => { const u = safeUrl(c.url); if (u) window.open(u, '_blank', 'noopener,noreferrer'); },
      })));
    }
    if (h.key === 'doorbell') {
      const t = performance.now(); rings = [...rings.filter((r) => t - r < 9000), t]; if (!wish.silenced) audio.ring(); clearTimeout(welcome);
      if (rings.length >= 5) { rings = []; say('Welcome home.'); void ownersDoor(); return; }   // the owner's secret ring
      say('Coming! 🏃'); if (scrollY < 40) welcome = window.setTimeout(() => player.go(0), rings.length > 1 ? 3000 : 1700); return;
    }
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
    if (konami >= 4) return;   // typing the Konami code: don't move the tour
    const onControl = (e.target as Element | null)?.closest?.('button,a,[role=button]');
    if (e.key === ' ' && !onControl) { e.preventDefault(); player.toggle(); }
    if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); player.pause(); player.next(); }
    // From one end of the tour to the other. The browser's own Home and End are caught half way by the walk to the next stop.
    if (e.key === 'Home') { e.preventDefault(); jumpTo(-1); }
    if (e.key === 'End') { e.preventDefault(); jumpTo(acts.length - 1); }
    if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); player.pause(); player.prev(); }
  });

  let pixelOn = 0, screenDpr = 0;
  const builtFor = fitDistance(1.2, 1, innerWidth, innerHeight, 40);
  const resize = () => {
    screenDpr = devicePixelRatio;
    picture.setSize(innerWidth, innerHeight, pixelOn || fullDensity(innerWidth, innerHeight, devicePixelRatio, phone));
    camera.aspect = innerWidth / innerHeight;
    // Wide windows: cap the sideways angle, or everything at the edges stretches like a fisheye.
    camera.fov = fovOf(innerWidth, innerHeight);
    camera.zoom = MathUtils.clamp(builtFor / fitDistance(1.2, 1, innerWidth, innerHeight, 40), 0.55, 1);   // the window got smaller since the camera path was made: see more, so pictures still fit
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  // ---------- frame ----------
  const camPos = new Vector3(-13.85, 1.6, 0);
  const S: Sample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, stage: 0 }, S2: Sample = { ...S };
  const head = new Vector3(), tmp = new Vector3(), tmp2 = new Vector3(), spotAt = new Vector3(-7.4, 1, -6.9);
  const sway = new Vector2(), keyAt = new Vector3(-5, 2.9, 0), accAt = new Vector3(-7, 2.6, -4);
  const cA = new Color(), cB = new Color(), cC = new Color(), white = new Color('#ffffff');
  // ---------- straight to a step or exhibit in this room ----------
  // The tour position jumps at once (so the panel answers at once) and the picture glides over in one smooth move.
  const POSE = ['x', 'y', 'z', 'yaw', 'pitch', 'stage'] as const;
  const mv = { on: false, t0: 0, T: 1, act: 0, off: { ...S }, vel: { ...S } };
  const was = { ...S }, seen: Sample = { ...S }, speed: Sample = { ...S };   // what was on screen last frame, and how fast it was moving
  const startMove = (to: number) => {
    rail.sample(to, S2);
    for (const c of POSE) { mv.off[c] = c === 'yaw' ? Math.atan2(Math.sin(seen.yaw - S2.yaw), Math.cos(seen.yaw - S2.yaw)) : seen[c] - S2[c]; mv.vel[c] = speed[c]; }
    const d = Math.hypot(mv.off.x, mv.off.z);
    mv.T = MathUtils.clamp(0.4 + d * 0.15 + Math.abs(mv.off.yaw) * 0.3, 0.45, 1.3);
    mv.on = true; mv.t0 = performance.now(); mv.act = Math.max(0, curAct);
    lastX = to;
  };
  // ---------- quality levels ----------
  // None of them touches the sharpness: a slow computer loses extras (shadow updates, glow), never the detail.
  const QUALITY = [
    { name: 'high', glow: true, shadowEvery: 4 },
    { name: 'medium', glow: true, shadowEvery: 8 },
    { name: 'low', glow: false, shadowEvery: 0 },
  ];
  let qLevel = phone ? 1 : 0, Q = QUALITY[qLevel], fpsSum = 0, fpsN = 0, lastNow = 0;
  const setQuality = (i: number) => { qLevel = i; Q = QUALITY[i]; picture.glow = Q.glow; document.body.dataset.quality = Q.name; };
  let frameNo = 0;
  setQuality(qLevel);
  let lastHex = '', lastX = 0, facing = Math.PI, curAct = -1, lastClock = 0, arrivedAt = 0, arrived = -1;
  const clock0 = performance.now();
  const visited = new Set<RoomId>();
  const stackProjects = shownWork(content).map((p, i) => ({ p, i })).filter(({ i }) => F.stack.keys.some((q) => q.used.includes(i)));
  const ss = MathUtils.smoothstep;
  /** How far the picture moves over so the exhibit sits in the space the panel leaves free. */
  const shift = { x: 0, y: 0 }, sharp = createSharp(renderer.domElement), linkWall = createLinkWall(renderer.domElement, F.linkWall);
  /** The host as round pieces on the screen. Writing laid over the wall must stop at his outline: he stands in front of it. */
  const hostBones: { o: Object3D; r: number }[] = [], hostBody = (): Blob[] => {
    if (!avatar) return [];
    const thick = (n: string) => (/Idx|Mid|Rng|Pky|Thumb/.test(n) ? 0.02 : /Hand/.test(n) ? 0.045 : /El/.test(n) ? 0.055 : /Sh|Clav/.test(n) ? 0.075 : /Hip|Knee|Foot/.test(n) ? 0.09 : /head/i.test(n) ? 0.14 : 0.16);
    if (!hostBones.length) avatar.root.traverse((o) => { if ((o as Object3D & { isBone?: boolean }).isBone) hostBones.push({ o, r: thick(o.name) }); });
    const out: Blob[] = [], put = (r: number) => {   // tmp: a point of him in the room
      const v = tmp.applyMatrix4(camera.matrixWorldInverse); if (v.z > -0.2) return;
      const k = (camera.projectionMatrix.elements[5] * innerHeight) / 2 / -v.z; v.applyMatrix4(camera.projectionMatrix);
      out.push({ left: (v.x * 0.5 + 0.5) * innerWidth - r * k, y: (-v.y * 0.5 + 0.5) * innerHeight, r: r * k });
    };
    for (const { o, r } of hostBones) {
      const limb = r < 0.1 && (o.parent as Object3D & { isBone?: boolean }).isBone ? 3 : 0;
      for (let i = 0; i <= limb; i++) { o.getWorldPosition(tmp); if (i) tmp.lerp(o.parent!.getWorldPosition(tmp2), i / 4); put(r); }
      if (r === 0.14) { o.getWorldPosition(tmp).y += 0.14; put(r); }
    }
    return out;
  };
  const measureShift = () => {
    if (stacked(innerWidth, innerHeight)) { shift.x = 0; shift.y = 0.21; } else { shift.x = Math.min(0.2, (card.offsetLeft + card.offsetWidth) / 2 / innerWidth); shift.y = 0; }
  };
  addEventListener('resize', measureShift); measureShift();

  // ---------- getting rooms ready ----------
  // The curtain lifts as soon as the view from the front door is ready. The other rooms are painted and handed to
  // the graphics card in small pieces while you read the title, in the order you will visit them.
  const upload = (tx: Texture) => { if (isReplaced(tx)) return; if (paintNow(tx)) tx.needsUpdate = true; renderer.initTexture(tx); };
  const waiting = new Map<RoomId, Texture[]>();   // rooms not painted yet, and what they still need
  const unseen: RoomId[] = [];                    // painted, but their shapes are not on the graphics card yet
  /** Draws one room into a tiny off-screen picture, so its shapes reach the graphics card before you walk in. */
  const tiny = new WebGLRenderTarget(32, 32, { type: HalfFloatType }), above = new PerspectiveCamera(60, 1, 0.1, 200);
  above.position.set(0, 30, 0.01); above.lookAt(0, 0, 0); above.updateMatrixWorld();
  const preview = (id: RoomId) => {
    const was = ROOMS.map((r) => shell.rooms[r.id].visible);
    ROOMS.forEach((r) => { shell.rooms[r.id].visible = r.id === id; });
    renderer.setRenderTarget(tiny); renderer.render(scene, above); renderer.setRenderTarget(null);
    ROOMS.forEach((r, i) => { shell.rooms[r.id].visible = was[i]; });
  };
  /** You are about to see this room: whatever is still missing has to happen now. */
  const finishRoom = (id: RoomId) => { const left = waiting.get(id); if (left) { waiting.delete(id); left.forEach(upload); } };
  /** One small piece of preparation. */
  const prepareNext = () => {
    const pic = latePictures.shift();
    if (pic) { renderer.initTexture(pic); return; }
    if (roomsReady && unseen.length) { preview(unseen.shift()!); return; }
    const [id, left] = waiting.entries().next().value ?? [];
    if (!id || !left) return;
    const tx = left.shift();
    if (tx) upload(tx); else { waiting.delete(id); unseen.push(id); }
  };
  /** The graphics driver prepares the programs side by side, instead of one by one the first time each is needed.
      They must be made for the off-screen picture the effects use; for the screen itself they'd be the wrong ones. */
  const programs = (root: Scene) => {
    renderer.setRenderTarget(tiny); const done = renderer.compileAsync(root, camera); renderer.setRenderTarget(null); return done;
  };
  void import('./me').then(({ Avatar }) => Avatar.load()).then(async (a) => {
    a.soften(scene.environment!, 0.5);
    texturesIn(a.root).forEach((tx) => renderer.initTexture(tx));
    renderer.setRenderTarget(tiny); const done = renderer.compileAsync(a.root, camera, scene); renderer.setRenderTarget(null);
    await done;
    guide.root.add(a.root); avatar = a;
  }).catch((err) => { console.warn('character not loaded, using the simple figure', err); standIn.forEach((o) => { o.visible = true; }); }).finally(() => { hostReady = true; F.loadResume(); renderer.shadowMap.needsUpdate = true; });
  const FIRST: RoomId[] = ['living', 'hall', 'gaming'];
  const canEnter = () => roomsReady && hostReady && !FIRST.some((id) => waiting.has(id) || unseen.includes(id));
  let heldFrom = 0;
  const later: Object3D[] = [];   // left out of the picture until you walk in
  let roomsReady = false;   // the rooms' programs, prepared once the curtain is up
  let ambient = 0.1;
  let prevT = performance.now(), lastBubble = '';
  let opening = 2, judgeFrom = Infinity;   // frame rate only counts once loading has settled
  // ---------- while the opening film covers the page ----------
  // Nobody sees the rooms yet, so all of them are painted and handed to the graphics card now, not while you walk.
  const GL = renderer.getContext() as WebGL2RenderingContext; let sync: WebGLSync | null = null;
  const fence = () => { sync = GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0); GL.flush(); };
  const gpuFree = () => { if (sync && GL.getSyncParameter(sync, GL.SYNC_STATUS) === GL.SIGNALED) { GL.deleteSync(sync); sync = null; } return !sync; };
  /** Waits until the graphics card has finished what it was given (at most 200 ms). */
  const gpuDone = async () => { fence(); for (let i = 0; i < 12; i++) { await new Promise((d) => setTimeout(d, 16)); if (gpuFree()) return; } };
  let asked = false, pieces = 0, rehearsed = 0;
  const left = () => { let n = unseen.length + latePictures.length; for (const w of waiting.values()) n += w.length + 1; return n; };
  const askPrograms = () => { if (!asked) { asked = true; void programs(scene).then(() => { roomsReady = true; }); } };
  const backstage = () => {
    askPrograms();
    // One piece at a time while the film moves, and the next only when the graphics card has finished the last: the film shares that card.
    if (gpuFree() && left()) {
      const until = performance.now() + (film.moving ? 0 : 12);
      do { if (unseen.length && !latePictures.length && !waiting.size && !roomsReady) break; prepareNext(); } while (left() && performance.now() < until);
      fence();
    }
    pieces = Math.max(pieces, left(), 1); film.progress(0.55 + 0.45 * (1 - left() / pieces) * (roomsReady && hostReady ? 1 : 0.9));
    return !left() && roomsReady && hostReady;
  };
  const frame = (now: number) => {
    // The front door is drawn for the first time while the film stands still (that holds up the graphics card for a moment),
    // and three times in all, so the first one you see is not the first one drawn.
    if (film.covers && film.moving) { backstage(); requestAnimationFrame(frame); return; }
    if (!opening && film.covers) {
      if (!backstage() && !film.hurry) { requestAnimationFrame(frame); return; }
      if (++rehearsed > 3) { film.ready(); if (film.covers) { requestAnimationFrame(frame); return; } }
    }
    const t = (now - clock0) / 1000;
    // Time-based smoothing: same feel at 30, 60 or 144 fps (k is the per-frame amount at 60 fps).
    const dt = Math.min(0.1, Math.max(0, (now - prevT) / 1000)); prevT = now;
    const sm = (k: number) => (reduced ? 1 : 1 - Math.pow(1 - k, dt * 60));
    // Pressing play right after opening: he holds the door for a moment, so the first rooms are ready when you walk in.
    const early1 = lastX === 0 && !opening && player.playing && !canEnter();
    if (early1) heldFrom ||= now;
    const hold = early1 && now - heldFrom < 4000;
    if (startBtn.classList.contains('wait') !== hold) startBtn.classList.toggle('wait', hold);
    const x = opening ? 0 : player.tick(hold ? 0 : dt);
    const part: TourPart = rail.at(x);
    const moved = Math.abs(x - lastX), dir = x >= lastX ? 1 : -1; lastX = x;
    rail.sample(x, S);
    const mvS = (now - mv.t0) / 1000, mk = mv.on ? Math.min(1, mvS / mv.T) : 1;
    if (mv.on) {
      const h = (2 * mk - 3) * mk * mk + 1, v = ((mk - 2) * mk + 1) * mk * mv.T;   // starts at the speed the picture already had, ends still
      for (const c of POSE) S[c] += mv.off[c] * h + mv.vel[c] * v;
      if (mvS > mv.T) mv.on = false;
    }
    if (dt > 0) for (const c of POSE) { const w = S[c] - seen[c]; speed[c] = moved > 0.5 || Math.abs(w) > 1 ? 0 : (c === 'yaw' ? Math.atan2(Math.sin(w), Math.cos(w)) : w) / dt; seen[c] = S[c]; }
    camPos.set(S.x, S.y, S.z);

    // ---------- where we are ----------
    const early = part.kind === 'door' || (part.kind === 'walk' && part.act === 0);
    const actIdx = part.kind === 'door' ? 0 : part.act, A = acts[actIdx], moving = mv.on && part.kind === 'hold', P = acts[moving ? mv.act : Math.max(0, actIdx - 1)], seg = rail.segs[actIdx];
    const holding = part.kind === 'hold', holdK = holding ? part.k : 0;
    // The panel opens as you arrive, not after.
    const stopIdx = holding || (part.kind === 'walk' && part.k > 0.88) ? actIdx : -1;
    const step = holding ? rail.stepAt(x) : 0;
    curAct = part.kind === 'door' ? -1 : actIdx;
    const blendK = part.kind === 'walk' && actIdx > 0 ? ss(part.k, 0.25, 0.8) : moving ? ss(mk, 0, 0.9) : 1;

    // ---------- the host: always waiting at the next stop, never in the way ----------
    const toCam = () => Math.atan2(camPos.x - walker.g.x, camPos.z - walker.g.z);
    let pose: Pose = STAND, goX: number, goZ: number;
    // Same room: he walks there himself. Another room: he changes places while out of sight.
    const show = part.kind === 'walk' && actIdx > 0 && part.k < (seg.sameRoom ? 0.06 : seg.swap < 0 ? 0.5 : seg.swap) ? actIdx - 1 : actIdx;
    const seated = early && (part.kind === 'walk' ? part.k : 0) < 0.68;
    [goX, goZ] = seated ? [STOOD.x, STOOD.z] : acts[show].at;
    const elsewhere = hostAt !== acts[show].room; hostAt = acts[show].room; hostAct = show;
    const put = elsewhere || reduced || (moved > 3 && !mv.on);
    if (put) { walker.place(goX, goZ, guide.root.rotation.y); riseU = seated ? 0 : REST; }
    // At his desk until you come through the door, then he gets up to greet you. If you go back, he walks back and sits down again.
    if (!seated) riseU = Math.min(REST, riseU + dt);
    else if (riseU > ON_FEET) riseU = Math.max(ON_FEET, riseU - dt);
    else if (riseU < ON_FEET || (walker.left < 0.06 && Math.abs(Math.atan2(Math.sin(walker.g.yaw - STOOD.yaw), Math.cos(walker.g.yaw - STOOD.yaw))) < 0.12)) riseU = Math.max(0, riseU - dt * 0.9);
    const R = rising(riseU), inChair = riseU < ON_FEET;
    if (hostAt === 'gaming') { const { top, base } = F.chair; top.position.set(R.chair.x, -R.chair.sink, R.chair.z); top.rotation.y = R.chair.yaw; base.position.set(R.chair.x, 0, R.chair.z); }
    if (inChair) { pose = R.sit > 0.5 ? sitPose(t) : STAND; facing = R.yaw; }
    else if (seated) { facing = STOOD.yaw; pose = STAND; }
    else {
      const a = acts[show], c = toCam(); facing = c;
      if (a.look !== 'camera') { F.anchors[a.look].getWorldPosition(tmp); const l = Math.atan2(tmp.x - walker.g.x, tmp.z - walker.g.z); facing = c + Math.atan2(Math.sin(l - c), Math.cos(l - c)) * 0.42; }
      pose = a.pose === 'wave' && walker.left > 0.5 ? STAND : a.pose === 'wave' ? wavePose(t) : a.pose === 'point' ? pointPose(t) : talkPose(t);
    }
    if (now < sayUntil && !early && walker.left < 0.3) { pose = wavePose(t); facing = toCam(); }
    if (walker.g.snap) { if (inChair) walker.place(R.x, R.z, R.yaw); else walker.place(goX, goZ, facing); }
    else if (inChair) walker.carry(R.x, R.z, R.yaw, dt); else walker.step(goX, goZ, facing, dt);
    const gait = walker.g.amount;
    if (gait > 0.001) pose = mixPose(pose, walkPose(walker.phase), gait);
    guide.root.position.set(walker.g.x, 0, walker.g.z); guide.root.rotation.y = walker.g.yaw;
    guide.apply(pose);
    if (avatar) {
      const key = `${actIdx}:${step}`;   // he talks when there is something new to explain, not all the time
      if (key !== talkKey) { talkKey = key; talkUntil = now + 6500; }
      const from = guide.root.position, turnTo = (v: Vector3) => v.sub(from).applyAxisAngle(UP, -guide.root.rotation.y).divideScalar(avatar!.root.scale.x);
      const show = acts[hostAct].frame?.at ?? acts[hostAct].lookAt; aimAt.set(...show); turnTo(aimAt); turnTo(eyeAt.copy(camPos));
      avatar.update(pose, { t, dt, talk: now < talkUntil || now < sayUntil ? pose.talk : 0, still: reduced, hello: now < sayUntil && !early, eye: eyeAt, aim: Math.hypot(aimAt.x, aimAt.z) > 0.6 ? aimAt : null, gait: walker.g, seat: inChair ? R : null });
    }
    walker.g.snap = false;
    head.copy(guide.root.position).setY(1.45);

    // ---------- act theme ----------
    const color = cA.set(P.color).lerp(cB.set(A.color), blendK);
    F.led.emissive.copy(color); F.rugGlow.emissive.copy(color);
    accentL.color.copy(color); lineMat.color.copy(color).multiplyScalar(2.2);
    // The page's accent changes once per move: rewriting it every frame restyles the whole page every frame.
    const accent = (blendK > 0.5 ? A : P).color;
    if (accent !== lastHex) { lastHex = accent; document.documentElement.style.setProperty('--act', accent); }
    const sa = SKY[P.sky], sb = SKY[A.sky], k = blendK;
    const mix = (p: number, q: number) => p + (q - p) * k;
    shell.sky.top.set(sa.top).lerp(cC.set(sb.top), k); shell.sky.bottom.set(sa.bottom).lerp(cC.set(sb.bottom), k);
    sun.color.set(sa.sun).lerp(cC.set(sb.sun), k); sun.intensity = mix(sa.si, sb.si);
    (shell.sky.sun.material as { opacity: number }).opacity = mix(sa.sunVis, sb.sunVis);
    (shell.sky.moon.material as { opacity: number }).opacity = mix(sa.moon, sb.moon);
    shell.sky.windows.opacity = mix(sa.city, sb.city);
    shell.sky.skyline.color.copy(shell.sky.bottom).multiplyScalar(0.12);
    if (shell.view.visible) { shell.city.set(shell.sky.top, shell.sky.bottom, mix(sa.city, sb.city)); shell.city.tick(reduced ? 0 : t); }
    const stage = 0.2 + 0.8 * S.stage;
    hemi.intensity = mix(sa.hemi, sb.hemi) * (1.15 - stage * 0.35) + ambient + brightK * 1.5;

    // lights follow the camera's room (key) and the act's room (accent + spot)
    const camRoom = roomAt(camPos.x, camPos.z);
    const kr = roomDef(camRoom ?? 'hall');
    brightK += ((camRoom && litRooms.has(camRoom) ? 1 : 0) - brightK) * sm(0.12); scene.environmentIntensity = 0.18 + brightK * 0.35;
    ambient += ((camRoom ? AMBIENT[camRoom] : 0.1) - ambient) * sm(0.05);
    keyAt.lerp(tmp2.set(early ? -5 : (kr.x0 + kr.x1) / 2, 2.9, (kr.z0 + kr.z1) / 2), sm(0.06));
    key.position.copy(keyAt); key.color.lerp(cC.set(kr.light), sm(0.08));
    key.intensity += ((camRoom === 'hall' ? 5 : camRoom === null ? 3 : 8 - stage * 2) + brightK * 5 - key.intensity) * sm(0.08);
    const lit = blendK > 0.5 ? A : P, ar = roomDef(lit.room);
    accAt.lerp(tmp2.set((ar.x0 + ar.x1) / 2, 2.6, (ar.z0 + ar.z1) / 2), sm(0.06));
    accentL.position.copy(accAt); accentL.intensity = 5 + stage * 2;
    spotAt.lerp(F.anchors[lit.spot].getWorldPosition(tmp2), sm(0.06));
    spot.target.position.copy(spotAt);
    spot.position.set(MathUtils.lerp(accAt.x, spotAt.x, 0.4), 3.05, MathUtils.lerp(accAt.z, spotAt.z, 0.4));
    spot.color.copy(white).lerp(color, 0.35);
    spot.intensity = 8 + stage * 7;   // the spot sits ~1 m from its target: more washes posters out under bloom

    // ---------- rooms: draw only what's near; doors open before you reach them ----------
    let shadowDue = frameNo === 4, doorsMoving = false;   // the first shadows can wait until the curtain is up
    rail.sample(x + 0.7 * dir, S2);
    // The front door stays open until you are clear of it, then closes behind you. Walking back opens it again.
    const inside = early ? camPos.x > -8.9 && !(dir < 0 && S2.x < -8.9) : true;
    for (const d of shell.doors) {
      const m = doorPoints(d.def).mid;
      const nearC = Math.hypot(camPos.x - m[0], camPos.z - m[1]), soon = Math.hypot(S2.x - m[0], S2.z - m[1]);
      d.want = d.def.b === 'outside' ? (part.kind === 'door' ? ss(part.k, 0.3, 0.9) : inside ? 0 : 1) : nearC < 1.45 || soon < 1.0 ? 1 : 0;   // late enough to read the plate first
      const swing = (d.want - d.open) * (moved > 0.5 ? 1 : sm(0.09));
      d.open += swing; if (Math.abs(swing) > 0.001) doorsMoving = true;
      d.leaf.rotation.y = d.open * 1.55 * d.swing;
      d.leaf.visible = x > 0 || d.def.b === 'outside';
      // A door is heard once, as it starts to open near you, from the side it is on.
      if (d.open < 0.02) rung.delete(d.def.id);
      else if (d.want > d.open && !rung.has(d.def.id)) {
        rung.add(d.def.id); const e = camera.matrixWorld.elements;
        if (nearC < 5) audio.door(((m[0] - camPos.x) * e[0] + (m[1] - camPos.z) * e[2]) / Math.max(1, nearC), nearC < 3 ? 1 : 0.6);
      }
    }
    if (x > 0 && later.length) later.splice(0).forEach((o) => { o.visible = true; });
    const entry = camRoom === null || shell.doors.some((d) => d.def.b === 'outside' && d.open > 0.004);
    if (shell.porch.visible !== entry) { shell.porch.visible = entry; shadowDue = true; }
    // A room exists only while you can see it: you stand in it, or one of its doors is open.
    for (const r of ROOMS) {
      const seen = r.id === camRoom || shell.doors.some((d) => (d.def.a === r.id || d.def.b === r.id) && d.open > 0.004);
      if (seen) finishRoom(r.id);
      if (shell.rooms[r.id].visible !== seen) { shell.rooms[r.id].visible = seen; shadowDue = true; }
    }
    shell.view.visible = x > 0 && WINDOWS.some((w) => shell.rooms[w.room].visible);   // no window in sight: no sky, no city to draw
    const nxt = acts[Math.min(acts.length - 1, actIdx + 1)].room;
    // Each room has its song. It takes over as the door to that room opens, softly, and fully once you are inside.
    const from = early ? A.room : P.room, into = from !== A.room && shell.doors.some((d) => (d.def.a === A.room || d.def.b === A.room) && d.open > 0.12 && Math.hypot(camPos.x - doorPoints(d.def).mid[0], camPos.z - doorPoints(d.def).mid[1]) < 2.2);
    const song = songFor(from, A.room, camRoom, holding && !moving, into);
    audio.place(song.room, part.kind === 'door' ? 0.1 + 0.25 * ss(part.k, 0.3, 0.9) : song.inside, acts.slice(actIdx).find((a) => a.room !== song.room)?.room);
    for (const s of F.signs) { const on = s.room === nxt || s.room === A.room ? 0.78 : 0.4; s.mat.color.setScalar(s.mat.color.r + (on - s.mat.color.r) * sm(0.08)); }
    for (const f of F.frames) { const near = Math.abs(camPos.x - f.x) < 2.2 && Math.abs(camPos.z) < 2.2 ? 0.55 : 0.04; f.mat.emissiveIntensity += (near - f.mat.emissiveIntensity) * sm(0.06); }

    // ---------- screens ----------
    const blink = Math.floor(t * 2) % 2 === 0;
    const idle = (id: SId) => acts.find((a) => a.screenId === id)!;
    for (const id of shownScreens) {
      const a = !early && A.screenId === id ? A : acts.slice(0, actIdx + 1).reverse().find((q) => q.screenId === id) ?? idle(id);
      if (!a) continue;
      const hp = a.screen === 'boss' && a === A ? (stopIdx === actIdx ? 1 - holdK * 0.9 : 1) : a.screen === 'boss' && acts.indexOf(a) < actIdx ? 0.1 : 1;
      if (shell.rooms[a.room].visible) F.screens[id].map = scr[id].draw(a, hp, blink, null);
    }
    F.wallScreens.forEach((m, i) => { const on = A.project?.index === i && blendK > 0.4 ? 0.82 : 0.34; m.color.setScalar(m.color.r + (on - m.color.r) * sm(0.07)); });
    if (F.workScreen) { const on = A.key === 'experience' && blendK > 0.4 ? 0.8 : 0.34; F.workScreen.color.setScalar(F.workScreen.color.r + (on - F.workScreen.color.r) * sm(0.07)); }
    // tech-stack wall: keys light up one by one, then project by project, so you see what was used where
    if (shell.rooms.study.visible) {
      const here = A.key === 'skills' && stopIdx === actIdx, since = (now - arrivedAt) / 1000;
      const label = here ? A.steps[step].label : '', cyc = stackProjects.length ? stackProjects[Math.floor(t / 2.6) % stackProjects.length] : null;
      const show = label === 'Where I used it' ? cyc : null;
      F.stack.head(show ? `${show.p.title} uses` : 'My tech stack', show ? show.p.color || '#22d3ee' : '#22d3ee');
      F.stack.keys.forEach((q, i) => {
        const hit = i === pressed && now - pressedAt < 1400, on = show ? q.used.includes(show.i) : !here || reduced || since * 9 > i;
        const down = (hit && now - pressedAt < 220) || (here && !show && !reduced && Math.abs(since * 9 - i) < 0.6);
        q.mat.color.setScalar(q.mat.color.r + ((hit ? 0.95 : on ? 0.74 : 0.13) - q.mat.color.r) * sm(0.16));
        q.mesh.position.z += ((down ? q.z - 0.035 : show && on ? q.z + 0.03 : q.z) - q.mesh.position.z) * sm(0.25);
      });
    }
    const coop = A.key === 'coop' && stopIdx === actIdx;
    F.trophies.forEach((tr, i) => {
      tr.glow.emissiveIntensity += (((coop && holdK * F.trophies.length * 1.6 > i) || i === closeUp ? 0.9 : 0) - tr.glow.emissiveIntensity) * sm(0.1);
      const up = i === closeUp && now < closeUntil;
      tr.mesh.position.lerp(tmp2.copy(tr.home).setZ(up ? tr.home.z + 0.5 : tr.home.z).setY(up ? tr.home.y + 0.1 : tr.home.y), sm(0.1));
      tr.mesh.rotation.y = up ? t * 2 : tr.mesh.rotation.y * (1 - sm(0.1));
    });
    if (now > closeUntil) closeUp = -1;
    F.rackLeds.forEach((m, i) => m.color.set(Math.sin(t * (5 + i * 3) + i) > 0 ? '#22c55e' : '#0b3d1e').multiplyScalar(2));
    F.stationGlow.forEach((m, i) => { const on = A.key === `project:${i}` ? 2.4 : acts.findIndex((a) => a.key === `project:${i}`) < actIdx ? 1.2 : 0.3; m.emissiveIntensity += (on - m.emissiveIntensity) * sm(0.08); });
    F.carts.forEach((c, i) => c.mesh.position.lerp(!early && i === actIdx ? F.slot : c.home, sm(0.08)));
    if (!reduced && shell.rooms.gaming.visible) {
      for (const f of F.fans) f.rotation.z = (f.rotation.z - dt * 7.5) % (Math.PI * 2);
      for (const b of F.blobs) { const { y, r, i } = b.userData as { y: number; r: number; i: number }, w = Math.sin(t * (0.16 + i * 0.045) + i * 1.9); b.position.set(Math.sin(t * 0.21 + i * 2) * 0.008, y + w * 0.045 * (i % 2 ? 1 : 0.5), Math.cos(t * 0.18 + i) * 0.006); b.scale.set(1 - w * 0.10, 1 + Math.abs(w) * 0.25, 1 - w * 0.10); void r; }
    }
    F.neon.color.set('#ff4fd8').multiplyScalar(2.2 * (0.96 + Math.sin(t * 3) * 0.04));
    F.codeTex.offset.y = reduced ? 0 : (t * 0.035) % 1;
    if (now - lastClock > 10000) { lastClock = now; F.clock.draw(); }

    // ---------- HUD ----------
    const next = acts[actIdx + 1];
    const btn = player.playing ? '❚❚ Pause' : part.kind === 'door' || atEnd() ? '' : toured ? '▶ Continue' : '▶ Play';
    if (btn !== pauseLabel) { pauseLabel = btn; pauseBtn.hidden = !btn; if (btn) { pauseBtn.textContent = btn; pauseBtn.setAttribute('aria-label', `${btn.slice(btn.indexOf(' ') + 1)} the tour`); } }
    cardUi.show(stopIdx >= 0 ? A : null, step, step < A.steps.length - 1 ? `Next: ${A.steps[step + 1].label}` : next ? (next.room === A.room ? `Next: ${next.stop}` : `Next room: ${roomName(next.room)}`) : 'Back to home', !next && step === A.steps.length - 1);
    if (holding) visitedActs.add(actIdx);
    if (stopIdx !== arrived) { arrived = stopIdx; arrivedAt = now; }
    showTitle(part.kind === 'walk' && !seg.sameRoom && part.k > 0.04 && part.k < 0.8 ? actIdx : -1);
    const wantPixel = eightBit ? 0.3 : 0;
    if (devicePixelRatio !== screenDpr) resize();   // another monitor, or the scaling was reported late: the window size alone does not tell
    if (wantPixel !== pixelOn) {
      pixelOn = wantPixel;
      resize();
      renderer.domElement.classList.toggle('pixel', !!wantPixel);
    }
    if (catObj) {
      const ck = catUntil > now ? 1 - (catUntil - now) / 1800 : 0;
      catObj.position.y = catY + (ck ? Math.sin(ck * Math.PI) * 0.45 : 0);
      catObj.rotation.z = ck ? ck * Math.PI * 2 : 0;
    }
    // One short line from the host as you arrive; the panel carries the explanation.
    const greet = stopIdx >= 0 && step === 0 && now - arrivedAt < 4600 && !(A.project && A.project.index > 0);
    const line = now < sayUntil ? sayLine : greet ? A.bubble : '';
    if (line && bubble.textContent !== line) bubble.textContent = line;
    if (toastUntil && now > toastUntil) { toast.classList.remove('on'); toastUntil = 0; }
    if (!film.covers) {   // what cannot be seen cannot be reached with the keyboard either
      const gone = x > 0.12, noMap = !gone || stopIdx >= 0;
      if (intro.inert !== gone) intro.inert = gone;
      if (mapBox.inert !== noMap) mapBox.inert = noMap;
    }
    intro.classList.toggle('gone', x > 0.12);
    document.body.classList.toggle('at-door', x < 0.12);
    document.body.classList.toggle('at-stop', stopIdx >= 0);
    audio.setTyping(part.kind === 'walk' && early && riseU < 0.1); audio.tick(now);
    if (camRoom) visited.add(camRoom);
    map.update(camPos, camRoom, visited);
    if (hoverDirty || (now > hoverNext && Math.abs(ndc.x) < 2)) {   // the room moves under a resting pointer too
      hoverDirty = false; hoverNext = now + 350;
      const h = mouseBusy(now) ? null : pick();
      if (h !== hovered) {
        if (hovered) glow(hovered.obj, false);
        hovered = h; if (h) glow(h.obj, true);
        document.body.style.cursor = h ? 'pointer' : '';
        tip.textContent = h?.label ?? ''; tip.classList.toggle('on', !!h);
      }
    }
    lines.forEach((l, i) => {
      if (!l) return;
      const on = part.kind === 'walk' && part.act === i;
      l.m.visible = on; if (!on) return;
      lineMat.opacity = 0.9 * ss(part.k, 0, 0.08) * (1 - ss(part.k, 0.7, 0.92));
    });

    // ---------- camera: read off the rail, nothing to catch up with ----------
    camera.position.copy(camPos);
    sway.x += ((!reduced && Math.abs(ndc.x) < 2 ? ndc.x : 0) - sway.x) * sm(0.03); sway.y += ((!reduced && Math.abs(ndc.y) < 2 ? ndc.y : 0) - sway.y) * sm(0.03);
    camera.rotation.set(S.pitch + sway.y * 0.012, S.yaw + Math.PI - sway.x * 0.022, 0, 'YXZ');
    const doorway = stacked(innerWidth, innerHeight) ? 0 : 0.2 * (1 - ss(x, 0, 0.8));   // the front door stands beside the title, not behind it
    camera.setViewOffset(innerWidth, innerHeight, -(shift.x * S.stage + doorway) * innerWidth, shift.y * S.stage * innerHeight, innerWidth, innerHeight);
    camera.updateMatrixWorld();
    const resting = holding && !moving && !pixelOn;
    sharp.update(resting ? F.sharp[A.key] ?? null : null, camera);
    linkWall.update(resting && A.key === 'player2', camera, hostBody);
    const outside = part.kind === 'door' && part.k < 0.3 && now < sayUntil;   // answered from behind the door: the words belong beside the bell
    const sp = (outside ? F.doorbell.getWorldPosition(tmp).setY(tmp.y + 0.16) : tmp.copy(head).setY(2.0)).project(camera);
    // Just right of the head; on the left when he stands left of what he presents; higher up when the screen edge
    // pushes it back over the wall. It must never hide the thing being shown.
    headSeen = !stacked(innerWidth, innerHeight) || (sp.z < 1 && Math.abs(sp.x) < 0.95);   // on a phone he is often outside the picture
    const hx = (sp.x * 0.5 + 0.5) * innerWidth, wantX = A.bubbleLeft && !stacked(innerWidth, innerHeight) ? hx - bubble.offsetWidth - 14 : hx + 14;
    const bx = MathUtils.clamp(wantX, 12, innerWidth - 262), by = wantX > bx + 40 && !stacked(innerWidth, innerHeight) ? 104 : MathUtils.clamp((-sp.y * 0.5 + 0.5) * innerHeight - 6, 130, innerHeight - 60);
    // never half-hidden behind the panel
    const covered = stopIdx >= 0 && !stacked(innerWidth, innerHeight) && now >= sayUntil && bx < card.offsetLeft + card.offsetWidth + 6 && by + 60 > card.offsetTop;
    bubble.classList.toggle('on', !!line && !covered && (now < sayUntil || headSeen));
    const bt = `translate(${Math.round(bx)}px, ${Math.round(sp.z > 1 ? innerHeight * 0.3 : by)}px) translate(0, -100%)`;
    if (bt !== lastBubble) { lastBubble = bt; bubble.style.transform = bt; }
    // Redrawing the sun's shadows is the most expensive thing here, and the sun never moves. Do it only
    // when a room appears, a door swings, or the host moves in a sunlit room; never in the inner rooms.
    const sunlit = camRoom === 'gaming' || camRoom === 'living' || entry;
    // (Never switch shadows off to save time: that makes the graphics card rebuild every program, a long freeze.)
    if (!opening && (shadowDue || (Q.shadowEvery && (doorsMoving || sunlit) && frameNo % Q.shadowEvery === 0))) renderer.shadowMap.needsUpdate = true;
    frameNo++;
    // Auto quality: if the last ~3 s averaged under 24 fps, step down one level (never back up mid-visit).
    // Skip gaps over 250 ms (tab in background, window covered, debugger): those aren't the GPU being slow.
    if (lastNow && now > judgeFrom && now - lastNow < 250) { fpsSum += now - lastNow; fpsN++; }
    const glide = Math.hypot(S.x - was.x, S.y - was.y, S.z - was.z) + Math.abs(S.yaw - was.yaw) + Math.abs(S.pitch - was.pitch); was.x = S.x; was.y = S.y; was.z = S.z; was.yaw = S.yaw; was.pitch = S.pitch;
    picture.scale = pixelOn ? 1 : pace.next(lastNow ? now - lastNow : 16, glide > 0.0008);
    lastNow = now;
    if (fpsSum >= 3000) {
      const fps = 1000 / (fpsSum / fpsN); fpsSum = 0; fpsN = 0;
      if (fps < 24 && qLevel < QUALITY.length - 1 && !document.hidden && !pixelOn) setQuality(qLevel + 1);
    }
    picture.render();
    if (opening) { if (!--opening) { lastNow = 0; fpsSum = 0; fpsN = 0; judgeFrom = Infinity; frameNo = 2; performance.mark('open'); film.doorReady(); } }
    else if (frameNo === 3) askPrograms();
    else if ((waiting.size || unseen.length || latePictures.length) && (x === 0 || frameNo % 2)) {
      const until = performance.now() + (x === 0 ? (hold ? 24 : 10) : 3);   // at the front door there is time to spare
      do prepareNext(); while (performance.now() < until && (waiting.size || latePictures.length));
    }
    requestAnimationFrame(frame);
  };
  // First only what the front door needs; everything else follows while you read the title.
  {
    const inside = Object.values(shell.rooms);
    inside.forEach((g) => g.removeFromParent());
    const ready = [programs(scene), picture.warm(camera)], outside = texturesIn(scene);   // everything that is not in a room
    shell.group.add(...inside);
    film.progress(0.4);
    for (const id of new Set<RoomId>(['hall', 'gaming', ...acts.map((a) => a.room), ...ROOMS.map((r) => r.id)])) {
      waiting.set(id, [...texturesIn(shell.rooms[id])]); shell.rooms[id].visible = false;
    }
    shell.city.facade.name = 'gaming'; outside.add(shell.city.facade);
    let slice = performance.now();
    for (const tx of outside) {
      const room = waiting.get(tx.name as RoomId);   // the inside of a room's walls
      if (room) room.unshift(tx); else upload(tx);
      if (film.moving) await gpuDone(); else if (performance.now() - slice > 40) { await breathe(); slice = performance.now(); }
    }
    // Walls and sky that are not painted yet can't be seen from here either: leave them out until you walk in.
    shell.group.traverse((o) => {
      const m = (o as Mesh).material, all = Array.isArray(m) ? m : m ? [m] : [];
      if (o.visible && all.length && all.every((q) => waiting.has((q as MeshBasicMaterial).map?.name as RoomId))) { o.visible = false; later.push(o); }
    });
    film.progress(0.48);
    await Promise.race([Promise.all(ready), new Promise((done) => setTimeout(done, 6000))]);
    film.progress(0.55);
  }
  film.onLeave(() => { prevT = performance.now(); lastNow = 0; judgeFrom = prevT + 4000; });
  requestAnimationFrame(frame);
  (window as unknown as { __apt: unknown }).__apt = { rail, player, acts, DOORS, lights: { spot, accentL, key, hemi }, picture, pace, camera, guide, renderer, scene, audio, shell, secrets,
    /** For tests: what a click at this point of the window would hit. */
    at: (px: number, py: number) => { const was = ndc.clone(); ndc.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2); const h = pick(); ndc.copy(was); return h?.key ?? null; },
    keys: targets.map((q) => q.key), labels: targets.map((q) => q.label), terminal };
}

boot().catch((e) => {
  console.error(e); film.abort();
  // No WebGL (or something broke): never leave a blank page. Point to the essentials.
  const box = document.createElement('div'); box.className = 'a-fail';
  const p = document.createElement('p'); p.textContent = "The 3D apartment couldn't start in this browser.";
  const a = document.createElement('a'); a.href = '/resume'; a.className = 'a-btn primary'; a.textContent = '⚡ Open the one-page essentials';
  box.append(p, a); document.body.append(box);
});
