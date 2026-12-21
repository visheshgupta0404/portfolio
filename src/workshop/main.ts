import {
  ACESFilmicToneMapping, CatmullRomCurve3, Color, Fog, Mesh, MeshBasicMaterial, PCFSoftShadowMap, PerspectiveCamera,
  Scene, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer, MathUtils,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HalfFloatType, PMREMGenerator, WebGLRenderTarget } from 'three';
import { loadContent } from '../data/source';
import type { Content } from '../data/types';
import { buildRoom } from './room';
import { buildLife } from './life';
import { createAudio } from './audio';
import { Raycaster, type Object3D, type Material } from 'three';
import { Guide, STAND, mixPose, pointPose, sitPose, talkPose, walkPose, wavePose, type Pose } from './guide';
import './workshop.css';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One stop on the tour: where the guide stands, what it looks at, and what it says. */
interface Stop { key: string; at: [number, number]; look: string; act: 'wave' | 'point' | 'talk'; bubble: string; title: string; eyebrow: string; body: string; tags?: string[] }

function stops(c: Content): Stop[] {
  const ch = (slug: string) => c.chapters.find((x) => x.slug === slug);
  const first = (s?: string[]) => (s ?? []).slice(0, 2).join(' ');
  const name = c.profile.name.split(' ')[0];
  const out: Stop[] = [
    { key: 'desk', at: [-3.2, -2.6], look: 'camera', act: 'wave', bubble: `Hi, I'm ${name}! Let me show you how I got here.`, eyebrow: c.profile.headline, title: c.profile.name, body: c.profile.tagline },
  ];
  const cur = ch('curious');
  if (cur) out.push({ key: 'calculator', at: [-5.4, -0.8], look: 'calculator', act: 'point', bubble: 'This is where it started…', eyebrow: cur.eyebrow, title: cur.title, body: first(cur.body) });
  const fun = ch('fundamentals');
  if (fun) out.push({ key: 'books', at: [-5.3, 1.5], look: 'books', act: 'talk', bubble: 'Then I got serious about the basics.', eyebrow: fun.eyebrow, title: fun.title, body: first(fun.body), tags: c.skills.slice(0, 10) });
  c.projects.slice(0, 4).forEach((p, i) => out.push({
    key: `project:${i}`, at: [-1.1 + i * 0.73, -3.4], look: 'projects', act: i === 0 ? 'point' : 'talk', bubble: i === 0 ? 'These are the things I built.' : p.subtitle,
    eyebrow: `Project ${i + 1} / ${Math.min(4, c.projects.length)}`, title: p.title, body: p.hook, tags: p.tech.slice(0, 5),
  }));
  if (c.github?.visible !== false) out.push({ key: 'github', at: [3.6, -3.2], look: 'github', act: 'point', bubble: 'This is live from my GitHub.', eyebrow: 'Live', title: c.github.title, body: c.github.body });
  if (c.beyond?.visible !== false) out.push({ key: 'beyond', at: [5.6, -1.6], look: 'beyond', act: 'talk', bubble: 'Outside code, I run things on campus.', eyebrow: 'Beyond code', title: c.beyond.title, body: c.beyond.body, tags: c.beyond.items.slice(0, 4).map((x) => x.org) });
  const end = c.chapters.find((x) => x.place === 'end');
  out.push({ key: 'window', at: [5.5, 2.4], look: 'camera', act: 'wave', bubble: "That's me. Let's build something!", eyebrow: end?.eyebrow ?? "What's next", title: end?.title ?? "Let's build something.", body: c.profile.openTo });
  return out;
}

