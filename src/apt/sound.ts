import type { RoomId } from './layout';

/**
 * Sound for the tour: one soft lo-fi song per room, a wooden door, and key taps while he types.
 * Silent, and nothing downloaded, until the visitor turns it on. Songs: see public/music/README.md.
 */
export const SONGS: Partial<Record<RoomId, string>> = {
  gaming: 'faded-in-the-sunlight',
  study: 'into-the-mist',
  lab: 'color-of-a-soul',
  server: 'snow-drift',
  trophy: 'august-never-lasts',
  living: 'saturation',
};
/** Where a song comes in the first time (seconds): past a near-silent opening, so the room is never quiet for long. */
const COME_IN: Partial<Record<RoomId, number>> = { gaming: 9.5, server: 11.5, study: 5.5, lab: 4.8 };
const VOLUME = 0.85;        // everything together: songs, door and key taps
const LEVEL = 0.5;          // background, never in front
const FADE = 0.75;          // seconds; a room's song takes about three of these to give way to the next
const CLEAR = 15000, WALL = 900;   // Hz: what you hear in the room, and what comes through a wall

interface Deck { el: HTMLAudioElement; gain: GainNode; room: RoomId | null; idleAt: number }

/** Which song belongs here: the old room's until a door to the next one opens, then the next one's. */
export function songFor(from: RoomId, to: RoomId, here: RoomId | null, holding: boolean, doorOpen: boolean): { room: RoomId; inside: number } {
  const room = holding || from === to || here === to || doorOpen ? to : from;
  return { room, inside: here === room ? 1 : 0.35 };
}

