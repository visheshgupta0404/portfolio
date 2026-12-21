/**
 * Room sound made live with Web Audio (no audio files): a soft lo-fi pad, vinyl crackle,
 * and keyboard clicks while the guide is typing. Off until the visitor turns it on.
 */
export function createAudio() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let typing = false, on = false, nextKey = 0;

  const build = () => {
    const c = new AudioContext();
    ctx = c;
    master = c.createGain(); master.gain.value = 0; master.connect(c.destination);

    // pad: two detuned chords through a slow-moving low-pass filter
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(master);
    const lfo = c.createOscillator(); lfo.frequency.value = 0.05;
    const lfoG = c.createGain(); lfoG.gain.value = 260; lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    const chords = [[110, 164.81, 207.65, 246.94], [98, 146.83, 185, 220]];
    const oscs = chords[0].map((f, i) => {
      const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 7;
      const gg = c.createGain(); gg.gain.value = 0.045; o.connect(gg).connect(lp); o.start(); return o;
    });
    let k = 0;
    setInterval(() => { k = 1 - k; chords[k].forEach((f, i) => oscs[i].frequency.setTargetAtTime(f, c.currentTime, 1.4)); }, 8000);

    // vinyl crackle: sparse clicks in a looping noise buffer
    const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.012 + (Math.random() < 0.0004 ? (Math.random() - 0.5) * 0.5 : 0);
    const noise = c.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    noise.connect(hp).connect(master); noise.start();
  };

  const click = () => {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const b = ctx.createBuffer(1, ctx.sampleRate * 0.03, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.004));
    const s = ctx.createBufferSource(); s.buffer = b;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200 + Math.random() * 1800;
    const gg = ctx.createGain(); gg.gain.value = 0.35;
    s.connect(bp).connect(gg).connect(master); s.start(t);
  };

  return {
    get on() { return on; },
    toggle() {
      if (!ctx) build();
      on = !on;
      void ctx!.resume();
      master!.gain.setTargetAtTime(on ? 0.6 : 0, ctx!.currentTime, 0.4);
      return on;
    },
    setTyping(v: boolean) { typing = v; },
    tick(now: number) {
      if (!on || !typing || now < nextKey) return;
      click();
      nextKey = now + 60 + Math.random() * (Math.random() < 0.15 ? 380 : 110);
    },
  };
}
