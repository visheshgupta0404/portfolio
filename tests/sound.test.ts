import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOMS } from '../src/apt/layout';
import { SONGS, songFor } from '../src/apt/sound';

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
});
