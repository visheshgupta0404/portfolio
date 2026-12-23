import { existsSync, readFileSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROOMS } from '../src/apt/layout';
import { createTourSound, SONGS, songFor, soundWish } from '../src/apt/sound';

describe('tour sound', () => {
  it('has one small song file for every room you stop in, each different', () => {
    const rooms = ROOMS.filter((r) => r.id !== 'hall').map((r) => r.id);
    for (const id of rooms) { const f = `public/music/${SONGS[id]}.mp3`; expect(existsSync(f), id).toBe(true); expect(statSync(f).size).toBeLessThan(2_000_000); }
    expect(new Set(Object.values(SONGS)).size).toBe(rooms.length);
    expect(statSync('public/music/door.mp3').size).toBeLessThan(40_000);
  });
  it('keeps the old song until the next door opens, then hands over once', () => {
    expect(songFor('gaming', 'study', 'gaming', false, false)).toEqual({ room: 'gaming', inside: 1 });
    expect(songFor('gaming', 'study', 'gaming', false, true)).toEqual({ room: 'study', inside: 0.35 });
    expect(songFor('gaming', 'study', 'study', false, false)).toEqual({ room: 'study', inside: 1 });
    expect(songFor('trophy', 'server', 'hall', false, false)).toEqual({ room: 'trophy', inside: 0.35 });
    expect(songFor('trophy', 'server', 'server', true, false)).toEqual({ room: 'server', inside: 1 });
  });
  it('is allowed by the page rules: own files only, played from memory', () => {
    expect(readFileSync('public/_headers', 'utf8')).toMatch(/media-src 'self' blob:;/);
  });
  it('is on by default, remembers "off", and respects saving data and blocked storage', () => {
    const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    const a = soundWish(store); expect([a.on, a.silenced]).toEqual([true, false]);
    expect(a.flip()).toBe(false); expect(a.silenced).toBe(true); const again = soundWish(store); expect([again.on, again.silenced]).toEqual([false, true]);
    again.flip(); expect([soundWish(store).on, again.silenced]).toEqual([true, false]);
    expect([soundWish(null, true).on, soundWish(null, true).silenced]).toEqual([false, false]);
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } }; const b = soundWish(blocked); expect(b.on).toBe(true); expect(b.flip()).toBe(false);
  });
  describe('doorbell', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
    const setup = () => {
      vi.useFakeTimers();
      const node = (): unknown => new Proxy(() => {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : node()), set: () => true, apply: () => node() });
      const made: string[] = []; class Ctx { currentTime = 0; state = 'running'; destination = node(); constructor() { made.push('ctx'); return new Proxy(this, { get: (t, k) => (k in t ? (t as never)[k] : node()) }); } }
      vi.stubGlobal('AudioContext', Ctx); vi.stubGlobal('document', { hidden: false, addEventListener: () => {} }); vi.stubGlobal('Audio', class { play() { return Promise.resolve(); } pause() {} });
      const get = vi.fn(() => Promise.reject(new Error('offline'))); vi.stubGlobal('fetch', get);
      return { s: createTourSound(), get, made };
    };
    it('rings on a press before the music is on, without starting music or downloading anything', () => {
      const { s, get, made } = setup(); expect(made).toEqual([]);   // nothing until someone presses
      s.ring(); s.ring(); expect(s.now.rings).toBe(2); expect(made).toEqual(['ctx']); expect(s.on).toBe(false); expect(get).not.toHaveBeenCalled();
    });
  });
});