export function createTourSound() {
  let ctx: AudioContext | null = null, master: GainNode, wall: BiquadFilterNode, stage: GainNode;
  let decks: Deck[] = [], front = 0;
  let on = false, typing = false, nextKey = 0, lastDoor = -1e9, doorHit: Promise<AudioBuffer | null> | null = null;
  let want: RoomId | null = null, inside = 1, failedAt = -1e9;
  const files = new Map<string, Promise<string>>(), spot = new Map<RoomId, number>();

  // Whole files as blobs: the host does not serve byte ranges, and Safari will not play a song without them.
  const load = (room: RoomId): Promise<string> => {
    const name = SONGS[room]!; let p = files.get(name);
    if (!p) {
      p = fetch(`/music/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => URL.createObjectURL(b));
      files.set(name, p); p.catch(() => files.delete(name));
    }
    return p;
  };

  const build = () => {
    const c = new AudioContext(); ctx = c;
    master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
    stage = c.createGain(); stage.gain.value = LEVEL; wall = c.createBiquadFilter(); wall.type = 'lowpass'; wall.Q.value = 0.1; wall.frequency.value = CLEAR;
    wall.connect(stage).connect(master);
    // Two players take turns, both started by the visitor's own click, so a phone lets them play later too.
    const wav = new DataView(new ArrayBuffer(844)); [0x52494646, 0x57415645, 0x666d7420, 0x64617461].forEach((v, i) => wav.setUint32([0, 8, 12, 36][i], v));
    wav.setUint32(4, 836, true); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, 8000, true); wav.setUint32(28, 16000, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); wav.setUint32(40, 800, true);
    const hush = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
    decks = [0, 1].map(() => {
      const el = new Audio(hush), gain = c.createGain(); gain.gain.value = 0; el.loop = true; el.preload = 'auto';
      c.createMediaElementSource(el).connect(gain).connect(wall); void el.play().catch(() => {});
      return { el, gain, room: null, idleAt: Infinity };
    });
    doorHit = fetch('/music/door.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => c.decodeAudioData(b)).catch(() => null);
  };

  const fade = (g: GainNode, to: number, tau: number) => { const t = ctx!.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.setTargetAtTime(to, t, tau); };

  const start = async (room: RoomId) => {
    if (decks[front].room === room) return;
    let url: string; try { url = await load(room); } catch { failedAt = performance.now(); return; }
    if (!on || want !== room || decks[front].room === room) return;   // they walked on while it loaded
    const old = decks[front], d = decks[1 - front]; front = 1 - front;
    fade(old.gain, 0, FADE); old.idleAt = performance.now() + FADE * 7000;
    if (d.room !== room) {
      if (d.room) spot.set(d.room, d.el.currentTime);
      d.gain.gain.cancelScheduledValues(0); d.gain.gain.value = 0; d.room = room; d.el.src = url; d.el.currentTime = spot.get(room) ?? COME_IN[room] ?? 0;   // a song goes on from where you left it
    }
    d.idleAt = Infinity; fade(d.gain, 1, FADE);
    if (!document.hidden) await d.el.play().catch(() => {});
  };

  const tap = () => {
    const c = ctx!, b = c.createBuffer(1, c.sampleRate * 0.03, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.004));
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 1400; g.gain.value = 0.07;
    s.connect(bp).connect(g).connect(master); s.start();
  };

  const wake = () => { if (!ctx || !on || document.hidden) return; void ctx.resume(); for (const d of decks) if (d.room && d.idleAt === Infinity) void d.el.play().catch(() => {}); };
  const rest = () => { for (const d of decks) d.el.pause(); void ctx?.suspend(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else wake(); });

  return {
    get on() { return on; },
    /** What is playing now (for tests). */
    get now() { return { room: decks[front]?.room ?? null, playing: decks.filter((d) => d.room && !d.el.paused).map((d) => d.room), at: +(decks[front]?.el.currentTime ?? 0).toFixed(1), gains: decks.map((d) => +d.gain.gain.value.toFixed(3)), volume: +(master?.gain.value ?? 0).toFixed(3), cut: Math.round(wall?.frequency.value ?? 0), stage: +(stage?.gain.value ?? 0).toFixed(3) }; },
    toggle() {
      if (!ctx) build();
      on = !on; fade(master, on ? VOLUME : 0, on ? 0.5 : 0.12);
      if (on) { wake(); if (want) void start(want); } else setTimeout(() => { if (!on) rest(); }, 700);
      return on;
    },
    /** Called every frame: whose song, how much of it you hear (1 = in the room), and which room comes next. */
    place(room: RoomId, clear: number, next?: RoomId) {
      const moved = room !== want; want = room; if (!on || !ctx || !SONGS[room]) return;
      if (Math.abs(clear - inside) > 0.04) {
        inside = clear; const t = ctx.currentTime;
        wall.frequency.setTargetAtTime(WALL * (CLEAR / WALL) ** clear, t, 0.45); stage.gain.setTargetAtTime(LEVEL * (0.35 + 0.65 * clear), t, 0.45);
      }
      const now = performance.now();
      if (moved || (decks[front].room !== room && now > failedAt + 8000)) { failedAt = moved ? failedAt : now; void start(room); }
      if (next && SONGS[next] && decks[front].room === room && !files.has(SONGS[next]!) && now > failedAt + 8000) void load(next).catch(() => { failedAt = performance.now(); });   // ready before you get there
      for (const d of decks) if (now > d.idleAt) { d.idleAt = Infinity; if (d !== decks[front]) { d.el.pause(); if (d.room) spot.set(d.room, d.el.currentTime); d.room = null; } }
    },
    /** The door you are walking up to. `side`: -1 left … 1 right. */
    door(side = 0, vol = 1) {
      const now = performance.now(); if (!on || !ctx || now < lastDoor + 900) return; lastDoor = now;
      void doorHit!.then((b) => {
        if (!b || !on || performance.now() > now + 250) return;   // late is worse than silent
        const s = ctx!.createBufferSource(), g = ctx!.createGain(), p = ctx!.createStereoPanner(); s.buffer = b; s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = 0.5 * vol; p.pan.value = Math.max(-0.5, Math.min(0.5, side * 0.5));
        s.connect(g).connect(p).connect(master); s.start(); s.onended = () => p.disconnect();
      });
    },
    setTyping(v: boolean) { typing = v; },
    tick(now: number) { if (!on || !typing || now < nextKey) return; tap(); nextKey = now + 60 + Math.random() * (Math.random() < 0.15 ? 380 : 110); },
  };
}
