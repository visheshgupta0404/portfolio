import type { Clip } from '../data/voice';
import type { Mouth } from './face';
import type { RoomId } from './layout';

/** A recording that is playing: how far it is, and the sound of this moment (0 to 255 for every band of `width` Hz). */
export interface Speaking { readonly at: number; readonly width: number; hear(): ArrayLike<number>; stop(): void }
/** What the player of the page has to offer (sound.ts). */
export interface Speaker { readonly on: boolean; decode(data: ArrayBuffer): Promise<AudioBuffer>; speak(clip: AudioBuffer, done: () => void): Speaking | null }

const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** How a mouth stands for the sound of this moment. "a" is strong around 800 Hz, "e" and "i" around 2,300 Hz, "o" and "u" only low down; an "s" is all hiss. */
export function mouthOf(bands: ArrayLike<number>, width: number): Mouth {
  const loudest = (lo: number, hi: number) => { let m = 0; for (let i = Math.max(1, Math.round(lo / width)); i <= Math.round(hi / width) && i < bands.length; i++) m = Math.max(m, bands[i]); return m / 255; };
  const low = loudest(90, 420), mid = loudest(620, 1250), front = loudest(1900, 2900), hiss = loudest(4500, 7500);
  const top = Math.max(low, mid), loud = clamp((top - 0.38) / 0.34), soft = 0.76 - top;   // what counts is the balance, also when he speaks softly
  const a = clamp(1 + (mid - low) * 3.2), i = clamp((front + soft - 0.16 - Math.max(0, mid + soft - 0.36) * 0.55) * 6), u = clamp((low - mid - 0.12) * 5) * (1 - i), s = clamp((hiss - low + 0.05) * 5) * clamp((hiss - 0.3) * 4);
  return { open: loud * (0.22 + 0.78 * a) * (1 - 0.5 * i) * (1 - 0.7 * s), round: loud * u, wide: Math.max(loud * i, s * 0.6) };
}

/** Plays his recording once per room, when you arrive there and the sound is on. Fetches it only then, or while you are walking there. */
export function createVoice(clips: Partial<Record<RoomId, Clip>>, audio: Speaker, caption: (text: string) => void, get: (url: string) => Promise<Response> = (url) => fetch(url)) {
  const files = new Map<RoomId, Promise<AudioBuffer | null>>(), told = new Set<RoomId>();
  let now: { room: RoomId; clip: Clip; sound: Speaking } | null = null, here: RoomId | null = null, line = '';
  const show = (text: string) => { if (text !== line) caption(line = text); };
  const load = (room: RoomId) => {
    let f = files.get(room);
    if (!f) files.set(room, f = get(`/voice/${clips[room]!.file}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((d) => audio.decode(d)).catch(() => { files.delete(room); return null; }));
    return f;
  };
  const stop = () => { const was = now; now = null; was?.sound.stop(); show(''); };
  const start = async (room: RoomId) => {
    told.add(room); const clip = clips[room]!, b = await load(room);
    if (!b || here !== room || !audio.on || now) { told.delete(room); return; }   // you walked on, or switched the sound off: next time
    const sound = audio.speak(b, () => { if (now?.sound === sound) stop(); }); if (sound) now = { room, clip, sound };
  };
  return {
    clips,
    get speaking() { return !!now; },
    /** Every frame. `room`: where you are; `next`: where you are walking to; `may`: he may begin now. Returns how his mouth stands, or null when he is not speaking. */
    tick(room: RoomId | null, next: RoomId | null, may = true): Mouth | null {
      here = room;
      if (now && (!audio.on || room !== now.room)) stop();
      if (!audio.on) return null;
      if (next && clips[next] && !told.has(next)) void load(next);
      if (may && room && clips[room] && !told.has(room) && !now) void start(room);
      if (!now) return null;
      const at = now.sound.at; show(now.clip.lines.filter(([t]) => t <= at + 0.05).at(-1)?.[1] ?? '');
      return mouthOf(now.sound.hear(), now.sound.width);
    },
  };
}
