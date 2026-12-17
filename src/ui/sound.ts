import { track } from './track';

/**
 * Ambient sound, generated live with Web Audio (no audio files, nothing to license).
 * Off by default; only starts after the visitor presses the button. The level drives the particles.
 */
export function setupSound(onLevel: (v: number) => void) {
  const btn = document.querySelector<HTMLButtonElement>('.sound-btn');
  if (!btn || !('AudioContext' in window)) { btn?.remove(); return; }
  let ctx: AudioContext | null = null;
  let master: GainNode, analyser: AnalyserNode, data: Uint8Array<ArrayBuffer>;
  let on = false, raf = 0, chordTimer = 0;

  const CHORDS = [[220, 277.18, 329.63, 415.3], [196, 246.94, 293.66, 369.99], [174.61, 220, 261.63, 329.63], [207.65, 261.63, 311.13, 392]];

  const build = () => {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 500;
    lfo.connect(lfoGain).connect(filter.frequency); lfo.start();
    // Simple echo for space.
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.85;
    data = new Uint8Array(analyser.frequencyBinCount);
    filter.connect(master); filter.connect(delay); delay.connect(master);
    master.connect(analyser).connect(ctx.destination);

    const voices = CHORDS[0].map((f, i) => {
      const o = ctx!.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f / 2;
      o.detune.value = (i - 1.5) * 6;
      const g = ctx!.createGain(); g.gain.value = 0.06;
      o.connect(g).connect(filter); o.start();
      return o;
    });
    let c = 0;
    const next = () => {
      c = (c + 1) % CHORDS.length;
      const t = ctx!.currentTime;
      voices.forEach((o, i) => o.frequency.setTargetAtTime(CHORDS[c][i] / 2, t, 1.6));
    };
    chordTimer = window.setInterval(next, 9000);
  };

  const loop = () => {
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < 24; i++) sum += data[i];
    onLevel(Math.min(1, (sum / 24 / 255) * 1.8));
    raf = requestAnimationFrame(loop);
  };

  const set = async (v: boolean) => {
    on = v;
    if (on && !ctx) build();
    if (!ctx) return;
    if (on) { await ctx.resume(); master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8); cancelAnimationFrame(raf); loop(); track('sound'); }
    else {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      cancelAnimationFrame(raf); onLevel(0);
      window.setTimeout(() => { if (!on) void ctx?.suspend(); }, 1200);
    }
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Turn ambient sound off' : 'Turn ambient sound on');
    btn.classList.toggle('on', on);
  };
  btn.addEventListener('click', () => void set(!on));
  document.addEventListener('visibilitychange', () => { if (document.hidden && on) void ctx?.suspend(); else if (on) void ctx?.resume(); });
  window.addEventListener('pagehide', () => { clearInterval(chordTimer); });
  return { toggle: () => void set(!on) };
}
