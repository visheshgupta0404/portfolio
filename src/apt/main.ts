import { NEON, NEON_POWER } from '../data/gold';
import {
  ACESFilmicToneMapping, CatmullRomCurve3, Color, DirectionalLight, Fog, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  PCFShadowMap, PerspectiveCamera, PointLight, Raycaster, Scene, SpotLight, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
  WebGLRenderer, type Material, type Object3D,
} from 'three';
import { Walker } from './walker';
import { ON_FEET, REST, STOOD, rising } from './rise';
import { Extras, fullDensity, Pace, Picture } from './picture';
import { contentOnce, safeUrl } from '../data/source';
import { fontReady } from '../data/font';
import { intro as film, replayFilm } from '../intro';
import { Guide, STAND, mixPose, pointPose, sitPose, talkPose, walkPose, wavePose, type Pose } from '../workshop/guide';
import { audio, pressSound, whenHeard, wish } from './hear';
import { songFor } from './sound';
import { createBlinkingScreen, menuRow } from '../game/screens';
import { arrived as latePictures, counted, paintLater, setDetail } from '../game/paint';
import { openTerminal } from '../ui/terminal';
import { openGame } from '../ui/game';
import { setupTracking, track } from '../ui/track';
import type { Avatar } from './me';
import type { Play } from './motion';
import { createShows, middleOf, SHOW_FOR } from './showing';
import { createVoice } from './voice';
import { VOICE } from '../data/voice';
import { fetchModel } from './model';
import { setupEditorEntry } from '../editor/entry';
import { shown as shared } from '../data/home';
import { OVER_ROOM, ourKey, typing } from '../ui/focus';
import { buildAptActs, githubSteps, keyOf, projectStop, resumePicture, type AptAct } from './acts';
import { createGithubBoard } from './board';
import { isFixOnce, shownWork } from './stack';
import { SKY, hourOf, skyAt } from './sky';
import { createSpots, hintsFor } from './spots';
import { CHEAT, SECRETS, createSecrets } from './secrets';
import { drawPass, openPass } from './pass';
import { createBreaker } from './breaker';
import { createRoute, type Leg } from './route';
import { BRISK, COMES_FROM, FOLLOW, HELLO, TURNS, Welcome } from './welcome';
import { buildShell } from './shell';
import { furnish } from './furnish';
import { drawByProgram, drawNearFirst } from './programs';
import { createRooms, type Job } from './rooms';
import { detail, phone, pictures } from './pictures';
import { fetchLight, lightFrom, takeLight } from './light';
import { buildOrder, nameAndLine } from './rooms-order';
import { DOORS, ROOMS, WINDOWS, doorPoints, roomAt, room as roomDef, type RoomId } from './layout';
import { buildRail, roomName, type Sample, type TourPart } from './rail';
import { scrollWay } from './scroll';
import { createPlayer } from './player';
import { createCard, h as make, openCaseStudy } from './card';
import { createSharp, openPicture } from './sharp';
import { createLinkWall, type Blob } from './linkwall';
import { fitDistance, fovOf, frameStops, sideView, stacked } from './fit';
import { loadIcons } from './logos';
import { wordCount, type Block } from '../data/casestudy';
import type { GithubStats } from '../data/types';
import { iconOf, iconOfUrl } from '../data/icons';
import { thousands, today } from '../data/words';
import { createMinimap } from './minimap';
import { openPanel } from './panel';
import { comeBack, onLost } from './recover';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Light that comes from everywhere, by room: enough to see what is there, dark enough for the screens and lamps to shine. */
const AMBIENT: Record<RoomId, number> = { gaming: 0.95, study: 0.75, lab: 0.85, hall: 0.7, living: 0.7, server: 0.9, trophy: 0.95 };
/** The same with the main lights on, as a factor: a dark wall needs more of it before anyone notices. */
const BRIGHT: Record<RoomId, number> = { gaming: 0.65, study: 1.9, lab: 2.3, hall: 1.2, living: 2.1, server: 1.6, trophy: 2.1 };
/** What he does and says when you click him, one after the other, and how happy it makes him. */
const REACT: [Play | undefined, string, number][] = [
  [undefined, 'Thanks for stopping by!', 0.5], ['thumbs', 'Good to have you here.', 0.7], ['heart', 'Thanks for taking the time to look around.', 0.5],
  ['peace', 'Click anything. Nothing here breaks. Probably.', 0.8], ['shrug', 'It works on my machine.', 0.2], ['laugh', 'Haha, hey! That tickles.', 1],
];
const SAY: Record<string, string> = {
  cat: 'The cat has reviewed every bug I ever wrote.', fridge: 'Fuel for 3 AM debugging 🥤',
  can: "Energy drink #2 today. Don't tell anyone.", pc: 'CPU: Python · GPU: AI/ML · RAM: databases · PSU: coffee.',
  rack: 'These servers run on curiosity and free tiers.',
  bugjar: 'Every bug I squashed lives here now. They glow when I think about them.', mat: 'Please take your bugs off at the door.',
  height: 'Each mark is a level-up. Still growing.', drawer: 'Certificates are being sorted into this drawer.',
};

// The host's shape and his code are on their way as soon as this code is here, while the rooms are being built.
fetchModel(); const hostCode = import('./me'); hostCode.catch(() => {});
fetchLight();

/** Lets the browser draw, and answer a click, between two pieces of work. */
const breathe = (ms = 0) => new Promise<void>((done) => setTimeout(done, ms));
/** Does a long job in slices of about `ms`: the way out of the film has to answer at once. */
const slices = async (job: Job, ms = 24) => {
  let t = performance.now();
  for (let r = job.next(); !r.done; r = job.next()) if (r.value === true || performance.now() - t > ms) { await breathe(r.value === true ? 16 : 0); t = performance.now(); }
};
/** How long each part of the start took: `performance.getEntriesByType('mark')` in the console. */
const mark = (name: string) => { performance.mark(name); };

