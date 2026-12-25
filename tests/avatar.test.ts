import { existsSync, statSync } from 'node:fs';
import { MeshStandardMaterial, ShaderLib, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import raw from '../public/content.json';
import type { Content } from '../src/data/types';
import { VOICE } from '../src/data/voice';
import { buildAptActs } from '../src/apt/acts';
import { babble, FaceLife, type FaceInput } from '../src/apt/face';
import { edged, makeRim, skinMaterial } from '../src/apt/looks';
import { buildBones, Motion, type Bones, type MoveInput, type Play, type RigBones } from '../src/apt/motion';
import { named, showing } from '../src/apt/showing';
import { groupSkills, shownWork, uses } from '../src/apt/stack';
import { createVoice, mouthOf } from '../src/apt/voice';
import { pointPose, talkPose, wavePose } from '../src/workshop/guide';
import { hostModel } from './model';

let rig: RigBones;
beforeAll(async () => { rig = (await hostModel()).rig; }, 30_000);
const make = () => { const { root, map, rest } = buildBones(rig); return { root, b: map, m: new Motion(map, rest) }; };
const at = (b: Bones, n: string) => b[n].getWorldPosition(new Vector3());
const eye = new Vector3(0, 1.6, 3);
const run = (m: Motion, from: number, to: number, o: Partial<MoveInput>, pose = talkPose) => { for (let t = from; t < to; t += 1 / 60) m.update(pose(t), { t, dt: 1 / 60, talk: 1, eye, ...o }); };
/** How far (in metres) the line of his index finger misses the middle of the thing. */
const off = (b: Bones, k: 'l' | 'r', to: Vector3) => { const a = at(b, `${k}Idx`), d = at(b, `${k}Idx3`).sub(a).normalize(), way = to.clone().sub(a), along = way.dot(d); return along < 0 ? 9 : way.addScaledVector(d, -along).length(); };

describe('pointing', () => {
  it('points at the very thing: high, low, near, far and behind him', () => {
    for (const [x, y, z] of [[1.6, 1.7, 0.5], [-1.6, 1.2, 0.3], [-2.4, 2.5, -1.2], [0.9, 1.0, 0.9], [-0.7, 1.9, 0.5], [1.4, 1.5, -0.7]]) {
      const { root, b, m } = make(), aim = new Vector3(x, y, z); run(m, 0, 2, {}); run(m, 2, 3.4, { aim, show: 0 }); root.updateMatrixWorld(true);
      expect(off(b, x > 0 ? 'l' : 'r', aim), `${x} ${y} ${z}`).toBeLessThan(0.12);
    }
  });
  it('goes on to the next thing when there is one, and lowers his arm when there is nothing more', () => {
    const { root, b, m } = make(), first = new Vector3(-1.5, 1.9, 0.4), second = new Vector3(-1.4, 1.2, 0.4);
    run(m, 0, 1.6, { aim: first, show: 0 }); root.updateMatrixWorld(true); expect(off(b, 'r', first)).toBeLessThan(0.12);
    run(m, 1.6, 3.2, { aim: second, show: 1 }); root.updateMatrixWorld(true); expect(off(b, 'r', second)).toBeLessThan(0.12);
    run(m, 3.2, 12, { aim: null, show: -1, talk: 0 }); root.updateMatrixWorld(true); expect(at(b, 'rHand').y).toBeLessThan(1.35);
  });
  it('points calmly, without moving, when the visitor asked for less motion', () => {
    const { root, b, m } = make(), aim = new Vector3(1.5, 1.6, 0.4), seen = new Set<string>();
    for (let t = 0; t < 6; t += 1 / 30) { m.update(pointPose(t), { t, dt: 1 / 30, talk: 0, still: true, eye, aim, show: 0 }); root.updateMatrixWorld(true); if (t > 0.5) seen.add(at(b, 'lHand').toArray().map((v) => v.toFixed(3)).join()); }
    expect(seen.size).toBe(1); expect(off(b, 'l', aim)).toBeLessThan(0.12);
  });
});

describe('short gestures', () => {
  const ALL: Play[] = ['thumbs', 'heart', 'peace', 'shrug', 'laugh', 'cheer'];
  it('are all different, start at once, and leave him standing as before', () => {
    const shapes = ALL.map((name) => {
      const { root, b, m } = make(); run(m, 0, 2, { talk: 0 }); run(m, 2, 3.1, { talk: 0, play: { name, n: 1 } }); root.updateMatrixWorld(true);
      const p = ['lHand', 'rHand', 'rIdx3', 'rThumb3'].flatMap((n) => at(b, n).toArray()); run(m, 3.1, 7, { talk: 0, play: null }); root.updateMatrixWorld(true);
      for (const k of ['l', 'r']) { expect(at(b, `${k}Hand`).y, name).toBeLessThan(1.35); expect(Math.abs(at(b, `${k}Foot`).y - 0.075), name).toBeLessThan(0.006); } return p;
    });
    shapes.forEach((p, i) => shapes.slice(0, i).forEach((q, j) => expect(Math.hypot(...p.map((v, k) => v - q[k])), `${ALL[i]} ${ALL[j]}`).toBeGreaterThan(0.06)));
  });
  it('use the hand you can see', () => {
    for (const [hand, up, down] of [[-1, 'rHand', 'lHand'], [1, 'lHand', 'rHand']] as const) {
      const a = make(); run(a.m, 0, 1.6, { hand }, wavePose); a.root.updateMatrixWorld(true); expect(at(a.b, up).y).toBeGreaterThan(at(a.b, down).y + 0.3);
      const c = make(); run(c.m, 0, 2, { talk: 0, hand }); run(c.m, 2, 3.2, { talk: 0, hand, play: { name: 'peace', n: 1 } }); c.root.updateMatrixWorld(true); expect(at(c.b, up).y).toBeGreaterThan(at(c.b, down).y + 0.2);
    }
  });
});

describe('his face', () => {
  const live = (o: (t: number) => Partial<FaceInput>, secs = 60) => { const f = new FaceLife(), out: FaceLife['now'][] = []; for (let t = 0; t < secs; t += 1 / 60) out.push({ ...f.tick({ t, dt: 1 / 60, talk: 0, ...o(t) }) }); return out; };
  const span = (v: number[]) => [Math.min(...v), Math.max(...v)];
  it('keeps every shape within what was sculpted', () => {
    for (const run of [live(() => ({})), live(() => ({ talk: 1 })), live((t) => ({ joy: t % 4 < 2 ? 1 : 0, hover: t % 3 < 1, talk: t % 5 < 3 ? 1 : 0 })), live((t) => ({ voice: { open: Math.abs(Math.sin(t * 9)), round: 0.5, wide: 0.5 } }))])
      for (const s of run) for (const k of ['jaw', 'close', 'smile', 'round', 'raise', 'lid'] as const) { expect(s[k], k).toBeGreaterThanOrEqual(-1e-6); expect(s[k], k).toBeLessThanOrEqual(1.0001); }
  });
  it('blinks now and then, like people do, and his eyes never stand quite still', () => {
    const s = live(() => ({}), 60), blinks = s.filter((q, i) => i && q.lid > 0.6 && s[i - 1].lid <= 0.6).length; expect(blinks).toBeGreaterThan(8); expect(blinks).toBeLessThan(40);
    const [lo, hi] = span(s.map((q) => q.x)); expect(hi - lo).toBeGreaterThan(0.05); expect(hi - lo).toBeLessThan(0.6);
    let jumps = 0; s.forEach((q, i) => { if (i > 3 && Math.abs(q.x - s[i - 4].x) > 0.02) jumps++; }); expect(jumps).toBeGreaterThan(20);   // small and quick
  });
  it('raises his brows for the pointer, and beams when a secret is found', () => {
    expect(live(() => ({ hover: true }), 2).at(-1)!.raise).toBeGreaterThan(0.7); const happy = live(() => ({ joy: 1 }), 3).slice(120), joy = happy.at(-1)!;
    expect(joy.smile).toBeGreaterThan(0.9); expect(joy.close).toBeLessThan(0.1); expect(Math.min(...happy.map((q) => q.lid))).toBeLessThan(0.2); expect(live(() => ({}), 2).at(-1)!.raise).toBeLessThan(0.05);
  });
  it('moves his mouth while he talks and closes it between the words', () => {
    const j = live(() => ({ talk: 1 }), 20).map((q) => q.jaw); expect(span(j)[1]).toBeGreaterThan(0.4); expect(j.filter((v) => v < 0.05).length).toBeGreaterThan(60);
    for (let t = 0; t < 9; t += 0.01) { const m = babble(t, 1); expect(Math.min(m.open, m.round, m.wide, m.close)).toBeGreaterThanOrEqual(0); expect(babble(t, 0).open).toBe(0); }
  });
  it('shows one friendly face when the visitor asked for less motion', () => { expect(new Set(live(() => ({ still: true, talk: 1 }), 5).map((q) => JSON.stringify(q))).size).toBe(1); });
});

describe('his skin and clothes', () => {
  const shader = () => ({ uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader });
  it('still finds the places in three.js where the soft skin and the rim light go', () => {
    const s = shader(); skinMaterial(makeRim()).onBeforeCompile(s as never, null as never); expect(s.uniforms.uRim).toBeTruthy(); expect(s.vertexShader).toContain('vRest = position');
    for (const part of ['uniform vec3 uRim', 'outgoingLight += uRim', 'vec3 seeps', 'float hairs', 'roughnessFactor = mix(', 'float det']) expect(s.fragmentShader, part).toContain(part);
    const c = shader(); edged(new MeshStandardMaterial(), makeRim(), 'wool', 0.1).onBeforeCompile(c as never, null as never); expect(c.fragmentShader).toContain('outgoingLight += uRim');
  });
});

describe('what he shows', () => {
  const content = raw as unknown as Content, acts = buildAptActs(content), work = shownWork(content);
  const tiles = groupSkills(content.skills).flatMap((g) => g.tags).map((name) => ({ name, used: work.flatMap((p, i) => (uses(p, name) ? [i] : [])) })), links = ['link:a', 'link:b'];
  it('has something for every step of every stop', () => {
    acts.forEach((a, i) => a.steps.forEach((s, k) => { for (const upright of [false, true]) { const keys = showing(acts, i, k, { tiles, links, upright }); expect(keys.length, `${a.key} ${s.label}`).toBeGreaterThan(0); for (const q of keys) expect(q).toMatch(/^(name|pc|books|stack|cups|heat|repos|resume|experience|labscreen|(act|skill|row|project):\d+|link:.+)$/); } }));
    const rows = acts.findIndex((a) => a.key === 'coop'); expect(showing(acts, rows, 1, { tiles, links, upright: false })).toHaveLength(5);
  });
  it('goes through the projects in the order the wall lights them up', () => {
    const i = acts.findIndex((a) => a.key === 'skills'), keys = showing(acts, i, 0, { tiles, links, upright: false }), used = [...new Set(tiles.flatMap((t) => t.used))].sort((a, b) => a - b);
    expect(keys).toHaveLength(used.length); keys.forEach((k, n) => expect(tiles[+k.slice(6)].used).toContain(used[n]));
  });
  it('finds the tools a text names, as whole words', () => {
    const names = ['Java', 'JavaScript', 'Git', 'GitHub Actions', 'Node.js', 'C++', 'SQL'];
    expect(named('Node.js servers, and a lot of Java.', names)).toEqual([4, 0]); expect(named('JavaScript on GitHub Actions with PostgreSQL', names)).toEqual([1, 3]); expect(named('C++ first', names)).toEqual([5]); expect(named('', names)).toEqual([]);
  });
});

describe('his voice', () => {
  it('is off until there are recordings, and every recording has its file and its captions', () => {
    for (const [room, c] of Object.entries(VOICE)) {
      expect(existsSync(`public/voice/${c.file}`), `${room}: public/voice/${c.file}`).toBe(true); expect(statSync(`public/voice/${c.file}`).size, room).toBeLessThan(400 * 1024);
      expect(c.lines.length, room).toBeGreaterThan(0); c.lines.forEach(([t, words], i) => { expect(words.trim().length).toBeGreaterThan(0); expect(t).toBeGreaterThanOrEqual(i ? c.lines[i - 1][0] + 0.2 : 0); });
    }
  });
  /** The spectrum of a spoken vowel as the browser gives it: the overtones of the voice, louder at the resonances of the mouth. */
  const WIDTH = 48000 / 1024;
  const vowel = (resonances: number[], gain = 0, pitch = 120) => {
    const b = new Uint8Array(512);
    for (let h = 1; h < 60; h++) {
      const f = pitch * h, peaks = resonances.reduce((p, c, i) => p / Math.hypot(1 - (f / c) ** 2, (f * [90, 110, 160, 220][i]) / (c * c)), 1), dB = 20 * Math.log10(peaks / h) - 38 + gain, i = Math.round(f / WIDTH);
      for (const [d, less] of [[0, 0], [-1, 9], [1, 9]]) b[i + d] = Math.max(b[i + d], Math.min(255, Math.max(0, ((dB - less + 90) / 70) * 255)));
    }
    return b;
  };
  const A = [730, 1090, 2440, 3400], I = [270, 2290, 3010, 3600], U = [300, 870, 2240, 3300];
  it('opens the mouth for "a", spreads it for "i", rounds it for "u" and shuts it for silence', () => {
    for (const pitch of [110, 200]) for (const gain of [0, -10]) {   // a low and a high voice, normal and soft
      const [a, i, u] = [A, I, U].map((r) => mouthOf(vowel(r, gain, pitch), WIDTH)), text = `${pitch} Hz ${gain} dB`;
      expect(a.open, text).toBeGreaterThan(0.6); expect(a.open, text).toBeGreaterThan(Math.max(i.open, u.open) + 0.3); expect(i.wide, text).toBeGreaterThan(0.4); expect(i.wide, text).toBeGreaterThan(Math.max(a.wide, u.wide) + 0.3); expect(u.round, text).toBeGreaterThan(0.3); expect(u.round, text).toBeGreaterThan(Math.max(a.round, i.round) + 0.2);
      for (const m of [a, i, u]) for (const v of Object.values(m)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    }
    expect(mouthOf(new Uint8Array(512), WIDTH)).toEqual({ open: 0, round: 0, wide: 0 });
  });
  const stage = (clips = { gaming: { file: 'about.mp3', lines: [[0, 'One'], [1, 'Two']] as [number, string][] } }, ok = true) => {
    const log: string[] = [], said: string[] = []; let end = () => {}; const sound = { at: 0, width: WIDTH, hear: () => vowel(A), stop: () => log.push('stop') };
    const audio = { on: true, decode: async () => ({}) as AudioBuffer, speak: (_: AudioBuffer, done: () => void) => { log.push('play'); end = done; return sound; } };
    const v = createVoice(clips, audio, (t) => said.push(t), async (url) => { log.push(url); return { ok, status: ok ? 200 : 404, arrayBuffer: async () => new ArrayBuffer(8) } as Response; });
    return { v, audio, sound, log, said, finish: () => end() };
  };
  const soon = () => new Promise((r) => setTimeout(r, 5));
  it('loads a clip only when you walk to its room with the sound on, and plays it once with its captions', async () => {
    const s = stage(); s.audio.on = false; s.v.tick('gaming', 'gaming'); expect(s.log).toEqual([]);
    s.audio.on = true; s.v.tick('study', 'lab'); expect(s.log).toEqual([]);
    s.v.tick(null, 'gaming'); await soon(); expect(s.log).toEqual(['/voice/about.mp3']); s.v.tick('gaming', null, false); await soon(); expect(s.log).toHaveLength(1);
    s.v.tick('gaming', null); await soon(); expect(s.log).toEqual(['/voice/about.mp3', 'play']); expect(s.v.tick('gaming', null)!.open).toBeGreaterThan(0.5); s.sound.at = 1.2; s.v.tick('gaming', null); expect(s.said).toEqual(['One', 'Two']);
    s.finish(); expect(s.v.speaking).toBe(false); expect(s.said.at(-1)).toBe(''); s.v.tick('gaming', null); await soon(); expect(s.log.filter((l) => l === 'play')).toHaveLength(1);
  });
  it('stops when you leave the room or switch the sound off', async () => {
    for (const how of ['leave', 'mute']) { const s = stage(); s.v.tick('gaming', null); await soon(); s.v.tick('gaming', null); expect(s.v.speaking).toBe(true); expect(s.said).toEqual(['One']); if (how === 'mute') s.audio.on = false; expect(s.v.tick(how === 'leave' ? null : 'gaming', null)).toBeNull(); expect(s.v.speaking).toBe(false); expect(s.log.at(-1)).toBe('stop'); expect(s.said.at(-1)).toBe(''); }
  });
  it('stays quiet when a file is missing', async () => { const s = stage(undefined, false); s.v.tick('gaming', null); await soon(); expect(s.v.speaking).toBe(false); expect(s.said).toEqual([]); });
});
