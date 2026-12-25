import { Box3, Matrix4, Vector3, type Camera, type Mesh, type Object3D } from 'three';

/** Something in the room that answers a click, and a few words on what it does (none: it says so itself). */
export interface Spot { obj: Object3D; label: string }

/** What a room points out as you settle there: one or two things, by the key they are clicked with. The secrets are left for you to find. */
export function hintsFor(act: string): [key: string, label: string][] {
  const at: Record<string, [string, string][]> = {
    prologue: [['desk', 'Choose a mode'], ['switch:gaming', 'Lights']],
    skills: [['skill:1', 'See where I used it'], ['switch:study', 'Lights']],
    coop: [['trophy:0', 'Take a closer look']],
    live: [['live', 'Open my GitHub']],
    player2: [['resume', 'Read my resume'], ['link:', 'Write to me']],
  };
  return at[act] ?? (act === 'experience' || act.startsWith('project:') ? [[act, 'Open the full story']] : []);
}

const PAD = 7, LEAST = 34;
/** The corners of a thing in the room, measured along its own sides, so a turned screen gets a snug frame. */
export function cornersOf(o: Object3D): Vector3[] {
  o.updateWorldMatrix(true, true);
  const box = new Box3(), part = new Box3(), back = new Matrix4().copy(o.matrixWorld).invert(), m = new Matrix4();
  o.traverse((q) => {
    const g = (q as Mesh).geometry; if (!g || !q.visible || q.userData.hit) return;
    if (!g.boundingBox) g.computeBoundingBox();
    box.union(part.copy(g.boundingBox!).applyMatrix4(m.multiplyMatrices(back, q.matrixWorld)));
  });
  if (box.isEmpty()) box.setFromCenterAndSize(new Vector3(), new Vector3(0.1, 0.1, 0.1));
  return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(o.matrixWorld));
}

/** Shows what can be clicked: a frame of light that breathes three times, then leaves. A finger cannot hover, so touch screens also get the words. */
export function createSpots(after: HTMLElement) {
  const host = document.createElement('div'); host.className = 'a-spots'; host.setAttribute('aria-hidden', 'true'); after.after(host);
  let list: { el: HTMLElement; say: HTMLElement; wide: number; at: Vector3[]; was: string }[] = [], until = 0;
  const v = new Vector3();
  const hide = () => { if (!list.length) return; list = []; host.replaceChildren(); };
  return {
    get on() { return list.length > 0; },
    show(spots: Spot[], now: number) {
      hide(); until = now + 5000;
      list = spots.map((s) => {
        const el = document.createElement('div'), ring = document.createElement('i'), say = document.createElement('span');
        el.className = 'a-spot'; say.textContent = s.label && `Tap: ${s.label}`; say.hidden = !s.label; el.append(ring, say); host.append(el);
        return { el, say, wide: 0, at: cornersOf(s.obj), was: '' };
      });
      for (const s of list) s.wide = s.say.offsetWidth;
    },
    hide,
    /** Every frame while they show, after the camera has moved. `floor`: where the panel begins, in pixels from the top. */
    update(camera: Camera, now: number, floor: number) {
      if (!list.length) return;
      if (now > until) return hide();
      for (const s of list) {
        let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity, behind = false;
        for (const p of s.at) { v.copy(p).project(camera); if (v.z > 1) behind = true; const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
        const w = Math.max(LEAST, r - l + PAD * 2), h = Math.max(LEAST, b - t + PAD * 2), x = Math.round((l + r - w) / 2), y = Math.round((t + b - h) / 2);
        const mid = x + w / 2, now = behind || mid < 8 || mid > innerWidth - 8 ? 'none' : `${x},${y},${Math.round(w)},${Math.round(h)}`;
        if (now === s.was) continue;
        s.was = now; s.el.hidden = now === 'none'; if (now === 'none') continue;
        const q = s.el.style; q.transform = `translate(${x}px, ${y}px)`; q.width = `${Math.round(w)}px`; q.height = `${Math.round(h)}px`;
        s.el.classList.toggle('in', y + h + 36 > floor);   // no room for the words below it
        if (s.wide) s.say.style.marginLeft = `${Math.round(Math.min(Math.max(mid, 6 + s.wide / 2), innerWidth - 6 - s.wide / 2) - mid)}px`;   // the words stay inside the window
      }
    },
  };
}
