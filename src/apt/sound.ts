import type { RoomId } from './layout';

/**
 * Sound for the tour: one soft lo-fi song per room, a wooden door, and key taps while he types.
 * On by default, but most browsers allow no sound before the visitor's first click, tap or key (see hear.ts); until then nothing plays and nothing is downloaded. Songs: see public/music/README.md.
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

/** A warm two-note house chime, "ding-dong": struck metal bars (their overtones die first) in a small hallway. Returns its length in seconds. */
export function chime(c: BaseAudioContext, to: AudioNode, at: number): number {
  const warm = c.createBiquadFilter(), echo = c.createDelay(0.2), back = c.createGain(); warm.type = 'lowpass'; warm.frequency.value = 4200; warm.Q.value = 0.3;
  echo.delayTime.value = 0.071; back.gain.value = 0.22; warm.connect(to); warm.connect(echo); echo.connect(back); back.connect(echo); back.connect(to);
  for (const [note, late, loud] of [[659.26, 0, 1], [523.25, 0.55, 0.92]]) for (const [over, part, long] of [[1, 0.200, 1.9], [2.003, 0.034, 1.1], [2.76, 0.040, 0.55], [5.40, 0.012, 0.20]]) {
    const o = c.createOscillator(), g = c.createGain(), t = at + late; o.frequency.value = note * over;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(part * loud, t + 0.006); g.gain.setTargetAtTime(0, t + 0.006, long / 4.5);
    o.connect(g).connect(warm); o.start(t); o.stop(t + long + 0.4);
  }
  return 3;
}

/** What the visitor wants to hear: on by default, off when they said so before (as long as the given storage remembers it) or asked their browser to save data. */
export function soundWish(store: Pick<Storage, 'getItem' | 'setItem'> | null, saveData = false) {
  const KEY = 'tour-sound'; let said: string | null = null; try { said = store?.getItem(KEY) ?? null; } catch { /* storage is blocked */ }
  let on = said ? said !== 'off' : !saveData;
  return {
    get on() { return on; },
    /** They turned it off themselves: then the doorbell keeps quiet too. */
    get silenced() { return said === 'off'; },
    flip() { on = !on; said = on ? 'on' : 'off'; try { store?.setItem(KEY, said); } catch { /* not remembered */ } return on; },
  };
}

