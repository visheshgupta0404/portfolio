import { describe, expect, it } from 'vitest';
import { BoxGeometry, Mesh } from 'three';
import raw from '../public/content.json';
import type { Content } from '../src/data/types';
import { today } from '../src/data/words';
import { menuRow } from '../src/game/screens';
import { buildAptActs, keyOf } from '../src/apt/acts';
import { DOORS, doorPoints, roomAt } from '../src/apt/layout';
import { legAt } from '../src/apt/route';
import { CHEAT, SECRETS, createSecrets } from '../src/apt/secrets';
import { SKY, skyAt } from '../src/apt/sky';
import { cornersOf, hintsFor } from '../src/apt/spots';
import { shownWork } from '../src/apt/stack';
import { AT_DOOR, COMES_FROM, HELLO, LIGHT, OPENS, TURNS, Welcome } from '../src/apt/welcome';

const content = raw as unknown as Content, acts = buildAptActs(content);

describe('the sky in the About me room', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  it('changes slowly all day long, and midnight joins up with midnight', () => {
    for (let m = 0; m < 24 * 60; m += 5) {
      const a = skyAt(m / 60), b = skyAt((m + 5) / 60);
      for (const n of ['top', 'bottom', 'sun'] as const) { expect(a[n]).toMatch(/^#[0-9a-f]{6}$/); rgb(a[n]).forEach((v, i) => expect(Math.abs(v - rgb(b[n])[i])).toBeLessThan(24)); }
      for (const n of ['si', 'hemi', 'sunVis', 'moon', 'city'] as const) expect(Math.abs(a[n] - b[n])).toBeLessThan(0.2);
    }
    expect(skyAt(24)).toEqual(skyAt(0)); expect(skyAt(-1)).toEqual(skyAt(23));
  });
  it('is dark at night, light at noon and orange in the evening', () => {
    expect(skyAt(0)).toEqual(SKY.midnight); expect(skyAt(12).city).toBeLessThan(0.1); expect(skyAt(12).hemi).toBeGreaterThan(skyAt(23).hemi);
    const [r, , b] = rgb(skyAt(17.6).bottom); expect(r).toBeGreaterThan(b + 100);
  });
});

describe('secrets', () => {
  const box = (start: string | null = null) => { let v = start; return { getItem: () => v, setItem: (_k: string, x: string) => { v = x; }, get v() { return v; } }; };
  it('counts each one once and remembers it for this visit', () => {
    const store = box(), a = createSecrets(store);
    expect(a.add('Cat Whisperer')).toBe(true); expect(a.add('Cat Whisperer')).toBe(false); expect(a.add('something else')).toBe(false);
    const b = createSecrets(store); expect([...b.found]).toEqual(['Cat Whisperer']); expect(b.all).toBe(false);
    for (const s of SECRETS) b.add(s.name); expect(b.all).toBe(true); expect(b.found.size).toBe(3);
  });
  it('does not mind a blocked or spoiled store', () => {
    for (const v of ['nonsense', '{"a":1}', '["made up"]', '42']) expect(createSecrets(box(v)).found.size).toBe(0);
    const blocked = createSecrets({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } }); expect(blocked.add('Konami Kid')).toBe(true); expect(blocked.found.size).toBe(1);
    expect(createSecrets(null).add('Konami Kid')).toBe(true);
  });
  it('tells people without arrow keys what to type', () => { expect(SECRETS.some((s) => s.riddle.includes(CHEAT))).toBe(true); });
});

describe('recruiter mode', () => {
  const legs = [{ s: 9 }, { s: 10 }, { s: 9 }, { s: 9 }, { s: 8 }];
  it('takes 45 seconds and passes every part in order', () => {
    expect(legs.reduce((n, l) => n + l.s, 0)).toBe(45);
    expect(legAt(legs, 0)).toEqual({ i: 0, k: 0 }); expect(legAt(legs, 9)!.i).toBe(1); expect(legAt(legs, 44.9)!.i).toBe(4); expect(legAt(legs, 45)).toBeNull();
    let last = 0; for (let t = 0; t < 45; t += 0.1) { const q = legAt(legs, t)!; expect(q.i - last).toBeLessThanOrEqual(1); expect(q.k).toBeGreaterThanOrEqual(0); expect(q.k).toBeLessThan(1); last = q.i; }
  });
});

