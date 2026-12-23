import {
  ACESFilmicToneMapping, CatmullRomCurve3, Color, Fog, HalfFloatType, MathUtils, Mesh, MeshBasicMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PMREMGenerator, Raycaster, Scene, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
  type Material, type Object3D,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadContent } from '../data/source';
import { Guide, STAND, mixPose, pointPose, sitPose, talkPose, walkPose, wavePose, type Pose } from '../workshop/guide';
import { createAudio } from '../workshop/audio';
import { buildActs, type Act, type Sky } from './acts';
import { buildGameRoom } from './room';
import { createScreen } from './screens';
import './game.css';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Light and sky for each time of day. */
const SKY: Record<Sky, { top: string; bottom: string; sun: string; si: number; hemi: number; win: number; sunVis: number; moon: number; city: number }> = {
  sunset: { top: '#3b2a6b', bottom: '#ff8a5b', sun: '#ffb070', si: 2.6, hemi: 0.6, win: 2.2, sunVis: 1, moon: 0, city: 0.15 },
  dusk: { top: '#1e1745', bottom: '#b0567c', sun: '#e39ab0', si: 1.3, hemi: 0.45, win: 1.3, sunVis: 0.3, moon: 0.3, city: 0.5 },
  night: { top: '#060a1c', bottom: '#1b2550', sun: '#8fa8ff', si: 0.8, hemi: 0.35, win: 0.8, sunVis: 0, moon: 1, city: 1 },
  late: { top: '#04060f', bottom: '#121a3a', sun: '#7f97ff', si: 0.6, hemi: 0.3, win: 0.6, sunVis: 0, moon: 1, city: 1 },
  midnight: { top: '#03040b', bottom: '#0d1430', sun: '#7f97ff', si: 0.5, hemi: 0.28, win: 0.5, sunVis: 0, moon: 1, city: 0.9 },
  deep: { top: '#020308', bottom: '#0a0f24', sun: '#7088ff', si: 0.4, hemi: 0.22, win: 0.4, sunVis: 0, moon: 0.8, city: 0.7 },
  sunrise: { top: '#5d8fe0', bottom: '#f2b874', sun: '#ffe0a8', si: 2.4, hemi: 0.8, win: 1.2, sunVis: 1, moon: 0, city: 0.08 },
};

