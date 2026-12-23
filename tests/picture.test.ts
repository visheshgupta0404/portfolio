import { describe, expect, it } from 'vitest';
import { fullDensity, Pace } from '../src/apt/picture';

describe('the picture stays sharp', () => {
  it('draws every point of a full HD screen, whatever the Windows scaling', () => {
    for (const k of [1, 1.25, 1.5]) expect(fullDensity(1920 / k, 1080 / k, k, false) * (1920 / k)).toBeGreaterThanOrEqual(1919.9);
  });
  it('keeps huge screens and phones within what they can carry', () => {
    const d = fullDensity(1920, 1080, 2, false); expect(1920 * 1080 * d * d).toBeLessThanOrEqual(3.75e6); expect(fullDensity(3840, 2160, 1, false)).toBe(1);
    const p = fullDensity(412, 915, 3.5, true); expect(p).toBeLessThanOrEqual(2.5); expect(p).toBeGreaterThan(2);
  });
  it('is always full size at rest, and only eases down in a slow move', () => {
    const p = new Pace(); let k = 1;
    for (let i = 0; i < 60; i++) k = p.next(60, false); expect(k).toBe(1);
    let last = 1, step = 0; for (let i = 0; i < 90; i++) { k = p.next(60, true); step = Math.max(step, Math.abs(k - last)); last = k; }
    expect(k).toBeLessThan(1); expect(k).toBeGreaterThanOrEqual(0.8); expect(step).toBeLessThan(0.2);
    for (let i = 0; i < 60; i++) k = p.next(16, false); expect(k).toBe(1);
  });
});