describe('the doorbell', () => {
  it('light, door, hello, then he turns to go: in this order, and he says hello once', () => {
    expect(LIGHT).toBeLessThan(OPENS); expect(OPENS).toBeLessThan(HELLO); expect(HELLO).toBeLessThan(TURNS);
    const w = new Welcome(); expect(w.on).toBe(false); expect(w.ring()).toBe(true); expect(w.ring()).toBe(false);
    let hello = 0; for (let t = 0; t < 5; t += 1 / 60) { if (w.tick(1 / 60, true)) { hello++; expect(w.t).toBeGreaterThanOrEqual(HELLO); expect(w.open).toBe(true); } }
    expect(hello).toBe(1); expect(w.light).toBe(1); w.end(); expect(w.on).toBe(false); expect(w.open).toBe(false); expect(w.light).toBe(0);
  });
  it('waits behind the shut door until he can be seen, but not for ever', () => {
    const w = new Welcome(); w.ring(); let t = 0; while (!w.open && t < 20) { w.tick(1 / 30, false); t += 1 / 30; }
    expect(t).toBeGreaterThan(OPENS + 3.5); expect(t).toBeLessThan(OPENS + 4.5);
    w.end(); w.ring(); for (let i = 0; i < 60; i++) w.tick(1 / 30, false); expect(w.open).toBe(false); for (let i = 0; i < 4; i++) w.tick(1 / 30, true); expect(w.open).toBe(true);
  });
  it('leads you down the hallway and through the door, not through a wall', () => {
    const w = new Welcome(), stand = acts[0].at, m = doorPoints(DOORS.find((d) => [d.a, d.b].includes('gaming') && [d.a, d.b].includes('hall'))!).mid; w.ring();
    expect(roomAt(COMES_FROM.x, COMES_FROM.z)).toBe('hall'); expect(w.target(COMES_FROM.x, COMES_FROM.z, stand)).toEqual([AT_DOOR.x, AT_DOOR.z]);
    w.lead(); let x = AT_DOOR.x, z = AT_DOOR.z, room = 'hall';
    for (let i = 0; i < 4000 && Math.hypot(stand[0] - x, stand[1] - z) > 0.02; i++) {
      const [gx, gz] = w.target(x, z, stand), d = Math.hypot(gx - x, gz - z), k = Math.min(1, 0.01 / d); x += (gx - x) * k; z += (gz - z) * k;
      const now = roomAt(x, z); if (now && now !== room) { expect(`${room}>${now}`).toBe('hall>gaming'); expect(Math.hypot(x - m[0], z - m[1])).toBeLessThan(0.35); room = now; }
    }
    expect(room).toBe('gaming'); expect(Math.hypot(stand[0] - x, stand[1] - z)).toBeLessThan(0.03);
  });
});

describe('what a room points out', () => {
  it('is one or two things per stop, each with a short label, and never a secret', () => {
    for (const a of acts) { const h = hintsFor(a.key); expect(h.length).toBeLessThanOrEqual(2); for (const [key, label] of h) { expect(label.length).toBeLessThan(24); expect(key).not.toMatch(/cat|fridge/); } }
    for (const key of ['prologue', 'skills', 'project:0', 'experience', 'coop', 'live', 'player2']) expect(hintsFor(key).length).toBeGreaterThan(0);
  });
  it('gets a frame of the right size, also when the thing is turned', () => {
    const m = new Mesh(new BoxGeometry(2, 1, 0.1)); m.position.set(3, 1, -2); m.rotation.y = 0.7; const c = cornersOf(m);
    expect(c).toHaveLength(8); expect(c[0].distanceTo(c[1])).toBeCloseTo(2); expect(c[0].distanceTo(c[2])).toBeCloseTo(1); expect(c[0].distanceTo(c[4])).toBeCloseTo(0.1);
  });
});

describe('the start screen', () => {
  it('knows which line the pointer is on', () => {
    const v = (y: number) => 1 - y / 576;
    expect([395, 453, 511].map((y) => menuRow(0.5, v(y - 15)))).toEqual([0, 1, 2]);
    expect(menuRow(0.5, v(200))).toBe(-1); expect(menuRow(0.5, v(560))).toBe(-1); expect(menuRow(0.1, v(395))).toBe(-1);
  });
});

describe('the tech stack', () => {
  const study = acts.find((a) => a.key === 'skills')!;
  it('is on the wall once; the panel says where it was used, and every name leads to a stop', () => {
    const pairs = study.steps.flatMap((s) => s.blocks).flatMap((b) => (b.t === 'pairs' ? b.items : [])); expect(pairs).toHaveLength(shownWork(content).length);
    for (const p of pairs) expect(acts.some((a) => a.key === p.to)).toBe(true);
    for (const w of shownWork(content)) expect(acts.find((a) => a.key === keyOf(content, w))!.title).toContain(w.title);
    expect(study.steps.flatMap((s) => s.blocks).some((b) => b.t === 'groups')).toBe(false);
  });
  it('is still complete in the text version', () => { for (const g of content.skills) expect(study.spoken).toContain(typeof g === 'string' ? g : (g as { name: string }).name); });
});

it('writes the day it is where the visitor is', () => { expect(today(new Date(2026, 11, 25, 0, 5))).toBe('December 25, 2026'); expect(today(new Date(2027, 0, 1, 23, 55))).toBe('January 1, 2027'); });