async function boot() {
  const content = await loadContent();
  const acts = buildActs(content);
  const canvas = document.getElementById('g-gl') as HTMLCanvasElement;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = new Color('#040408');
  scene.fog = new Fog('#040408', 18, 34);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.15;
  const camera = new PerspectiveCamera(42, 1, 0.1, 60);

  const room = buildGameRoom(scene, content, acts);
  const screen = createScreen(), tv = createScreen();
  room.mainScreen.map = screen.texture; room.mainScreen.needsUpdate = true;
  room.tvScreen.map = tv.texture; room.tvScreen.needsUpdate = true;
  let weeks: number[] | null = null;
  fetch('/api/github', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (Array.isArray(d?.weeks)) weeks = d.weeks.map(Number); }).catch(() => {});
  const liveAct = acts.find((a) => a.screen === 'dashboard');

  const guide = new Guide(content.settings.accent);
  scene.add(guide.root);
  const audio = createAudio();

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.55, 0.6, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- path + scroll timeline: [stand up] then per act [walk][hold] ----------
  const chair = new Vector3(-3.8, 0, -3.15);
  const pts = [new Vector3(-3.5, 0, -2.6), ...acts.map((a) => new Vector3(a.at[0], 0, a.at[1]))];
  const path = new CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const lineGeo = new TubeGeometry(path, 800, 0.025, 8, false);
  const lineMat = new MeshBasicMaterial({ color: new Color('#8b5cf6') });
  const line = new Mesh(lineGeo, lineMat); line.position.y = 0.03; scene.add(line);
  const total = lineGeo.index!.count;
  const dots = acts.map((a) => { const d = new Mesh(new SphereGeometry(0.07, 16, 12), new MeshBasicMaterial({ color: new Color(a.color).multiplyScalar(2) })); d.position.set(a.at[0], 0.05, a.at[1]); d.visible = false; scene.add(d); return d; });
  const STAND_UP = 1, WALK = 1, HOLD = 1.2;
  const units = STAND_UP + acts.length * (WALK + HOLD);
  document.getElementById('g-scroll')!.style.height = `${units * 70 + 100}vh`;

  // ---------- HUD ----------
  const $ = (id: string) => document.getElementById(id)!;
  const bubble = $('g-bubble'), card = $('g-card'), bar = $('g-bar'), lvl = $('g-level'), title = $('g-title'), toast = $('g-toast'), intro = $('g-intro');
  intro.querySelector('h1')!.textContent = content.profile.name;
  intro.querySelector('p:not(.g-press)')!.textContent = content.profile.headline;
  const el = (tag: string, cls: string, text: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  let shownCard = -2, shownTitle = -2, earned = new Set<number>(), toastUntil = 0;
  const showCard = (i: number) => {
    if (i === shownCard) return;
    shownCard = i;
    bubble.classList.toggle('on', i >= 0); card.classList.toggle('on', i >= 0);
    if (i < 0) return;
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
    title.replaceChildren(el('p', 'g-act', `─── ${a.act} ───`), el('h1', 'g-act-title', a.heading), el('p', 'g-act-sub', a.sub), el('p', 'g-cart', `▶ cartridge: ${a.cart}`));
  };
  const award = (i: number) => {
    if (earned.has(i)) return;
    earned.add(i);
    toast.replaceChildren(el('span', 'g-toast-icon', '🏆'), el('span', 'g-toast-k', 'ACHIEVEMENT UNLOCKED'), el('strong', '', acts[i].achievement));
    toast.classList.add('on'); toastUntil = performance.now() + 2600;
  };
  const soundBtn = $('g-sound') as HTMLButtonElement;
  soundBtn.addEventListener('click', () => { const on = audio.toggle(); soundBtn.setAttribute('aria-pressed', String(on)); soundBtn.textContent = on ? '♪ ON' : '♪ OFF'; });

  // ---------- hover + click ----------
  const ray = new Raycaster(), ndc = new Vector2(9, 9), tip = $('g-tip');
  const targets = [...room.clickables, { key: 'guide', obj: guide.root as Object3D, label: 'Say hi' }];
  let hovered: (typeof targets)[number] | null = null, hoverDirty = false, sayUntil = 0, sayLine = '';
  const glow = (o: Object3D, on: boolean) => o.traverse((m) => {
    const mats = (m as unknown as { material?: Material | Material[] }).material;
    for (const mt of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const sm = mt as Material & { emissive?: Color; userData: { base?: Color } };
      if (!sm.emissive || mt === room.led) continue;
      if (!sm.userData.base) sm.userData.base = sm.emissive.clone();
      sm.emissive.copy(on ? sm.userData.base.clone().add(new Color(0.12, 0.12, 0.16)) : sm.userData.base);
    }
  });
  addEventListener('pointermove', (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); hoverDirty = true; tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`; }, { passive: true });
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(targets.map((x) => x.obj), true);
    for (const h of hits) { let o: Object3D | null = h.object; while (o) { const f = targets.find((x) => x.obj === o); if (f) return f; o = o.parent; } }
    return null;
  };
  const jumpTo = (i: number) => {
    const x = i < 0 ? 0 : STAND_UP + i * (WALK + HOLD) + WALK + HOLD * 0.5;
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: (x / units) * max, behavior: reduced ? 'auto' : 'smooth' });
  };
  const SAY: Record<string, string> = {
    guide: 'Thanks for stopping by!', cat: 'The cat has reviewed every bug I ever wrote.', fridge: 'Fuel for 3 AM debugging 🥤',
    can: "Energy drink #2 today. Don't tell anyone.", pc: 'CPU: Python · GPU: AI/ML · RAM: databases · PSU: coffee.',
    arcade: 'Guess the Stack is playable in the apartment tour on the home page.', calendar: 'My full timeline is in the apartment tour on the home page.',
  };
  const ACT_OF: Record<string, string> = { desk: 'prologue', origin: 'origin', skills: 'skills', coop: 'coop', live: 'live', player2: 'player2' };
  addEventListener('click', (e) => {
    if ((e.target as Element).closest('button,a,.g-card')) return;
    const h = pick();
    if (!h) return;
    if (SAY[h.key]) { sayUntil = performance.now() + 2600; sayLine = SAY[h.key]; return; }
    if (h.key === 'chair') return jumpTo(-1);
    const key = h.key.startsWith('act:') ? acts[Number(h.key.slice(4))]?.key : ACT_OF[h.key] ?? h.key;
    const i = acts.findIndex((a) => a.key === key);
    if (i >= 0) jumpTo(i);
  });
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    const cur = Math.max(-1, curAct);
    if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); jumpTo(Math.min(acts.length - 1, cur + 1)); }
    if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); jumpTo(cur - 1); }
  });

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  // ---------- frame ----------
  const camPos = new Vector3(1.5, 3.4, 6.5), camLook = new Vector3(-2.5, 1.2, -3.5);
  const wantPos = new Vector3(), wantLook = new Vector3(), head = new Vector3(), tmp = new Vector3(), spotAt = new Vector3(-3.8, 1, -4.4);
  const sway = new Vector2();
  const cA = new Color(), cB = new Color(), cC = new Color(), white = new Color('#ffffff');
  let lastHex = '', lastLvl = '', lastBar = -1;
  let smooth = 0, walked = 0, lastU = 0, facing = Math.PI, curAct = -1, lastClock = 0;
  const clock0 = performance.now();
  const lookAt = (a: Act) => (a.look === 'camera' ? camPos : room.anchors[a.look].getWorldPosition(tmp));

  const frame = (now: number) => {
    const t = (now - clock0) / 1000;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    smooth += (Math.min(1, scrollY / max) - smooth) * (reduced ? 1 : 0.08);
    if (Math.abs(smooth - lastBar) > 0.0005) { lastBar = smooth; bar.style.transform = `scaleX(${smooth})`; }
    const x = smooth * units;

    // where are we: act index, blend from the previous act, and whether we're holding at a stop
    let pose: Pose, stopIdx = -1, u = 0, actIdx = 0, blendK = 1, holdK = 0, titleIdx = -1;
    if (x < STAND_UP) {
      const k = MathUtils.smoothstep(x, 0.15, STAND_UP);
      pose = k < 0.02 ? sitPose(t) : mixPose(sitPose(t), STAND, k);
      guide.root.position.lerpVectors(chair, path.getPoint(0), Math.max(0, (k - 0.6) / 0.4));
      facing = MathUtils.lerp(Math.PI, Math.PI * 0.75, k);
      if (x > 0.25) titleIdx = 0;
    } else {
      const y = x - STAND_UP;
      const seg = Math.min(acts.length - 1, Math.floor(y / (WALK + HOLD)));
      const local = y - seg * (WALK + HOLD);
      const from = seg / acts.length, to = (seg + 1) / acts.length;
      actIdx = seg;
      if (local < WALK) {
        const k = MathUtils.smootherstep(local / WALK, 0, 1);
        blendK = seg === 0 ? 1 : k;
        u = from + (to - from) * k;
        const p = path.getPointAt(Math.min(0.9999, u)), tan = path.getTangentAt(Math.min(0.9999, u));
        walked += Math.abs(u - lastU) * path.getLength() * 3.4;
        guide.root.position.copy(p);
        facing = Math.atan2(tan.x, tan.z);
        pose = mixPose(STAND, walkPose(walked), Math.min(1, Math.min(local, WALK - local) * 6));
        if (local < WALK * 0.8 && seg > 0) titleIdx = seg;
        if (local > WALK * 0.85) stopIdx = seg;
      } else {
        u = to;
        const a = acts[seg];
        holdK = Math.min(1, (local - WALK) / HOLD);
        guide.root.position.copy(path.getPointAt(Math.min(0.9999, u)));
        const look = lookAt(a);
        facing = Math.atan2(look.x - guide.root.position.x, look.z - guide.root.position.z);
        pose = a.pose === 'wave' ? wavePose(t) : a.pose === 'point' ? pointPose(t) : talkPose(t);
        stopIdx = seg;
        if (holdK > 0.25) award(seg);
      }
      lastU = u;
    }
    curAct = stopIdx;
    if (now < sayUntil) { pose = wavePose(t); facing = Math.atan2(camPos.x - guide.root.position.x, camPos.z - guide.root.position.z); }
    guide.root.rotation.y += Math.atan2(Math.sin(facing - guide.root.rotation.y), Math.cos(facing - guide.root.rotation.y)) * (reduced ? 1 : 0.15);
    guide.apply(pose);

    // ---------- act theme: colour, sky, spotlight, screens ----------
    const A = acts[actIdx], P = acts[Math.max(0, actIdx - 1)];
    const color = cA.set(P.color).lerp(cB.set(A.color), blendK);
    room.led.emissive.copy(color); room.rugGlow.emissive.copy(color);
    room.lights.ledLight.color.copy(color); lineMat.color.copy(color).multiplyScalar(2.2);
    const hex = color.getHexString();
    if (hex !== lastHex) { lastHex = hex; document.documentElement.style.setProperty('--act', `#${hex}`); }
    const sa = SKY[P.sky], sb = SKY[A.sky], k = blendK;
    const mix = (p: number, q: number) => p + (q - p) * k;
    room.sky.uniforms.top.value.set(sa.top).lerp(cC.set(sb.top), k);
    room.sky.uniforms.bottom.value.set(sa.bottom).lerp(cC.set(sb.bottom), k);
    room.lights.sun.color.set(sa.sun).lerp(cC.set(sb.sun), k); room.lights.sun.intensity = mix(sa.si, sb.si);
    room.lights.win.color.copy(room.sky.uniforms.bottom.value); room.lights.win.intensity = mix(sa.win, sb.win);
    (room.sky.sun.material as { opacity: number }).opacity = mix(sa.sunVis, sb.sunVis);
    (room.sky.moon.material as { opacity: number }).opacity = mix(sa.moon, sb.moon);
    room.sky.windows.opacity = mix(sa.city, sb.city);
    room.sky.skyline.color.copy(room.sky.uniforms.bottom.value).multiplyScalar(0.12);
    // spotlight on the act's zone; the rest of the room dims while an act is on stage
    const stage = x < STAND_UP ? 0.2 : (stopIdx >= 0 ? 1 : 0.55);
    room.lights.hemi.intensity = mix(sa.hemi, sb.hemi) * (1 - stage * 0.55);
    room.lights.ledLight.intensity = 7 - stage * 2.5;
    spotAt.lerp(room.anchors[A.spot].getWorldPosition(tmp), reduced ? 1 : 0.06);
    room.lights.spot.target.position.copy(spotAt);
    room.lights.spot.position.set(spotAt.x * 0.55, 4.05, spotAt.z * 0.4 + 1.6);
    room.lights.spot.color.copy(white).lerp(color, 0.35);
    room.lights.spot.intensity = 10 + stage * 45;
    // screens
    const blink = Math.floor(t * 2) % 2 === 0;
    const hp = A.screen === 'boss' ? (stopIdx === actIdx ? 1 - holdK * 0.9 : 1) : 1;
    screen.draw(A, hp, blink, weeks);
    if (liveAct) tv.draw(liveAct, 1, blink, weeks);
    const tvOn = A.key === 'live' ? (stopIdx === actIdx ? 1 : blendK) : 0;
    room.tvScreen.color.setScalar(0.08 + tvOn * 1.1);
    room.lights.tv.intensity = tvOn * 4;
    // skill tree lights up node by node in Act II, then stays unlocked
    const skillsIdx = acts.findIndex((a) => a.key === 'skills');
    const skillP = actIdx > skillsIdx ? 1 : actIdx === skillsIdx ? (stopIdx === actIdx ? holdK * 1.2 : 0) : 0;
    room.skillNodes.forEach((m, i) => m.color.set('#22d3ee').multiplyScalar(skillP * room.skillNodes.length > i ? 2.4 : 0.25));
    // trophies glow one by one in Act IV
    const coop = A.key === 'coop' && stopIdx === actIdx;
    room.trophyGlow.forEach((m, i) => { m.emissiveIntensity += ((coop && holdK * room.trophyGlow.length * 1.3 > i ? 0.9 : 0) - m.emissiveIntensity) * 0.1; });
    room.lights.trophy.intensity = coop ? 4 : 1.5;
    // cartridge for the current act slides into the console; the others stay on the rack
    room.carts.forEach((c, i) => {
      const inSlot = x >= STAND_UP ? i === actIdx : i === 0 && x > 0.3;
      const want = inSlot ? room.slot : c.home;
      c.mesh.position.lerp(want, reduced ? 1 : 0.08);
    });
    // neon sign flickers on at the start, then hums
    const neonOn = x < 0.35 ? (Math.sin(t * 40) > 0.2 || x > 0.2 ? 1 : 0.15) : 1;
    room.neon.color.set('#ff4fd8').multiplyScalar(2.2 * neonOn * (0.96 + Math.sin(t * 3) * 0.04));
    room.codeTex.offset.y = reduced ? 0 : (t * 0.035) % 1;
    if (now - lastClock > 10000) { lastClock = now; room.clock.draw(); }

    // ---------- HUD ----------
    showCard(stopIdx);
    showTitle(titleIdx);
    if (now < sayUntil) { bubble.textContent = sayLine; bubble.classList.add('on'); shownCard = -3; }
    else if (shownCard === -3) showCard(stopIdx);
    if (toastUntil && now > toastUntil) { toast.classList.remove('on'); toastUntil = 0; }
    const lv = `LVL ${x < STAND_UP ? 1 : A.level}/9`;
    if (lv !== lastLvl) { lastLvl = lv; lvl.textContent = lv; }
    intro.classList.toggle('gone', smooth > 0.012);
    audio.setTyping(x < 0.12); audio.tick(now);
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

    // journey line drawn up to the guide; visited stops light up
    const drawn = x < STAND_UP ? 0 : Math.min(1, u + 0.004);
    lineGeo.setDrawRange(0, Math.floor((total * drawn) / 6) * 6);
    dots.forEach((d, i) => { d.visible = drawn >= (i + 1) / acts.length - 0.001; d.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.15); });

    // ---------- camera ----------
    head.copy(guide.root.position).setY(1.45);
    if (x < STAND_UP * 0.45) { wantPos.set(1.2, 3.3, 5.2); wantLook.set(-2.6, 1.3, -4); }
    else {
      const a = acts[stopIdx >= 0 ? stopIdx : actIdx];
      const look = a.look === 'camera' ? tmp.set(head.x + 1, 1.3, head.z + 4) : room.anchors[a.look].getWorldPosition(tmp);
      const away = new Vector3(head.x - look.x, 0, head.z - look.z).normalize();
      const side = new Vector3(-away.z, 0, away.x);
      wantPos.copy(head).addScaledVector(away, 3.6).addScaledVector(side, 1.3).setY(2.3);
      wantLook.copy(head).lerp(look, 0.55);
      if (a.look === 'camera') { wantPos.set(head.x + 0.6, 2, head.z + 3.6); wantLook.copy(head).setY(1.3); }
      wantPos.x = MathUtils.clamp(wantPos.x, -6.4, 6.4); wantPos.z = MathUtils.clamp(wantPos.z, -4.2, 7);
    }
    const ck = reduced ? 1 : 0.05;
    camPos.lerp(wantPos, ck); camLook.lerp(wantLook, ck);
    camera.position.copy(camPos);
    if (!reduced) {
      sway.x += ((Math.abs(ndc.x) < 2 ? ndc.x : 0) - sway.x) * 0.04; sway.y += ((Math.abs(ndc.y) < 2 ? ndc.y : 0) - sway.y) * 0.04;
      camera.lookAt(camLook); camera.translateX(sway.x * 0.2); camera.translateY(sway.y * 0.1);
    }
    camera.lookAt(camLook);

    const sp = head.clone().setY(2.05).project(camera);
    bubble.style.transform = `translate(${(sp.x * 0.5 + 0.5) * innerWidth}px, ${(-sp.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
    composer.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch((e) => console.error(e));