async function boot() {
  setupTracking();
  const ownersDoor = setupEditorEntry((words) => say(words));   // hidden: ring the doorbell 5 times, 5 taps on VG, Ctrl+Shift+E, or the private path (no /admin)
  const content = await contentOnce();
  mark('content'); film.progress(0.1);
  void loadIcons([...content.skills.map(iconOf), ...[`mailto:${content.profile.email}`, content.profile.linkedin, content.profile.github, content.profile.leetcode ?? ''].map(iconOfUrl)]);
  const acts = buildAptActs(content);
  const canvas = document.getElementById('g-gl') as HTMLCanvasElement;
  await fontReady();   // signs and screens are painted once: with the right letters
  // First what only the processor has to do. The graphics card is busy with the opening film at that moment.
  const scene = new Scene();
  scene.background = new Color('#040408');
  scene.fog = new Fog('#040408', 30, 90);
  const camera = new PerspectiveCamera(50, 1, 0.08, 200);
  paintLater(); setDetail(detail);
  const shell = counted(() => buildShell(scene, nameAndLine(content.profile)));
  film.progress(0.18); await breathe();
  const F = counted(() => furnish(shell, content, acts)), rooms = createRooms(shell, F, scene, camera, buildOrder(acts), pictures);
  await breathe();
  await slices(rooms.build('hall')); film.progress(0.26);
  await slices(rooms.build('gaming')); film.progress(0.36);
  const rail = buildRail(frameStops(acts, innerWidth, innerHeight), sideView(innerWidth, innerHeight));
  mark('first rooms built');
  // The drawing surface has its full size from the start: changing it later waits until the graphics card has done all it was asked for.
  const density = () => fullDensity(innerWidth, innerHeight, devicePixelRatio, phone);
  canvas.width = Math.floor(innerWidth * density()); canvas.height = Math.floor(innerHeight * density());
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let lost = false, place = () => ({ key: '', step: 0 });
  onLost(canvas, () => place(), () => { lost = true; const d = document.getElementById('a-dip')!; d.classList.add('on', 'lost'); }, () => sorry('Your browser stopped drawing the 3D apartment, twice.', true));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;   // the check waits for the graphics card, once per program
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;   // refreshed every other frame below (the sun never moves)
  if (phone) drawByProgram(renderer); else drawNearFirst(renderer, camera);
  const light = await takeLight().catch(() => null); if (light) scene.environment = lightFrom(light, renderer);
  scene.environmentIntensity = 0.18;
  mark('graphics card'); await breathe();
  // ---------- lights: a fixed small set that moves with the tour ----------
  const hemi = new HemisphereLight('#9aa8d0', '#1a1420', 0.5); scene.add(hemi);
  const sun = new DirectionalLight('#ffb070', 2.4);
  sun.position.set(-26, 12, 4); sun.target.position.set(-4, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 1536); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 2, far: 60 });
  const key = new PointLight('#ffd7a8', 9, 10, 1.4); key.position.set(-7, 2.9, 4); scene.add(key);
  const accentL = new PointLight('#8b5cf6', 6, 9, 1.6); accentL.position.set(-7, 2.6, -4); scene.add(accentL);
  const spot = new SpotLight('#ffffff', 0, 9, 0.45, 0.7, 1.3); spot.position.set(-7, 3.1, -3); scene.add(spot, spot.target);

  // ---------- screens ----------
  type SId = typeof F.shown[number];
  const scr = Object.fromEntries(F.shown.map((id) => {
    const s = createBlinkingScreen(), a = acts.find((q) => q.screenId === id); if (a) latePictures.push(s.first(a, 1));   // the other half of the blink can wait until the door is open
    F.screens[id].map = s.texture; F.screens[id].needsUpdate = true; return [id, s];
  })) as Record<SId, ReturnType<typeof createBlinkingScreen>>;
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
  standIn.forEach((o) => { o.visible = false; o.traverse((m) => { m.userData.hit = true; }); }); guide.arms.forEach((a) => a.traverse((m) => { m.userData.hit = false; }));
  let avatar: Avatar | null = null, hostReady = false, talkUntil = 0, talkKey = '', hostAt: RoomId | null = null, riseU = 0;
  const showsAt = createShows(F, acts); let things: ReturnType<typeof showsAt> = [], pointsAt: (typeof things)[number] | null = null, showBase = 0;   // what he shows at this step, and from when on
  const mid = new Vector3();   // the middle of all of it
  const walker = new Walker();
  const eyeAt = new Vector3(), aimAt = new Vector3(), UP = new Vector3(0, 1, 0);
  const rung = new Set<string>(), greeting = new Welcome(); let comeInAt = Infinity;   // from when on the ringing of the bell leads you in

  const picture = new Picture(renderer, scene, camera), pace = new Pace(phone);

  // ---------- the tour timeline ----------
  const way = scrollWay(rail);
  document.getElementById('g-scroll')!.style.height = `calc(${way.length.toFixed(2)} * max(60vh, 420px) + 100vh)`;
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
  const dip = $('a-dip'); let behind: RoomId | null = null;   // the room being finished while the screen is dark
  const dwell = (i: number, s: number) => {
    const words = wordCount((acts[i].steps[s]?.blocks ?? []).filter((b): b is Block => ['p', 'ul', 'stats', 'flow'].includes(b.t)));
    // Short enough to keep moving; anyone who wants to read on taps to stop.
    return acts[i].key === 'prologue' ? Math.min(4, Math.max(2.8, words / 9 + 1)) : Math.min(6.8, Math.max(3, words / 6 + 1));
  };
  const pauseBtn = $('a-pause'); pauseBtn.addEventListener('click', () => player.toggle());
  let pauseLabel = '', toured = false;   // has the tour played by itself yet?
  // Any tap or click is a visitor taking over: stop, so nothing moves under their finger. Play/pause and sound are not.
  addEventListener('click', (e) => { if (player.playing && !(e.target as Element).closest('#a-pause,#a-start,#g-sound')) player.pause(); }, true);
  const player = createPlayer(rail, way, {
    dwell, reduced,
    onPlay: (on) => { document.body.classList.toggle('playing', on); if (on) toured = true; },
    sameRoom: (i, j) => acts[i].room === acts[j].room,
    busy: (i, s) => voice.speaking && s === acts[i].steps.length - 1 && acts[i + 1]?.room !== acts[i].room,
    direct: (to) => startMove(to),
    ready: (i) => rooms.ready(acts[i].room),
    // A cut to a room that is not finished yet stays dark until it is.
    cut: (run, i = 0) => {
      const id = acts[i].room; dip.classList.add('on'); dip.dataset.room = roomName(id); behind = id; rooms.first(id);
      const go = () => { if (!rooms.ready(id)) { setTimeout(go, 30); return; } behind = null; mv.on = false; run(); setTimeout(() => { dip.classList.remove('on'); }, 90); };
      setTimeout(go, reduced ? 0 : 260);
    },
  });
  const jumpTo = (i: number) => (i < 0 ? player.top() : player.go(i, 0)), actOf = (key: string) => acts.findIndex((a) => a.key === key);
  /** The stop with the red button: a simulated outage that FixOnce fixes together with the visitor. */
  const breakAt = acts.findIndex((a) => a.key.startsWith('project:') && isFixOnce(a)), breakIt = () => { player.pause(); spots.hide(); if (curAct === breakAt) breaker.start(); else jumpTo(breakAt); };
  /** The very last step: there is no next one, so the panel offers the way back to the home screen. */
  const atEnd = () => curAct === acts.length - 1 && rail.stepAt(player.x) === acts[curAct].steps.length - 1;
  const goHome = () => { player.top(); setTimeout(() => startBtn.focus({ preventScroll: true }), reduced ? 50 : 400); };
  const cardUi = createCard(card, (s) => { player.pause(); if (curAct >= 0) player.go(curAct, s); }, (a) => { player.pause(); track('project', a.project?.slug ?? ''); openCaseStudy(a); }, () => { player.pause(); if (atEnd()) goHome(); else player.next(); }, { to: (key) => { player.pause(); jumpTo(actOf(key)); }, list: acts.flatMap((a, i) => (a.project ? [{ i, key: a.key, title: a.title, n: a.project.index + 1 }] : [])), go: (i) => { player.pause(); jumpTo(i); },
    extra: (a) => { if (acts.indexOf(a) !== breakAt) return null; const b = el('button', 'c-btn c-break', 'Break the server') as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => breakIt()); return b; } });
  onGithub = () => cardUi.refresh();
  const mapBox = $('a-map'), map = createMinimap(mapBox, (r: RoomId) => {
    const i = acts.findIndex((a) => a.room === r);
    if (i >= 0) jumpTo(i);
  });
  const minutes = Math.max(1, Math.round((rail.segs.reduce((n, s, i) => n + s.walk * 1.1 + acts[i].steps.reduce((m, _, k) => m + dwell(i, k) + 1.6, 0), 0)) / 60));
  $('a-mins').textContent = `${minutes} min`;
  const startBtn = $('a-start'); $('a-bell').addEventListener('click', () => ringBell());
  startBtn.addEventListener('click', () => player.play(1));
  const firstProject = acts.findIndex((a) => a.project && a.project.index >= 0);
  const projBtn = $('a-projects'); projBtn.hidden = firstProject < 0; projBtn.addEventListener('click', () => jumpTo(firstProject));

  // ---------- text version (screen readers, search engines, no WebGL) ----------
  const textV = $('a-text');
  /** Put in while the page is waiting for pictures anyway: laying out this much text takes a phone a third of a second. The header's ⚡ needs the whole emoji font. */
  const textVersion = () => { document.body.classList.add('lit'); textV.replaceChildren(el('h2', '', `${content.profile.name}: the story, as text`), ...acts.flatMap((a) => {
    const sec = document.createElement('section');
    sec.append(el('h3', '', `${roomName(a.room)}: ${a.title}`));
    if (a.project) sec.append(el('p', '', a.project.subtitle));
    if (a.spoken) sec.append(el('p', '', a.spoken));
    for (const s of a.project?.sections ?? a.steps) {
      const text = 'title' in s ? s.title : s.label;
      sec.append(el('h4', '', text), ...s.blocks.flatMap((b) => (b.t === 'p' ? [b.text] : b.t === 'ul' ? b.items : b.t === 'flow' ? b.items.map((x) => `${x.name}: ${x.text}`) : b.t === 'stats' ? b.items.map((x) => `${x.value} ${x.label}`) : b.t === 'pairs' ? b.items.map((x) => `${x.name}: ${x.text}`) : b.t === 'groups' ? b.items.map((x) => `${x.name}: ${x.tags.join(', ')}`) : b.t === 'links' ? b.items.map((x) => `${x.label}: ${x.url.replace(/^mailto:|\?.*$/g, '')}`) : [])).map((t) => el('p', '', t)));
    }
    return [sec];
  }), (() => { const p = el('p', '', 'Short on time? '); const l = document.createElement('a'); l.href = '/resume'; l.textContent = 'Read the one-page essentials.'; p.append(l); return p; })()); };

  // ---------- modes + pause menu ----------
  const questLog = () => { player.pause(); openPanel('All stops', `${visitedActs.size} of ${acts.length} stops seen. Pick a stop to go there.`, acts.map((a, i) => ({
    label: `${visitedActs.has(i) ? '✓' : '○'}  ${roomName(a.room)} · ${a.stop}`, run: () => { player.pause(); jumpTo(i); },
  }))); };
  /** The start screen on the monitor, for real. Its lines, from the top. */
  const MODES = [
    { label: '▶  Story mode: the whole tour', tip: 'Story mode: the whole tour', run: () => player.play(1) },
    { label: '⏩  Speedrun: the same tour, twice as fast', tip: 'Speedrun: twice as fast', run: () => player.fast() },
    { label: '⏱️  Recruiter mode: me in 45 seconds', tip: 'Recruiter mode: 45 seconds', run: () => recruiter() },
  ];
  const chooseMode = () => { player.pause(); openPanel('Press start', 'How would you like to see my home?', [...MODES, { label: '💻  Just give me a terminal', run: () => terminal() }]); };
  /** The step of a project that shows what came out of it. */
  const proofOf = (a: AptAct) => { const i = a.steps.findIndex((s) => s.blocks.some((b) => b.t === 'stats')); return i < 0 ? a.steps.length - 1 : i; };
  const route = createRoute('Recruiter mode', (done) => { near.on = false; if (done) say('That was me in 45 seconds. Shall we talk?'); });
  const recruiter = () => {
    player.pause(); const end = acts.length - 1, best = firstProject; track('apt-mode', 'recruiter', true);
    const legs: Leg[] = [
      { label: 'Who I am', s: 9, go: () => { if (curAct < 0) player.cutTo(0); else jumpTo(0); } },
      ...(best < 0 ? [] : [{ label: 'Best project', s: 10, go: () => jumpTo(best) }, { label: 'Proof', s: 9, go: () => player.go(best, proofOf(acts[best])) }]),
      { label: 'Resume', s: 9, go: () => { jumpTo(end); near.next = 'resume'; } },
      { label: 'Contact', s: 8, go: () => { near.on = false; } },
    ];
    route.start(legs);
  };
  const menu = () => { player.pause(); openPanel('Menu', matchMedia('(pointer: coarse)').matches ? 'Swipe up to walk on. Tap things in the room to try them.' : 'Space plays or pauses, → is next, ← is back. T opens the terminal, L switches the lights.', [
    { label: toured && player.x > 0 && !atEnd() ? '▶  Continue the tour' : '▶  Play the tour', run: () => player.toggle() },
    { label: '📜  All stops', run: questLog },
    ...MODES.slice(1),
    { label: '💻  Terminal', run: () => terminal() },
    ...(curAct < 0 ? [] : [{ label: litRooms.has(roomNow()) ? '🌙  Lights off in this room' : '💡  Lights on in this room', run: () => flip(roomNow()) }]),
    { label: `🤫  Secrets: ${secrets.size} of ${SECRETS.length} found`, run: () => openSecrets() },
    { label: wish.on ? '🔇  Sound off' : '🔊  Sound on', run: () => soundBtn.click() },
    { label: '⚡  Essentials (one page, no 3D)', run: () => { location.href = '/resume'; } },
    { label: '↺  Restart from the front door', run: () => { player.pause(); player.top(); } },
    ...(reduced ? [] : [{ label: '🎬  Opening film', run: replayFilm }]),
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
  /** The room you are in; at the front door the first one. */
  const roomNow = (): RoomId => roomAt(camPos.x, camPos.z) ?? 'gaming';
  const flip = (id: RoomId) => { audio.flick(); say(switchLights(id), F.clickables.find((c) => c.key === `switch:${id}`)?.obj); track('apt-click', 'switch', true); };
  const terminal = () => { player.pause(); openTerminal(content, {
    game: () => openGame(content, () => {}), theme: () => switchLights(), morph: () => {},
    whisper: (word) => { if (word === CHEAT) return cheat(); },
    go: (_id, slug) => { const i = projectStop(acts, slug); if (i < 0) return false; jumpTo(i); },
  }); };

  // ---------- hover + click ----------
  const ray = new Raycaster(), ndc = new Vector2(9, 9), tip = $('g-tip');
  const him = { key: 'guide', obj: guide.root as Object3D, label: 'Say hi' }, targets = () => [...F.clickables, him];   // grows with every room that is ready
  let hovered: typeof him | null = null, hoverDirty = false, hoverNext = 0, sayUntil = 0, sayLine = '';
  // Captions for his recordings: beside the panel, or above it on an upright screen.
  let capEl: HTMLElement | null = null;
  const voice = createVoice(VOICE, audio, (text) => {
    if (!capEl) document.body.append(capEl = el('p', 'a-cap', '')); capEl.textContent = text; capEl.hidden = !text;
    const r = card.getBoundingClientRect(), up = stacked(innerWidth, innerHeight), free = innerWidth - r.right;
    capEl.style.left = up ? '50%' : `${r.right + free / 2}px`; capEl.style.bottom = up ? `${innerHeight - r.top + 8}px` : ''; capEl.style.maxWidth = up ? '' : `${Math.min(600, free - 24)}px`;
  });
  /** He says a line: waving, pointing at what it is about, or with a gesture of its own. */
  const say = (line: string, about: Object3D | null = null, act?: Play) => { sayUntil = performance.now() + 2800; sayLine = line; sayAt = about && middleOf(about); if (about) sayN++; if (act) gesture(act, 0); else playUntil = 0; };
  let lowNext = 0, lowUnder = false;   // the speech bubble on a phone held sideways
  let sayAt: Vector3 | null = null, sayN = 0, play: { name: Play; n: number } | null = null, playUntil = 0, joy = 0, joyUntil = 0, clicked = 0;
  const gesture = (name: Play, happy: number) => { const now = performance.now(); play = { name, n: (play?.n ?? 0) + 1 }; playUntil = now + 2500; if (happy) { joy = happy; joyUntil = now + 2900; } };
  const glow = (o: Object3D, on: boolean) => { if (o === him.obj) return;   // he raises his brows, and the light on his edges grows: his skin does not shine
    (o.userData.shine as ((on: boolean) => void) | undefined)?.(on); o.traverse((m) => {
    const mats = (m as unknown as { material?: Material | Material[] }).material;
    for (const mt of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const sm = mt as Material & { emissive?: Color; userData: { base?: Color } };
      if (!sm.emissive || mt === F.led) continue;
      if (!sm.userData.base) sm.userData.base = sm.emissive.clone();
      sm.emissive.copy(on ? sm.userData.base.clone().add(new Color(0.12, 0.12, 0.16)) : sm.userData.base);
    }
  }); };
  const shown = (o: Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); hoverDirty = true; mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`; }, { passive: true });
  const mouse = { x: -1, y: -1, t: 0 };
  /** Nothing in the room lights up behind a panel or button, or under a mouse left lying still while the tour plays. */
  const mouseBusy = (now: number) => ((player.playing || player.moving) && now - mouse.t > 1500) || !!document.elementFromPoint(mouse.x, mouse.y)?.closest(OVER_ROOM);
  let line = -1;   // the line of the start screen under the pointer
  const pick = () => {
    ray.setFromCamera(ndc, camera); line = -1;
    const all = targets(), hits = ray.intersectObjects(all.map((x) => x.obj), true);
    const wall = ray.intersectObjects(shell.solids, false).find((w) => ((w.object as Mesh).material as Material).opacity > 0.5)?.distance ?? Infinity;
    for (const h of hits) {
      if (h.distance > wall + 0.05) return null;   // behind a wall or a closed door
      if (!shown(h.object) && !(h.object as Mesh).userData.hit) continue;
      let o: Object3D | null = h.object;
      while (o) { const f = all.find((x) => x.obj === o); if (f) { if (f.key === 'desk' && h.uv && (h.object as Mesh).material === F.screens.gaming) line = menuRow(h.uv.x, h.uv.y); return shown(f.obj.parent) ? f : null; } o = o.parent; }
    }
    return null;
  };
  let headSeen = true, inSight = true, hand: 1 | -1 = -1, rimK = 1.2, closeUp = -1, closeUntil = 0, pressed = -1, pressedAt = 0;
  let rings: number[] = [];
  const ACT_OF: Record<string, string> = { skills: 'skills', coop: 'coop', live: 'live', player2: 'player2', labscreen: 'gameover' };
  const speaker = () => openPanel('Smart speaker', 'Ask me where to go.', acts.filter((a, i) => i === 0 || a.key === 'project:0' || a.act !== acts[i - 1].act).map((a) => ({
    label: { prologue: 'Who are you?', skills: 'What can you do?', experience: 'Where have you worked?', 'project:0': 'Show me the projects', gameover: 'Ever failed?', coop: 'Beyond code?', live: 'What are you building now?', player2: 'How do I reach you?' }[a.key] ?? a.title,
    run: () => jumpTo(acts.indexOf(a)),
  })));
  // ---------- secrets ----------
  const FRIDGE = ['Fuel for 3 AM debugging 🥤', 'Leftover pizza from the last hackathon 🍕', 'A sticky note: “cache invalidation is hard”', 'Cold brew. Lots of cold brew. ☕', 'Nothing left. Ship it anyway.'];
  let catClicks = 0, catUntil = 0, fridgeN = 0, eightBit = false;
  let session: Storage | null = null; try { session = sessionStorage; } catch { /* storage is blocked */ }
  const hidden = createSecrets(session), secrets = hidden.found, secretBtn = $('a-secrets');
  const countSecrets = () => { const n = `${secrets.size}/${SECRETS.length}`; secretBtn.replaceChildren(n, el('span', 'a-sec-t', ' secrets')); secretBtn.setAttribute('aria-label', `Secrets: ${secrets.size} of ${SECRETS.length} found`); secretBtn.classList.toggle('all', hidden.all); $('a-badge').textContent = n; };
  countSecrets();
  /** The room you are in, as a visitor pass. Read off the 3D picture right after drawing it: later the browser has thrown it away. */
  const makePass = () => { picture.render(); openPass(drawPass(renderer.domElement, { home: `${content.profile.name}'s 3D apartment`, site: new URL(shared(location.origin)).host, day: today() }), shared(location.origin)); track('apt-secret', 'pass', true); };
  const openSecrets = () => { player.pause(); openPanel(`Secrets: ${secrets.size} of ${SECRETS.length}`, hidden.all ? 'You found them all.' : 'Three things are hidden in this home. Find them all and you get a visitor pass.', hidden.all ? [{ label: '🎟️  Show my visitor pass', run: makePass }] : [],
    make('ul', 'a-riddles', ...SECRETS.map((s) => make('li', secrets.has(s.name) ? 'done' : '', make('strong', '', secrets.has(s.name) ? `✓ ${s.name}` : 'Not found yet'), make('span', '', s.riddle))))); };
  secretBtn.addEventListener('click', openSecrets);
  const secret = (name: string) => {
    if (!hidden.add(name)) return;
    toast.replaceChildren(el('span', 'g-toast-icon', hidden.all ? '🎟️' : '🤫'), el('span', 'g-toast-k', `SECRET ${secrets.size} OF ${SECRETS.length} FOUND`), el('strong', '', hidden.all ? `${name}. Your visitor pass is ready` : name));
    toast.classList.add('on'); toastUntil = performance.now() + (hidden.all ? 6000 : 2800); countSecrets();
    track('apt-secret', name, true); gesture('cheer', 1);
  };
  const cheat = () => { eightBit = !eightBit; say(eightBit ? '🎮 8-bit mode ON' : '8-bit mode off'); secret('Konami Kid'); return eightBit ? '8-bit mode ON. Close the terminal to see it. The same code switches it off.' : '8-bit mode off'; };
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let konami = 0;
  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    konami = e.key === KONAMI[konami] ? konami + 1 : e.key === KONAMI[0] ? 1 : 0;
    if (konami === KONAMI.length) cheat();
  }, true);
  let catObj: Object3D | undefined, catY = 0;
  // Live visitor counter (all-time unique visitors; no personal data), shown at the end of the last card.
  fetch('/api/visitors').then((r) => (r.ok ? r.json() : null)).then((v: { total?: number } | null) => {
    const end = acts[acts.length - 1];
    if (v && typeof v.total === 'number' && v.total > 0 && end) { end.steps[end.steps.length - 1].blocks.push({ t: 'note', text: `You're visitor #${thousands(v.total)}` }); cardUi.refresh(); }
  }).catch(() => {});
  const resumeUrl = () => safeUrl(content.profile.resume) || '/resume';
  const openUrl = (url: string) => {
    const u = safeUrl(url); if (!u) return;
    const a = document.createElement('a'); a.href = u; a.rel = 'noopener noreferrer';
    if (/^\/files\/.+\.pdf$/.test(u)) a.download = u.slice(7); else if (!u.startsWith('mailto:')) a.target = '_blank';
    a.click();
  };
  /** The bell at the front door: the one on the wall, or the words beside it. */
  const ringBell = () => {
    const t = performance.now(); rings = [...rings.filter((r) => t - r < 9000), t]; if (!wish.silenced) audio.ring();
    if (rings.length >= 5) { rings = []; comeInAt = Infinity; say('Welcome home.'); void ownersDoor(); return; }   // the owner's secret ring
    if (!greeting.open) say('Coming! 🏃');
    if (scrollY >= 40) return;
    if (greeting.ring()) { walker.place(COMES_FROM.x, COMES_FROM.z, -Math.PI / 2); riseU = REST; }
    comeInAt = t + (rings.length > 1 ? 3000 : 0);   // rung again: there may be more to come
  };
  addEventListener('click', (e) => {
    if ((e.target as Element).closest(OVER_ROOM)) return;
    const touch = (e as PointerEvent).pointerType === 'touch';
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const h = pick();
    if (touch) ndc.set(9, 9);   // a finger does not hover
    if (!h) return;
    spots.hide(); track('apt-click', h.key.split(':')[0], true);
    if (h.key === 'cat' && ++catClicks >= 5) { catClicks = 0; catUntil = performance.now() + 1800; say('🐈 *does a backflip*', h.obj); secret('Cat Whisperer'); return; }
    if (h.key === 'fridge') { say(FRIDGE[fridgeN++ % FRIDGE.length], h.obj); if (fridgeN === FRIDGE.length) secret('Fridge Raider'); return; }
    if (h.key === 'guide') { const [act, words, happy] = REACT[clicked++ % REACT.length]; say(words, null, act); joy = happy; joyUntil = performance.now() + 2900; return; }
    if (SAY[h.key]) return say(SAY[h.key], h.obj);
    player.pause();
    if (h.key.startsWith('project:') || h.key === 'experience') { const i = acts.findIndex((a) => a.key === h.key); if (i >= 0) { if (i === curAct) openCaseStudy(acts[i]); else jumpTo(i); } return; }
    if (h.key === 'breaker') return breakIt();
    if (h.key === 'chair') return jumpTo(0);
    if (h.key === 'desk') return line >= 0 && !touch ? MODES[line].run() : chooseMode();   // a finger covers all three lines
    if (h.key === 'code') return terminal();
    if (h.key.startsWith('switch:')) return flip(h.key.slice(7) as RoomId);
    if (h.key === 'live' && acts[curAct]?.key === 'live') return openUrl(content.profile.github);
    if (h.key === 'arcade') return openGame(content, () => {});
    if (h.key === 'resume') { const pic = resumePicture(content.profile.resume); return pic ? openPicture(pic, 'My resume', resumeUrl()) : openUrl(resumeUrl()); }
    if (h.key.startsWith('link:')) return openUrl(h.key.slice(5));
    if (h.key.startsWith('skill:')) {
      pressed = Number(h.key.slice(6)); pressedAt = performance.now(); const { name, used } = F.stack.keys[pressed], work = shownWork(content);
      setTimeout(() => openPanel(name, used.length ? `I used it in ${used.length === 1 ? 'this project' : `these ${used.length} projects`}. Pick one to go there.` : 'None of the projects in this home uses it yet.', used.map((j) => ({ label: `${work[j].title}: ${work[j].subtitle}`, run: () => jumpTo(actOf(keyOf(content, work[j]))) }))), reduced ? 0 : 240);   // the key goes down first
      return;
    }
    if (h.key === 'speaker') return speaker();
    if (h.key === 'drawer' && content.certificates?.length) {
      return openPanel('Certificate drawer', 'Things I studied for and finished.', content.certificates.map((c) => ({
        label: `${c.title}${c.issuer ? ` · ${c.issuer}` : ''}${safeUrl(c.url) ? ' ↗' : ''}`,
        run: () => { const u = safeUrl(c.url); if (u) window.open(u, '_blank', 'noopener,noreferrer'); },
      })));
    }
    if (h.key === 'doorbell') return ringBell();
    if (h.key.startsWith('trophy:')) { closeUp = Number(h.key.slice(7)); closeUntil = performance.now() + 4200; say(h.label, h.obj); return; }
    if (h.key.startsWith('frame:') || h.key.startsWith('letter:')) return say(h.label, h.obj);
    const k = h.key.startsWith('act:') ? acts[Number(h.key.slice(4))]?.key : ACT_OF[h.key] ?? h.key;
    const i = acts.findIndex((a) => a.key === k);
    if (i >= 0) jumpTo(i);
  });
  addEventListener('keydown', (e) => {
    if (!ourKey(e) || document.querySelector('dialog[open], .ed-backdrop')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;   // with Caps Lock on too
    if (breaker.on && e.key === 'Escape') { e.preventDefault(); breaker.stop(); return; }
    if (breaker.on && e.key === ' ' && !(e.target as Element | null)?.closest?.('button,a')) { e.preventDefault(); return; }   // not the moment to walk on by accident
    if (key === 'Escape' || key === 'p') { e.preventDefault(); menu(); return; }
    if (key === 'q') { questLog(); return; }
    if (key === 't') { e.preventDefault(); terminal(); return; }
    if (key === 'l' && curAct >= 0) { flip(roomNow()); return; }
    if (konami >= 4) return;   // typing the Konami code: don't move the tour
    const onControl = (e.target as Element | null)?.closest?.('button,a,[role=button]');
    if (e.key === ' ' && !onControl) { e.preventDefault(); player.toggle(); }
    if (key === 'ArrowRight' || key === 'd') { e.preventDefault(); player.pause(); player.next(); }
    // From one end of the tour to the other. The browser's own Home and End are caught half way by the walk to the next stop.
    if (e.key === 'Home') { e.preventDefault(); jumpTo(-1); }
    if (e.key === 'End') { e.preventDefault(); jumpTo(acts.length - 1); }
    if (key === 'ArrowLeft' || key === 'a') { e.preventDefault(); player.pause(); player.prev(); }
  });

  let pixelOn = 0, screenDpr = 0;
  const builtFor = fitDistance(1.2, 1, innerWidth, innerHeight, 40);
  const resize = () => {
    screenDpr = devicePixelRatio;
    picture.setSize(innerWidth, innerHeight, pixelOn || density());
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
  // ---------- close-ups ----------
  // The camera steps up to one thing on a wall and back again. The tour itself stays where it is.
  const near = { on: false, k: 0, next: '', at: { ...S } };
  /** So that w × h metres around `at` fill the window. */
  const stepUp = (at: readonly [number, number, number], w: number, h: number, faces: 's' | 'w') => {
    const d = innerHeight / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * Math.min((innerWidth - 36) / w, (innerHeight - 120) / h));
    Object.assign(near, { on: true, at: faces === 's' ? { x: at[0], y: at[1], z: at[2] + d, yaw: Math.PI, pitch: 0, stage: 0 } : { x: at[0] - d, y: at[1], z: at[2], yaw: Math.PI / 2, pitch: 0, stage: 0 } });
  };
  const breaker = createBreaker({ F, card, sound: audio, phone, reduced, session, onFixed: () => gesture('cheer', 1) });
  const spots = createSpots(canvas), pointed = new Set<string>(); let spotsFor = '';
  let sky = skyAt(hourOf(new Date())), lampK = 0;
  // ---------- quality levels ----------
  const extras = new Extras(phone); let frameNo = 0, lastNow = 0;
  const carry = () => { picture.glow = extras.now.glow; document.body.dataset.quality = extras.now.name; };
  carry();
  let lastHex = '', lastX = 0, facing = Math.PI, curAct = -1, lastClock = 0, arrivedAt = 0, arrived = -1;
  const clock0 = performance.now();
  const visited = new Set<RoomId>();
  const stackProjects = () => shownWork(content).map((p, i) => ({ p, i })).filter(({ i }) => F.stack.keys.some((q) => q.used.includes(i)));
  const ss = MathUtils.smoothstep;
  /** How far the picture moves over so the exhibit sits in the space the panel leaves free. */
  const shift = { x: 0, y: 0 }, sharp = createSharp(renderer.domElement); let linkWall: ReturnType<typeof createLinkWall> | null = null;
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
      for (let i = 0; i <= limb; i++) { tmp.setFromMatrixPosition(o.matrixWorld); if (i) tmp.lerp(tmp2.setFromMatrixPosition(o.parent!.matrixWorld), i / 4); put(r); }   // where he was drawn last: working it out anew costs a phone 10 ms
      if (r === 0.14) { tmp.setFromMatrixPosition(o.matrixWorld).y += 0.14; put(r); }
    }
    return out;
  };
  const measureShift = () => {
    if (stacked(innerWidth, innerHeight)) { shift.x = 0; shift.y = 0.21; } else { shift.x = Math.min(0.25, (card.offsetLeft + card.offsetWidth) / 2 / innerWidth); shift.y = 0; }
  };
  addEventListener('resize', measureShift); measureShift();

  // ---------- getting rooms ready ----------
  // The curtain lifts as soon as the front door, the hallway and the first room are ready (rooms.ts). The host may still be getting dressed.
  void hostCode.then(({ Avatar }) => Avatar.load()).then(async (a) => {
    if (scene.environment) a.soften(scene.environment, 0.5);
    rooms.texturesIn(a.root).forEach((tx) => renderer.initTexture(tx));
    await rooms.programs(a.root);
    guide.root.add(a.root); avatar = a;
  }).catch((err) => { console.warn('character not loaded, using the simple figure', err); standIn.forEach((o) => { o.visible = true; }); }).finally(() => { hostReady = true; mark('host'); renderer.shadowMap.needsUpdate = true; });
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
  let rehearsed = 0, waited = 0, asking = false, complete = false;
  /** Getting the other rooms ready while something is on the screen: the graphics card gets a little at a time, and more only when it has finished that. */
  const backstage = (ms: number) => { if (rooms.left && rooms.work(ms, gpuFree())) fence(); };
  /** How far you can go for now: up to the door of a room that is not finished yet, on either side. */
  const reach = (x: number): [number, number] => {
    const p = rail.at(x), c = p.kind === 'door' ? -1 : p.act; let lo = 0, hi = Infinity;
    for (let i = c - 1; i >= 0 && !lo; i--) if (!rooms.ready(acts[i].room)) lo = rail.segs[i + 1].start + rail.segs[i + 1].walk;
    for (let i = Math.max(0, c); i < acts.length && hi === Infinity; i++) if (!rooms.ready(acts[i].room)) hi = rail.segs[i].start - 0.004;
    return [lo, hi];
  };
  place = () => ({ key: curAct < 0 ? '' : acts[curAct].key, step: curAct < 0 ? 0 : rail.stepAt(player.x) });
  const frame = (now: number) => {
    if (lost) return;
    // The front door is drawn three times before anyone sees it, so the first one you see is not the first one drawn.
    if (film.covers && rehearsed > 3) { backstage(film.moving ? 0 : 12); requestAnimationFrame(frame); return; }
    if (film.covers && !opening && ++rehearsed > 3) { mark('door ready'); film.ready(); requestAnimationFrame(frame); return; }
    const t = (now - clock0) / 1000;
    // Time-based smoothing: same feel at 30, 60 or 144 fps (k is the per-frame amount at 60 fps).
    const dt = Math.min(0.1, Math.max(0, (now - prevT) / 1000)); prevT = now;
    const sm = (k: number) => (reduced ? 1 : 1 - Math.pow(1 - k, dt * 60));
    // Coming in right after the start: the door stays shut for a moment, until he sits at his desk (at most 4 s). Further on, a room that is not finished keeps you at its door.
    const early1 = !hostReady && !opening && lastX < 0.3 && (player.playing || player.x > 0);
    if (early1) waited += dt;
    const hold = early1 && waited < 4;
    if (startBtn.classList.contains('wait') !== hold) startBtn.classList.toggle('wait', hold);
    const [lo, hi] = reach(player.x), x = opening ? 0 : player.tick(dt, lo, hold ? Math.min(hi, 0.02) : hi);
    const stuck = player.held && !hold ? acts[rail.at(x + (x > hi - 0.1 ? 0.1 : -0.1)).kind === 'door' ? 0 : (rail.at(x + (x > hi - 0.1 ? 0.1 : -0.1)) as { act: number }).act].room : null;
    if (stuck) { rooms.first(stuck); if (!asking) { asking = true; say('One second, I am switching the lights on.'); } } else asking = false;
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
    if (near.on && (moved > 0.02 || part.kind !== 'hold')) near.on = false;
    near.k = reduced ? +near.on : MathUtils.clamp(near.k + (near.on ? dt : -dt) / 0.95, 0, 1);
    if (near.k > 0) { const e = MathUtils.smootherstep(near.k, 0, 1); for (const c of POSE) S[c] += (c === 'yaw' ? Math.atan2(Math.sin(near.at.yaw - S.yaw), Math.cos(near.at.yaw - S.yaw)) : near.at[c] - S[c]) * e; }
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
    /** Turned from you just far enough that one arm reaches what he shows and he can still look at you. */
    const towards = (v: Vector3) => { const c = toCam(), w = Math.atan2(v.x - walker.g.x, v.z - walker.g.z) - c, off = Math.atan2(Math.sin(w), Math.cos(w)); return c + Math.sign(off) * MathUtils.clamp(Math.abs(off) - 1.35, 0, 0.9); };
    let pose: Pose = STAND, goX: number, goZ: number;
    // Same room: he walks there himself. Another room: he changes places while out of sight.
    const show = part.kind === 'walk' && actIdx > 0 && part.k < (seg.sameRoom ? 0.06 : seg.swap < 0 ? 0.5 : seg.swap) ? actIdx - 1 : actIdx;
    // The bell was rung: he comes to the door, says hello and leads the way, then all is as if you had walked in by yourself.
    if (greeting.tick(dt, hostReady)) say('Hey! Come on in.');
    if (greeting.on) {
      if (x > 0.03) greeting.lead();
      else if (greeting.t > TURNS && now > comeInAt && !document.querySelector('dialog[open]')) { greeting.lead(); if (now > comeInAt + FOLLOW * 1000 && greeting.t > TURNS + FOLLOW) { comeInAt = Infinity; player.go(0); } }
      if (!early || (part.kind === 'walk' && part.k >= 0.68) || (greeting.leading && x < 0.01 && !player.moving && comeInAt === Infinity && walker.left < 0.1)) greeting.end();
    }
    const seated = early && !greeting.on && (part.kind === 'walk' ? part.k : 0) < 0.68;
    [goX, goZ] = greeting.on ? greeting.target(walker.g.x, walker.g.z, acts[0].at) : seated ? [STOOD.x, STOOD.z] : show === actIdx && acts[show].moves && step >= acts[show].moves!.step ? acts[show].moves!.at : acts[show].at;
    const elsewhere = hostAt !== acts[show].room; hostAt = acts[show].room;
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
      const a = acts[show]; facing = things.length && (reduced ? a.pose !== 'wave' : (now > showBase - 250 && now < showBase + things.length * SHOW_FOR + 500)) ? towards(mid) : toCam();
      pose = a.pose === 'wave' && walker.left > 0.5 ? STAND : a.pose === 'wave' ? wavePose(t) : a.pose === 'point' ? pointPose(t) : talkPose(t);
    }
    const acting = now < playUntil, about = now < sayUntil && !acting && sayAt && sayAt.distanceTo(tmp.copy(guide.root.position).setY(1.3)) < 6.5 ? sayAt : null;
    if ((now < sayUntil || acting) && !early && walker.left < 0.3) { pose = acting || about ? talkPose(t) : wavePose(t); facing = about ? towards(about) : toCam(); }
    if (walker.g.snap) { if (inChair) walker.place(R.x, R.z, R.yaw); else walker.place(goX, goZ, facing); }
    else if (inChair) walker.carry(R.x, R.z, R.yaw, dt); else walker.step(goX, goZ, facing, dt, greeting.leading ? BRISK : 1);
    const gait = walker.g.amount;
    if (gait > 0.001) pose = mixPose(pose, walkPose(walker.phase), gait);
    guide.root.position.set(walker.g.x, 0, walker.g.z); guide.root.rotation.y = walker.g.yaw;
    guide.apply(pose);
    // He explains when you are there, and only what is new: he points at one thing after the other, then just talks a little.
    const topic = stopIdx < 0 ? '' : `${actIdx}:${step}`;
    if (topic !== talkKey) {
      const came = !talkKey; talkKey = topic; things = showsAt(topic ? actIdx : -1, step, stacked(innerWidth, innerHeight)); mid.set(0, 0, 0); for (const q of things) mid.addScaledVector(q.at, 1 / things.length);
      showBase = now + (came && A.key === 'prologue' ? 2700 : came && A.key === 'skills' ? (F.stack.keys.length / 9 + 1) * 1000 : 300);   // after his wave; after the tiles have lit up one by one
    }
    if (topic && walker.left > 0.3 && now > showBase - 300) showBase = now + 300;   // not before he is there
    talkUntil = topic ? Math.max(showBase + 3900, showBase + things.length * SHOW_FOR + 1400) : 0;
    const shownNow = things.length && now >= showBase ? Math.min(things.length - 1, Math.floor((now - showBase) / SHOW_FOR)) : -1; pointsAt = about ? { key: 'said', at: about } : shownNow >= 0 && now < showBase + things.length * SHOW_FOR ? things[shownNow] : null; const hisThing = pointsAt?.key ?? '';
    // His own recording, where there is one: once per room, from when you are there until you leave.
    const speaks = voice.tick(early || (part.kind === 'walk' && !seg.sameRoom) ? null : A.room, part.kind === 'walk' ? A.room : null, stopIdx >= 0 && now > arrivedAt + 700);
    if (avatar) {
      const from = guide.root.position, turnTo = (v: Vector3) => v.sub(from).applyAxisAngle(UP, -guide.root.rotation.y).divideScalar(avatar!.root.scale.x);
      const what = about ?? (reduced && things.length ? mid : things[Math.max(0, shownNow)]?.at); if (what) turnTo(aimAt.copy(what)); turnTo(eyeAt.copy(camPos));
      rimK += ((hovered === him ? 2.6 : 1.2) - rimK) * sm(0.15); avatar.rim(accentL.color, rimK, accentL.position, camera);
      avatar.update(pose, { t, dt, talk: now < talkUntil || now < sayUntil || speaks ? pose.talk : 0, voice: speaks, still: reduced, reach: acts[actIdx]?.reach, hello: now < sayUntil && !acting && !about && (!early || greeting.on), eye: eyeAt, aim: what && !inChair && inSight ? aimAt : null, show: !inSight ? -1 : about ? 1000 + sayN : acting || now < sayUntil ? -1 : shownNow, play: acting ? play : null, hand, hover: hovered === him, joy: now < joyUntil ? joy : 0, gait: walker.g, seat: inChair ? R : null });
    }
    walker.g.snap = false;
    head.copy(guide.root.position).setY(1.45);

    // ---------- act theme ----------
    breaker.tick(dt, now, curAct === breakAt && holding, !!breaker.on && !!document.querySelector('dialog[open]'));
    const power = breaker.power, color = cA.set(P.color).lerp(cB.set(A.color), blendK); if (breaker.glow) color.lerp(cB.set('#ff3a24'), breaker.glow * 0.9);
    F.led.emissive.copy(color); F.rugGlow.emissive.copy(color);
    accentL.color.copy(color); lineMat.color.copy(color).multiplyScalar(2.2);
    // The page's accent changes once per move: rewriting it every frame restyles the whole page every frame.
    const accent = (blendK > 0.5 ? A : P).color;
    if (accent !== lastHex) { lastHex = accent; document.documentElement.style.setProperty('--act', accent); }
    // The front door and every room have their own time of day. Only the big window in the About me room shows the visitor's.
    const skyOf = (a: AptAct) => (a.key === 'prologue' ? sky : SKY[a.sky]), sa = early ? SKY[acts[0].sky] : skyOf(P), sb = skyOf(A), k = !early ? blendK : part.kind === 'walk' ? ss(part.k, 0.3, 0.75) : 0;
    const mix = (p: number, q: number) => p + (q - p) * k;
    shell.sky.top.set(sa.top).lerp(cC.set(sb.top), k); shell.sky.bottom.set(sa.bottom).lerp(cC.set(sb.bottom), k);
    sun.color.set(sa.sun).lerp(cC.set(sb.sun), k); sun.intensity = mix(sa.si, sb.si) * power;
    (shell.sky.sun.material as { opacity: number }).opacity = mix(sa.sunVis, sb.sunVis);
    (shell.sky.moon.material as { opacity: number }).opacity = mix(sa.moon, sb.moon);
    shell.sky.windows.opacity = mix(sa.city, sb.city);
    shell.sky.skyline.color.copy(shell.sky.bottom).multiplyScalar(0.12);
    if (shell.view.visible) { shell.city.set(shell.sky.top, shell.sky.bottom, mix(sa.city, sb.city)); shell.city.tick(reduced ? 0 : t); }
    const stage = 0.2 + 0.8 * S.stage;
    hemi.intensity = (mix(sa.hemi, sb.hemi) * (1.15 - stage * 0.35) + ambient + brightK * 1.5) * power;

    // lights follow the camera's room (key) and the act's room (accent + spot)
    const camRoom = roomAt(camPos.x, camPos.z);
    const kr = roomDef(camRoom ?? 'hall');
    brightK += ((camRoom && litRooms.has(camRoom) ? BRIGHT[camRoom] : 0) - brightK) * sm(0.12); scene.environmentIntensity = (0.18 + brightK * 0.35) * power;
    ambient += ((camRoom ? AMBIENT[camRoom] : 0.1) - ambient) * sm(0.05);
    keyAt.lerp(tmp2.set(early ? -5 : (kr.x0 + kr.x1) / 2, 2.9, (kr.z0 + kr.z1) / 2), sm(0.06));
    key.position.copy(keyAt); key.color.lerp(cC.set(kr.light), sm(0.08));
    lampK += (greeting.light - lampK) * sm(0.1);
    key.intensity += (((camRoom === 'hall' ? 5 : camRoom === null ? 3 + lampK * 6 : 8 - stage * 2) + brightK * 5) * power - key.intensity) * sm(0.08);
    const lit = blendK > 0.5 ? A : P, ar = roomDef(lit.room);
    accAt.lerp(tmp2.set((ar.x0 + ar.x1) / 2, 2.6, (ar.z0 + ar.z1) / 2), sm(0.06));
    accentL.position.copy(accAt); accentL.intensity = (5 + stage * 2) * Math.max(power, breaker.glow * 0.7);
    spotAt.lerp(F.anchors[lit.spot].getWorldPosition(tmp2), sm(0.06));
    spot.target.position.copy(spotAt);
    spot.position.set(MathUtils.lerp(accAt.x, spotAt.x, 0.4), 3.05, MathUtils.lerp(accAt.z, spotAt.z, 0.4));
    spot.color.copy(white).lerp(color, 0.35);
    spot.intensity = (8 + stage * 7) * power;   // the spot sits ~1 m from its target: more washes posters out under bloom

    // ---------- rooms: draw only what's near; doors open before you reach them ----------
    let shadowDue = frameNo === 4, doorsMoving = false;   // the first shadows can wait until the curtain is up
    rail.sample(x + 0.7 * dir, S2);
    // The front door stays open until you are clear of it, then closes behind you. Walking back opens it again.
    const inside = early ? camPos.x > -8.9 && !(dir < 0 && S2.x < -8.9) : true;
    for (const d of shell.doors) {
      const m = doorPoints(d.def).mid;
      const nearC = Math.hypot(camPos.x - m[0], camPos.z - m[1]), soon = Math.hypot(S2.x - m[0], S2.z - m[1]);
      const heGoes = greeting.leading && Math.hypot(walker.g.x - m[0], walker.g.z - m[1]) < 1.35;
      d.want = d.def.b === 'outside' ? (part.kind === 'door' ? (greeting.open ? 1 : ss(part.k, 0.3, 0.9)) : inside ? 0 : 1) : (nearC < 1.45 || soon < 1.0 || heGoes) && rooms.ready(d.def.a) && rooms.ready(d.def.b) ? 1 : 0;   // late enough to read the plate first; the door of an unfinished room stays shut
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
    const entry = camRoom === null || shell.doors.some((d) => d.def.b === 'outside' && d.open > 0.004);
    if (shell.porch.visible !== entry) { shell.porch.visible = entry; shadowDue = true; }
    if (entry) {   // the bell asks to be rung; once it has been, the light comes on inside and shines out
      const ask = greeting.on ? 0.35 : reduced ? 0.7 : 0.55 + 0.45 * Math.sin(t * 2.3), front = shell.doors.find((d) => d.def.b === 'outside')!.open, { button, ring, gap, floor } = F.door;
      shell.lamp.color.set('#ffd9a0').multiplyScalar(2 + lampK * 1.5); button.color.set('#ffd9a0').multiplyScalar(1.5 + ask * 1.5); ring.color.set('#ffd9a0').multiplyScalar(0.34 * ask);
      gap.color.set('#ffe0ad').multiplyScalar(lampK * 1.8 * (1 - front)); floor.color.set('#ffc98a').multiplyScalar(lampK * (0.16 + front * 0.10));
    }
    // A room exists only while you can see it: you stand in it, or one of its doors is open.
    for (const r of ROOMS) {
      const seen = rooms.ready(r.id) && (r.id === camRoom || shell.doors.some((d) => (d.def.a === r.id || d.def.b === r.id) && d.open > 0.004));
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
    for (const id of F.shown) {
      const a = !early && A.screenId === id ? A : acts.slice(0, actIdx + 1).reverse().find((q) => q.screenId === id) ?? idle(id);
      if (!a) continue;
      const hp = a.screen === 'boss' && a === A ? (stopIdx === actIdx ? 1 - holdK * 0.9 : 1) : a.screen === 'boss' && acts.indexOf(a) < actIdx ? 0.1 : 1;
      if (shell.rooms[a.room].visible) F.screens[id].map = scr[id].draw(a, hp, blink, null, id === 'gaming' && hovered?.key === 'desk' ? line : -1);
    }
    for (const s of F.switches) {
      if (!shell.rooms[s.room].visible) continue;
      const on = litRooms.has(s.room); s.rocker.rotation.x += ((on ? 0.16 : -0.16) - s.rocker.rotation.x) * sm(0.35); s.lamp.color.set(on ? '#4ade80' : '#ff9a2e').multiplyScalar(on ? 0.7 : 1.4);
    }
    F.wallScreens.forEach((m, i) => { const on = A.project?.index === i && blendK > 0.4 ? 0.82 : 0.34; m.color.setScalar(m.color.r + (on - m.color.r) * sm(0.07)); });
    if (F.workScreen) { const on = A.key === 'experience' && blendK > 0.4 ? 0.8 : 0.34; F.workScreen.color.setScalar(F.workScreen.color.r + (on - F.workScreen.color.r) * sm(0.07)); }
    // tech-stack wall: keys light up one by one, then project by project, so you see what was used where
    if (shell.rooms.study.visible) {
      const here = A.key === 'skills' && stopIdx === actIdx, since = (now - arrivedAt) / 1000;
      const label = here ? A.steps[step].label : '', list = stackProjects();
      const show = label === 'Where I used it' && list.length && now >= showBase ? list[Math.floor((now - showBase) / SHOW_FOR) % list.length] : null;   // first all of them, one by one; then in step with what he points at
      F.stack.head(show ? `${show.p.title} uses` : 'My tech stack', show ? show.p.color || '#22d3ee' : '#22d3ee');
      F.stack.keys.forEach((q, i) => {
        const hit = i === pressed && now - pressedAt < 1400, on = show ? q.used.includes(show.i) : !here || reduced || since * 9 > i;
        const down = (hit && now - pressedAt < 220) || (here && !show && !reduced && Math.abs(since * 9 - i) < 0.6);
        const his = hisThing === `skill:${i}`;
        q.mat.color.setScalar(q.mat.color.r + ((hit || his ? 0.95 : on ? 0.74 : 0.13) - q.mat.color.r) * sm(0.16));
        q.mesh.position.z += ((down ? q.z - 0.035 : his ? q.z + 0.055 : show && on ? q.z + 0.03 : q.z) - q.mesh.position.z) * sm(0.25);
      });
    }
    const coop = A.key === 'coop' && stopIdx === actIdx;
    F.trophies.forEach((tr, i) => {
      tr.glow.emissiveIntensity += (((coop && holdK * F.trophies.length * 1.6 > i) || i === closeUp ? (hisThing === `row:${i}` ? 2 : 0.9) : 0) - tr.glow.emissiveIntensity) * sm(0.1);
      const up = i === closeUp && now < closeUntil;
      tr.mesh.position.lerp(tmp2.copy(tr.home).setZ(up ? tr.home.z + 0.5 : tr.home.z).setY(up ? tr.home.y + 0.1 : tr.home.y), sm(0.1));
      tr.mesh.rotation.y = up ? t * 2 : tr.mesh.rotation.y * (1 - sm(0.1));
    });
    if (now > closeUntil) closeUp = -1;
    F.rackLeds.forEach((m, i) => m.color.set(Math.sin(t * (5 + i * 3) + i) > 0 ? '#22c55e' : '#0b3d1e').multiplyScalar(2));
    F.stationGlow.forEach((m, i) => { const on = (A.key === `project:${i}` ? 2.4 : acts.findIndex((a) => a.key === `project:${i}`) < actIdx ? 1.2 : 0.3) * power; m.emissiveIntensity += (on - m.emissiveIntensity) * sm(0.08); });
    F.carts.forEach((c, i) => { const p = c.mesh.position.lerp(!early && i === actIdx ? F.slot : hisThing === `act:${i}` ? tmp2.copy(c.home).setZ(c.home.z + 0.07) : c.home, sm(0.08)); c.moved.set(p.x - c.home.x, p.y - c.home.y, p.z - c.home.z, c.moved.w); });
    if (!reduced && shell.rooms.gaming.visible) {
      for (const f of F.fans) f.rotation.z = (f.rotation.z - dt * 7.5) % (Math.PI * 2);
      for (const b of F.blobs) { const { y, r, i } = b.userData as { y: number; r: number; i: number }, w = Math.sin(t * (0.16 + i * 0.045) + i * 1.9); b.position.set(Math.sin(t * 0.21 + i * 2) * 0.008, y + w * 0.045 * (i % 2 ? 1 : 0.5), Math.cos(t * 0.18 + i) * 0.006); b.scale.set(1 - w * 0.10, 1 + Math.abs(w) * 0.25, 1 - w * 0.10); void r; }
    }
    F.neon.color.set(NEON).multiplyScalar(NEON_POWER * (0.96 + Math.sin(t * 3) * 0.04));
    F.codeTex.offset.y = reduced ? 0 : (t * 0.035) % 1;
    if (now - lastClock > 10000) { lastClock = now; F.clock.draw(); if (!shell.rooms.gaming.visible) sky = skyAt(hourOf(new Date())); }

    // ---------- HUD ----------
    const next = acts[actIdx + 1];
    const btn = player.playing ? '❚❚ Pause' : part.kind === 'door' || atEnd() ? '' : toured ? '▶ Continue' : '▶ Play';
    if (btn !== pauseLabel) { pauseLabel = btn; pauseBtn.hidden = !btn; if (btn) { pauseBtn.textContent = btn; pauseBtn.setAttribute('aria-label', `${btn.slice(btn.indexOf(' ') + 1)} the tour`); } }
    if (secretBtn.hidden && !early && (actIdx > 0 || secrets.size)) { secretBtn.hidden = false; document.body.classList.add('hunting'); }
    cardUi.show(stopIdx >= 0 && !near.on && !breaker.on ? A : null, step, step < A.steps.length - 1 ? `Next: ${A.steps[step + 1].label}` : next ? (next.room === A.room ? `Next: ${next.stop}` : `Next room: ${roomName(next.room)}`) : 'Back to home', !next && step === A.steps.length - 1);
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
    if (!catObj && rooms.ready('study')) { catObj = F.clickables.find((c) => c.key === 'cat')?.obj; catY = catObj?.position.y ?? 0; }
    if (catObj) {
      const ck = catUntil > now ? 1 - (catUntil - now) / 1800 : 0;
      catObj.position.y = catY + (ck ? Math.sin(ck * Math.PI) * 0.45 : 0);
      catObj.rotation.z = ck ? ck * Math.PI * 2 : 0;
    }
    if (near.next && holding && !moving && !behind && A.key === 'player2') { near.next = ''; stepUp([-3.6, 1.79, 4.0], 1.12, 1.02, 'w'); }   // the upper two thirds of the resume
    if (route.on && !behind) route.tick(dt);
    // What can be clicked here: pointed out once per room, when everything has settled.
    if (holding && !moving && !near.k && !breaker.on && !pointed.has(actIdx === breakAt ? A.key : A.room) && now - arrivedAt > 1100 && !document.querySelector('dialog[open]')) {
      pointed.add(A.room); pointed.add(A.key); spotsFor = A.key; spots.show(hintsFor(A.key).flatMap(([key, label]) => { const c = F.clickables.find((q) => q.key === key || (key.endsWith(':') && q.key.startsWith(key))); return c ? [{ obj: c.obj, label }] : []; }).concat(actIdx === breakAt ? F.clickables.filter((q) => q.key === 'breaker').map((q) => ({ obj: q.obj, label: '' })) : []), now);
    } else if (spots.on && (!holding || moving || near.k || A.key !== spotsFor)) spots.hide();
    // One short line from the host as you arrive; the panel carries the explanation. (Not beside the red button: it would cover it.)
    const greet = stopIdx >= 0 && stopIdx !== breakAt && step === 0 && now - arrivedAt < 4600 && !(A.project && A.project.index > 0);
    const words = now < sayUntil ? sayLine : greet && !near.on ? A.bubble : '';
    if (words && bubble.textContent !== words) bubble.textContent = words;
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
      const h = mouseBusy(now) ? null : pick(), says = h?.key === 'desk' && line >= 0 ? MODES[line].tip : h?.label ?? '';
      if (h !== hovered) {
        if (hovered) glow(hovered.obj, false);
        hovered = h; if (h) glow(h.obj, true);
        document.body.style.cursor = h ? 'pointer' : ''; tip.classList.toggle('on', !!h && !(h === him && now < sayUntil));
      }
      if (h && tip.textContent !== says) tip.textContent = says;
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
    spots.update(camera, now, stacked(innerWidth, innerHeight) ? card.offsetTop : innerHeight);
    const resting = holding && !moving && !pixelOn && (near.k === 0 || near.k === 1);
    sharp.update(resting && !breaker.on ? F.sharp[A.key] ?? null : null, camera);
    if (!linkWall && F.linkWall && rooms.ready('living')) linkWall = createLinkWall(renderer.domElement, F.linkWall);
    linkWall?.update(resting && A.key === 'player2', camera, hostBody);
    const outside = part.kind === 'door' && part.k < 0.3 && now < sayUntil && !(greeting.on && greeting.t >= HELLO);   // answered from behind the door: the words belong beside the bell
    const sp = (outside ? F.doorbell.getWorldPosition(tmp).setY(tmp.y + 0.16) : tmp.copy(head).setY(2.0)).project(camera);
    // Just right of the head; on the left when he stands left of what he presents; higher up when the screen edge
    // pushes it back over the wall. It must never hide the thing being shown.
    hand = !outside && sp.x < -0.12 ? 1 : -1;   // the panel is on the left: next to it he uses the other hand
    inSight = outside || (sp.z < 1 && Math.abs(sp.x) < (stacked(innerWidth, innerHeight) ? 0.98 : 1.06)); headSeen = !stacked(innerWidth, innerHeight) || (sp.z < 1 && Math.abs(sp.x) < 0.95);   // on a phone he is often outside the picture
    const tall = stacked(innerWidth, innerHeight), left = tall ? sp.x > 0 : !!A.bubbleLeft;   // on a phone beside his head: above it is what he shows
    const hx = (sp.x * 0.5 + 0.5) * innerWidth, wantX = left ? hx - bubble.offsetWidth - (tall ? 32 : 14) : hx + 14;
    const bx = MathUtils.clamp(wantX, 12, innerWidth - 262), byHead = (wantX > bx + 40 && !tall) || (tall && A.bubbleHigh && now >= sayUntil) ? 104 : MathUtils.clamp((-sp.y * 0.5 + 0.5) * innerHeight + (tall && left ? 54 : -6), 130, innerHeight - 60);
    const by = left && !tall && stopIdx >= 0 && bx < card.offsetLeft + card.offsetWidth + 6 ? Math.min(byHead, card.offsetTop - 62) : byHead;   // on the panel's side: above the panel
    const low = !tall && innerHeight <= 480;   // a phone held sideways: every place beside him hides something, so his line goes to the top
    if (low ? words && now > lowNext : lowNext) {   // between the logo and the buttons; where that is too narrow, under the buttons
      const from = low ? Math.min(...[...document.querySelectorAll('.g-hud .g-btn')].map((b) => b.getBoundingClientRect()).filter((r) => r.width).map((r) => r.left)) - 66 : 0;
      lowNext = low ? now + 300 : 0; lowUnder = low && from < 170; bubble.style.maxWidth = low ? `${lowUnder ? 220 : Math.floor(from)}px` : '';
    }
    if (left !== bubble.classList.contains('left')) bubble.classList.toggle('left', left);
    // never half-hidden behind the panel
    const covered = !low && stopIdx >= 0 && !tall && now >= sayUntil && bx < card.offsetLeft + card.offsetWidth + 6 && by + 60 > card.offsetTop;
    const comes = greeting.open && greeting.t < HELLO;   // the door is open, he has not said anything yet
    bubble.classList.toggle('on', !!words && !covered && !comes && (now < sayUntil || (headSeen && !voice.speaking)));
    const bt = low ? (lowUnder ? `translate(${innerWidth - 10}px, 56px) translate(-100%, 0)` : 'translate(58px, 45px) translate(0, -100%)') : `translate(${Math.round(bx)}px, ${Math.round(sp.z > 1 ? innerHeight * 0.3 : by)}px) translate(0, -100%)`;
    if (bt !== lastBubble) { lastBubble = bt; bubble.style.transform = bt; }
    // Redrawing the sun's shadows is the most expensive thing here, and the sun never moves. Do it only
    // when a room appears, a door swings, or the host moves in a sunlit room; never in the inner rooms.
    const sunlit = camRoom === 'gaming' || camRoom === 'living' || entry;
    // (Never switch shadows off to save time: that makes the graphics card rebuild every program, a long freeze.)
    const every = extras.now.shadowEvery;
    if (!opening && (shadowDue || (every && (doorsMoving || sunlit) && frameNo % every === 0))) renderer.shadowMap.needsUpdate = true;
    frameNo++;
    // Too slow for a few seconds: fewer extras. Gaps over 250 ms (tab in background, window covered, debugger) don't count.
    if (lastNow && now > judgeFrom && now - lastNow < 250 && !document.hidden && !pixelOn && extras.next(now - lastNow)) carry();
    const glide = Math.hypot(S.x - was.x, S.y - was.y, S.z - was.z) + Math.abs(S.yaw - was.yaw) + Math.abs(S.pitch - was.pitch); was.x = S.x; was.y = S.y; was.z = S.z; was.yaw = S.yaw; was.pitch = S.pitch;
    picture.scale = pixelOn ? 1 : pace.next(lastNow ? now - lastNow : 16, glide > 0.0008);
    lastNow = now;
    if (!behind) picture.render();   // behind a dark screen the time goes into finishing the room
    if (opening) { if (!--opening) { lastNow = 0; extras.forget(); judgeFrom = Infinity; frameNo = 2; mark('open'); film.doorReady(); } }
    else if (rooms.left) {
      // Behind a dark screen or at a closed door: as fast as possible. Otherwise a few pieces, and only when the graphics card has nothing left to do.
      if (behind || stuck) rooms.work(behind ? 60 : 24); else backstage(hold ? 12 : moved > 0 ? 3 : 5);
      if (!rooms.left && !complete) { complete = true; mark('all rooms'); F.loadResume(); }
      judgeFrom = now + 1500; extras.forget();   // the frame rate only counts once everything is there
    }
    requestAnimationFrame(frame);
  };
  // The front door, the hallway and the first room: programs side by side, then the pictures, then everything drawn once.
  {
    ROOMS.forEach((r) => { shell.rooms[r.id].visible = false; });
    const outside = rooms.connect(renderer), made = Promise.all([rooms.programs(scene), picture.warm(camera)]);
    film.progress(0.45); await film.started;   // the programs are prepared beside the film's; the pictures would hold it up
    setTimeout(textVersion, 0);
    let slice = performance.now(), n = 0;
    const all = async (job: Job) => {
      for (let r = job.next(); !r.done; r = job.next()) {
        if (r.value === true) await breathe(8); else if (film.moving) { if (++n % 6 === 0) await gpuDone(); } else if (performance.now() - slice > 40) await breathe(); else continue;
        slice = performance.now();
      }
    };
    await all(rooms.hand(outside)); film.progress(0.55); mark('front door painted');
    for (const id of ['hall', 'gaming'] as const) { await all(rooms.load(id, made)); film.progress(id === 'hall' ? 0.7 : 0.95); mark(`${id} loaded`); }
  }
  film.onLeave(() => {
    prevT = performance.now(); lastNow = 0; judgeFrom = prevT + 1500;
    const spot = comeBack(), i = spot ? acts.findIndex((a) => a.key === spot.key) : -1; if (spot && i >= 0) player.go(i, Math.min(spot.step, acts[i].steps.length - 1));   // the picture was lost here a moment ago
  });
  requestAnimationFrame(frame);
  (window as unknown as { __apt: unknown }).__apt = { rail, player, acts, DOORS, lights: { spot, accentL, key, hemi }, picture, pace, camera, guide, renderer, scene, audio, shell, secrets,
    /** For tests: what a click at this point of the window would hit. */
    at: (px: number, py: number) => { const was = ndc.clone(); ndc.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2); const h = pick(); ndc.copy(was); return h?.key ?? null; },
    get keys() { return targets().map((q) => q.key); }, get labels() { return targets().map((q) => q.label); }, terminal, rooms, pictures, greeting, route, spots, near, hidden, litRooms, voice, breaker, get pointsAt() { return pointsAt; } };
}

/** No WebGL (or something broke): never leave a blank page. Point to the essentials. */
function sorry(line: string, retry = false) {
  film.abort(); document.body.classList.add('lit'); document.querySelector('.a-fail')?.remove();
  const box = document.createElement('div'); box.className = 'a-fail'; box.setAttribute('role', 'alert');
  const p = document.createElement('p'); p.textContent = line;
  const a = document.createElement('a'); a.href = '/resume'; a.className = 'a-btn primary'; a.textContent = '⚡ Open the one-page essentials';
  box.append(p, a); if (retry) { const b = document.createElement('button'); b.type = 'button'; b.className = 'a-btn'; b.textContent = 'Try again'; b.addEventListener('click', () => location.reload()); box.append(b); }
  document.body.append(box); a.focus();
}
boot().catch((e) => { console.error(e); sorry("The 3D apartment couldn't start in this browser."); });