export function createTourSound() {
  let ctx: AudioContext | null = null, master: GainNode, wall: BiquadFilterNode, stage: GainNode, back: GainNode;
  let decks: Deck[] = [], front = 0;
  let on = false, typing = false, nextKey = 0, lastDoor = -1e9, doorHit: Promise<AudioBuffer | null> | null = null;
  let want: RoomId | null = null, inside = 1, failedAt = -1e9;
  let bell: AudioContext | null = null, ringing: GainNode | null = null, rings = 0;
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

  const build = (given?: AudioContext) => {
    const c = given ?? new AudioContext(); ctx = c;
    master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
    stage = c.createGain(); stage.gain.value = LEVEL; wall = c.createBiquadFilter(); wall.type = 'lowpass'; wall.Q.value = 0.1; wall.frequency.value = CLEAR;
    back = c.createGain(); wall.connect(stage).connect(back).connect(master);   // `back`: the music steps back while he talks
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

  /** `late`: seconds from now. */
  const tap = (late = 0, to: AudioNode = master) => {
    const c = ctx!, b = c.createBuffer(1, c.sampleRate * 0.03, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.004));
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 1400; g.gain.value = 0.07;
    s.connect(bp).connect(g).connect(to); s.start(c.currentTime + late);
  };

  const wake = () => { if (!ctx || !on || document.hidden) return; void ctx.resume(); for (const d of decks) if (d.room && d.idleAt === Infinity) void d.el.play().catch(() => {}); };
  const rest = () => { for (const d of decks) d.el.pause(); void ctx?.suspend(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else wake(); });

  return {
    get on() { return on; },
    /** What is playing now (for tests). */
    get now() { return { rings, bell: bell?.state ?? null, room: decks[front]?.room ?? null, playing: decks.filter((d) => d.room && !d.el.paused).map((d) => d.room), at: +(decks[front]?.el.currentTime ?? 0).toFixed(1), gains: decks.map((d) => +d.gain.gain.value.toFixed(3)), volume: +(master?.gain.value ?? 0).toFixed(3), cut: Math.round(wall?.frequency.value ?? 0), stage: +(stage?.gain.value ?? 0).toFixed(3) }; },
    /** `given`: a player that is running already. Starting one takes a third of a second, so it is not done twice. */
    toggle(given?: AudioContext) {
      if (!ctx) build(given);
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
    /** The doorbell was pressed. It rings even when the music is not on yet: that press asks for it. */
    ring() {
      bell ??= new AudioContext(); const c = bell, t = c.currentTime + 0.01; void c.resume();
      ringing?.gain.setTargetAtTime(0, t, 0.05);   // pressed again: the last ring makes room
      const g = c.createGain(); g.gain.value = VOLUME; g.connect(c.destination); ringing = g; rings++;
      const long = chime(c, g, t); setTimeout(() => { g.disconnect(); if (ringing === g) { ringing = null; void c.suspend(); } }, long * 1000 + 300);
    },
    decode: (data: ArrayBuffer): Promise<AudioBuffer> => (ctx ? ctx.decodeAudioData(data) : Promise.reject(new Error('no sound yet'))),
    /** Plays a recording of his voice (voice.ts), with the music further back. Null while the sound is off. */
    speak(clip: AudioBuffer, done: () => void) {
      if (!on || !ctx) return null;
      const c = ctx, s = c.createBufferSource(), look = c.createAnalyser(), level = c.createGain(), t0 = c.currentTime + 0.05, bands = new Uint8Array(512); let over = false;
      // Every recording equally loud, however far away the microphone was: measured without the pauses.
      const d = clip.getChannelData(0); let sum = 0, n = 1; for (let i = 0; i < d.length; i += 7) { const p = d[i] * d[i]; if (p > 1e-4) { sum += p; n++; } } level.gain.value = Math.max(0.4, Math.min(4, 0.16 / Math.sqrt(sum / n || 1)));
      look.fftSize = 1024; look.smoothingTimeConstant = 0.4; look.minDecibels = -90; look.maxDecibels = -20;
      const stop = () => { if (over) return; over = true; s.onended = null; try { s.stop(); } catch { /* it had not begun */ } s.disconnect(); level.disconnect(); look.disconnect(); fade(back, 1, 0.5); done(); };
      s.buffer = clip; s.connect(level).connect(look).connect(master); s.onended = stop; fade(back, 0.3, 0.25); s.start(t0);
      return { get at() { return c.currentTime - t0; }, width: c.sampleRate / look.fftSize, hear() { look.getByteFrequencyData(bands); return bands; }, stop };
    },
    /** The simulated outage: the power going down or coming back, and a slow, soft warning in between. The music steps back until it is over. */
    outage(kind: 'down' | 'warn' | 'up') {
      if (!on || !ctx) return;
      const c = ctx, t = c.currentTime + 0.01, note = (type: OscillatorType, from: number, to: number, late: number, long: number, loud: number) => {
        const o = c.createOscillator(), g = c.createGain(), s = t + late; o.type = type; o.frequency.setValueAtTime(from, s); o.frequency.exponentialRampToValueAtTime(to, s + long * 0.8);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(loud, s + 0.05); g.gain.setTargetAtTime(0, s + long * 0.45, long / 5); o.connect(g).connect(master); o.start(s); o.stop(s + long + 0.3); o.onended = () => g.disconnect();
      };
      if (kind === 'down') { fade(back, 0.22, 0.25); note('triangle', 210, 42, 0, 1.3, 0.26); tap(0); }
      else if (kind === 'warn') { note('sine', 330, 328, 0, 0.7, 0.05); note('sine', 277, 275, 0.45, 0.9, 0.05); }
      else { fade(back, 1, 0.8); note('triangle', 62, 190, 0, 0.9, 0.2); [392, 523.25, 659.26].forEach((f, i) => note('sine', f, f, 0.35 + i * 0.13, 0.9, 0.055)); }
    },
    /** A light switch tips over. */
    flick() { if (!on || !ctx) return; const g = ctx.createGain(); g.gain.value = 2.2; g.connect(master); tap(0, g); tap(0.045, g); setTimeout(() => g.disconnect(), 400); },
    setTyping(v: boolean) { typing = v; },
    /** Keys for the opening film, planned ahead so a busy page can't make them stumble. Returns how to stop them. */
    type(ms: number): () => void {
      if (!on || !ctx) return () => {};
      const g = ctx.createGain(); g.gain.value = 1.5; g.connect(master);
      for (let t = 0.02; t < ms / 1000; t += 0.055 + Math.random() * (Math.random() < 0.12 ? 0.2 : 0.075)) tap(t, g);
      return () => g.gain.setTargetAtTime(0, ctx!.currentTime, 0.02);
    },
    tick(now: number) { if (!on || !typing || now < nextKey) return; tap(); nextKey = now + 60 + Math.random() * (Math.random() < 0.15 ? 380 : 110); },
  };
}