async function boot() {
  const content = await loadContent();
  const accent = content.settings.accent;
  const canvas = document.getElementById('ws-gl') as HTMLCanvasElement;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = new Color('#05060a');
  scene.fog = new Fog('#05060a', 16, 30);
  // soft reflections on wood, metal and glass from a neutral studio environment, kept dim for a night room
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.18;
  const camera = new PerspectiveCamera(42, 1, 0.1, 60);
  const room = buildRoom(scene, content);
  fetch('/api/github', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d?.user && Array.isArray(d.weeks)) room.setGithub(String(d.user), d.weeks.map(Number)); }).catch(() => {});
  const guide = new Guide(accent);
  scene.add(guide.root);
  const life = buildLife(room, reduced);
  const audio = createAudio();
  const soundBtn = document.getElementById('ws-sound') as HTMLButtonElement;
  soundBtn.addEventListener('click', () => { const on = audio.toggle(); soundBtn.setAttribute('aria-pressed', String(on)); soundBtn.textContent = on ? '♪ Sound on' : '♪ Sound off'; });
  const intro = document.getElementById('ws-intro')!;
  intro.querySelector('h1')!.textContent = content.profile.name;
  intro.querySelector('p')!.textContent = content.profile.headline;

  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });   // MSAA keeps edges smooth with post effects
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const desktop = innerWidth >= 800 && !reduced && new URLSearchParams(location.search).has('ao');
  let ao: GTAOPass | null = null;
  if (desktop) {                                          // ambient occlusion: soft contact shadows where things meet
    ao = new GTAOPass(scene, camera, 1, 1);
    ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.2, thickness: 1, scale: 1.1 });
    ao.blendIntensity = 0.85;
    composer.addPass(ao);
  }
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.45, 0.55, 0.85);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // the tour: chair → every stop; the journey line is drawn along the same path
  const S = stops(content);
  const chair = new Vector3(-4, 0, -3.15);
  const pts = [new Vector3(-3.6, 0, -2.6), ...S.map((s) => new Vector3(s.at[0], 0, s.at[1]))];
  const path = new CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const lineGeo = new TubeGeometry(path, 600, 0.025, 8, false);
  const lineMat = new MeshBasicMaterial({ color: new Color(accent).multiplyScalar(2.2) });
  const line = new Mesh(lineGeo, lineMat); line.position.y = 0.03; scene.add(line);
  const total = lineGeo.index!.count;
  const dots = S.map((s) => { const d = new Mesh(new SphereGeometry(0.07, 16, 12), new MeshBasicMaterial({ color: new Color(accent).multiplyScalar(2) })); d.position.set(s.at[0], 0.05, s.at[1]); d.visible = false; scene.add(d); return d; });

  // scroll timeline: [stand up] then for each stop [walk][hold]
  const STAND_UP = 1, WALK = 1, HOLD = 1.1;
  const units = STAND_UP + S.length * (WALK + HOLD);
  const spacer = document.getElementById('ws-scroll')!;
  spacer.style.height = `${units * 75 + 100}vh`;

  const bubble = document.getElementById('ws-bubble')!, card = document.getElementById('ws-card')!, bar = document.getElementById('ws-bar')!;
  let shown = -2;
  const showStop = (i: number) => {
    if (i === shown) return;
    shown = i;
    bubble.classList.toggle('on', i >= 0);
    card.classList.toggle('on', i >= 0);
    if (i < 0) return;
    const s = S[i];
    bubble.textContent = s.bubble;
    card.replaceChildren();
    const el = (tag: string, cls: string, text: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
    card.append(el('p', 'ws-eyebrow', s.eyebrow), el('h2', 'ws-title', s.title), el('p', 'ws-body', s.body));
    if (s.tags?.length) { const t = el('div', 'ws-tags', ''); s.tags.forEach((x) => t.append(el('span', 'ws-tag', x))); card.append(t); }
  };

  // ---------- hover + click on objects (and on the guide) ----------
  const ray = new Raycaster(), ndc = new Vector2(9, 9), tip = document.getElementById('ws-tip')!;
  const targets: { key: string; obj: Object3D; label: string }[] = [...room.clickables, { key: 'guide', obj: guide.root, label: 'Say hi' }];
  let hovered: (typeof targets)[number] | null = null, hoverDirty = false, waveUntil = 0, waveLine = '';
  const glow = (o: Object3D, on: boolean) => o.traverse((m) => {
    const mats = (m as unknown as { material?: Material | Material[] }).material;
    for (const mt of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const sm = mt as Material & { emissive?: Color; userData: { base?: Color } };
      if (!sm.emissive) continue;
      if (!sm.userData.base) sm.userData.base = sm.emissive.clone();
      sm.emissive.copy(on ? sm.userData.base.clone().lerp(new Color(accent), 0.35) : sm.userData.base);
    }
  });
  addEventListener('pointermove', (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); hoverDirty = true; tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`; }, { passive: true });
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(targets.map((x) => x.obj), true);
    if (!hits.length) return null;
    let o: Object3D | null = hits[0].object;
    while (o) { const f = targets.find((x) => x.obj === o); if (f) return f; o = o.parent; }
    return null;
  };
  const lines = ['Thanks for stopping by!', 'Yes, I fix bugs at 3 AM too.', 'Coffee count today: 2 ☕', 'Ask me about my projects!'];
  addEventListener('click', (e) => {
    if ((e.target as Element).closest('button,a,.ws-card')) return;
    const h = pick();
    if (!h) return;
    if (h.key === 'guide') { waveUntil = performance.now() + 2200; waveLine = lines[Math.floor(Math.random() * lines.length)]; return; }
    const i = S.findIndex((s) => s.key === h.key);
    if (i < 0) return;
    const x = STAND_UP + i * (WALK + HOLD) + WALK + HOLD * 0.5;
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: (x / units) * max, behavior: reduced ? 'auto' : 'smooth' });
  });

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setSize(innerWidth, innerHeight);
    ao?.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const camPos = new Vector3(0, 5.5, 10), camLook = new Vector3(-3, 1, -3);
  const wantPos = new Vector3(), wantLook = new Vector3(), head = new Vector3(), tmp = new Vector3();
  const sway = new Vector2();
  let smooth = 0, walked = 0, lastU = 0, facing = Math.PI;
  const clock0 = performance.now();

  const frame = (now: number) => {
    const t = (now - clock0) / 1000;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const target = Math.min(1, scrollY / max);
    smooth += (target - smooth) * (reduced ? 1 : 0.08);
    bar.style.transform = `scaleX(${smooth})`;
    const x = smooth * units;

    let pose: Pose, stopIdx = -1, u = 0;
    if (x < STAND_UP) {                                     // seated → stand up → step back from the chair
      const k = MathUtils.smoothstep(x, 0.15, STAND_UP);
      pose = k < 0.02 ? sitPose(t) : mixPose(sitPose(t), STAND, k);
      guide.root.position.lerpVectors(chair, path.getPoint(0), Math.max(0, (k - 0.6) / 0.4));
      facing = MathUtils.lerp(Math.PI, Math.PI * 0.75, k);
    } else {
      const y = x - STAND_UP;
      const seg = Math.min(S.length - 1, Math.floor(y / (WALK + HOLD)));
      const local = y - seg * (WALK + HOLD);
      const from = seg / S.length, to = (seg + 1) / S.length;
      if (local < WALK) {                                   // walking along the journey line
        const k = MathUtils.smootherstep(local / WALK, 0, 1);
        u = from + (to - from) * k;
        const p = path.getPointAt(Math.min(0.9999, u)), tan = path.getTangentAt(Math.min(0.9999, u));
        walked += Math.abs(u - lastU) * path.getLength() * 3.4;
        guide.root.position.copy(p);
        facing = Math.atan2(tan.x, tan.z);
        const blend = Math.min(1, Math.min(local, WALK - local) * 6);
        pose = mixPose(STAND, walkPose(walked), blend);
        if (local > WALK * 0.7) stopIdx = seg;
      } else {                                              // at a stop: face the object (or the visitor) and act
        u = to;
        const s = S[seg];
        guide.root.position.copy(path.getPointAt(Math.min(0.9999, u)));
        const look = s.look === 'camera' ? camPos : room.anchors[s.look].getWorldPosition(tmp);
        facing = Math.atan2(look.x - guide.root.position.x, look.z - guide.root.position.z);
        pose = s.act === 'wave' ? wavePose(t) : s.act === 'point' ? pointPose(t) : talkPose(t);
        stopIdx = seg;
      }
      lastU = u;
    }
    if (performance.now() < waveUntil) { pose = wavePose(t); facing = Math.atan2(camPos.x - guide.root.position.x, camPos.z - guide.root.position.z); }
    guide.root.rotation.y += Math.atan2(Math.sin(facing - guide.root.rotation.y), Math.cos(facing - guide.root.rotation.y)) * (reduced ? 1 : 0.15);
    guide.apply(pose);
    showStop(stopIdx);
    if (performance.now() < waveUntil) { bubble.textContent = waveLine; bubble.classList.add('on'); shown = -3; }
    else if (shown === -3) showStop(stopIdx);
    // open the box of the project the guide is standing at
    room.lids.forEach((lid, i) => {
      const open = stopIdx >= 0 && S[stopIdx].key === `project:${i}` ? 1 : 0;
      lid.rotation.x += (-open * 1.25 - lid.rotation.x) * 0.1;
      (lid.userData.light as { intensity: number }).intensity = -lid.rotation.x * 2.4;
    });
    intro.classList.toggle('gone', smooth > 0.015);
    audio.setTyping(x < 0.12);
    audio.tick(now);
    life(t, 0);
    if (hoverDirty) {
      hoverDirty = false;
      const h = pick();
      if (h !== hovered) {
        if (hovered) glow(hovered.obj, false);
        hovered = h;
        if (h) glow(h.obj, true);
        document.body.style.cursor = h ? 'pointer' : '';
        tip.textContent = h?.label ?? '';
        tip.classList.toggle('on', !!h);
      }
    }

    // draw the line up to where the guide is; light up visited stops
    const drawn = x < STAND_UP ? 0 : Math.min(1, u + 0.004);
    lineGeo.setDrawRange(0, Math.floor((total * drawn) / 6) * 6);
    dots.forEach((d, i) => { d.visible = drawn >= (i + 1) / S.length - 0.001; d.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.15); });

    // camera: wide establishing shot at the start, then over the guide's shoulder toward what it looks at
    head.copy(guide.root.position).setY(1.45);
    if (x < STAND_UP * 0.5) {
      wantPos.set(-1.2, 3.2, 3.8); wantLook.set(-4, 1, -3.8);
    } else {
      const s = S[Math.max(0, stopIdx < 0 ? Math.min(S.length - 1, Math.round(u * S.length) - 1) : stopIdx)];
      const look = s.look === 'camera' ? tmp.set(head.x + 1, 1.3, head.z + 4) : room.anchors[s.look].getWorldPosition(tmp);
      const away = new Vector3(head.x - look.x, 0, head.z - look.z).normalize();
      const side = new Vector3(-away.z, 0, away.x);
      wantPos.copy(head).addScaledVector(away, s.look === 'camera' ? 3.2 : 3.6).addScaledVector(side, 1.3).setY(2.3);
      wantLook.copy(head).lerp(look, s.look === 'camera' ? 0.15 : 0.55);
      if (s.look === 'camera') { wantPos.set(head.x + 0.6, 2, head.z + 3.6); wantLook.copy(head).setY(1.3); }
    }
    const k = reduced ? 1 : 0.05;
    camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    camera.position.copy(camPos);
    if (!reduced) {                                         // gentle sway with the mouse for depth
      sway.x += (ndc.x * (Math.abs(ndc.x) < 2 ? 1 : 0) - sway.x) * 0.04; sway.y += (ndc.y * (Math.abs(ndc.y) < 2 ? 1 : 0) - sway.y) * 0.04;
      camera.lookAt(camLook);
      camera.translateX(sway.x * 0.22); camera.translateY(sway.y * 0.12);
    }
    camera.lookAt(camLook);

    // speech bubble follows the guide's head on screen
    const sp = head.clone().setY(2.05).project(camera);
    bubble.style.transform = `translate(${(sp.x * 0.5 + 0.5) * innerWidth}px, ${(-sp.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
    room.screens.laptop.emissiveIntensity = 1.05 + Math.sin(t * 9) * 0.04;
    composer.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch((e) => console.error(e));
