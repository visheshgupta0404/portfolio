import { describe, expect, it } from 'vitest';
import { Extras, fullDensity, Pace } from '../src/apt/picture';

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
  it('gets smaller at rest only on a phone, and only when that makes it faster', () => {
    /** `seconds` at rest on a device whose frames take `ms`, of which the part `card` depends on how many points are drawn. */
    const rest = (p: Pace, seconds: number, ms: number, card: number) => { let least = 1; for (let t = 0; t < seconds * 1000;) { const f = ms * (1 - card + card * p.scale ** 2); p.next(f, false); t += f; least = Math.min(least, p.scale); } return least; };
    const computer = new Pace(); expect(rest(computer, 20, 45, 0.9)).toBe(1);
    const weakCard = new Pace(true); rest(weakCard, 20, 45, 0.9); expect(weakCard.scale).toBeCloseTo(0.7, 1);
    rest(weakCard, 60, 16, 0.5); expect(weakCard.scale).toBeGreaterThan(0.85);   // it was only slow for a while
    const weakProcessor = new Pace(true); expect(rest(weakProcessor, 20, 45, 0.05)).toBeCloseTo(0.9, 1); expect(weakProcessor.scale).toBe(1);
    const good = new Pace(true); expect(rest(good, 20, 17, 0.9)).toBe(1);
  });
});

describe('a slow device loses extras, never sharpness', () => {
  const run = (x: Extras, fps: number, seconds: number) => { for (let i = 0; i < fps * seconds; i++) x.next(1000 / fps); return x.now.name; };
  it('keeps the glow on a computer as long as it can', () => {
    const x = new Extras(false); expect(run(x, 60, 10)).toBe('high'); expect(run(x, 40, 10)).toBe('medium'); expect(x.now.glow).toBe(true); expect(run(x, 20, 10)).toBe('low');
  });
  it('puts smoothness first on a phone', () => {
    const x = new Extras(true); expect(x.now.name).toBe('medium'); expect(run(x, 50, 10)).toBe('medium'); expect(run(x, 32, 10)).toBe('low');
  });
  it('tries again once after a slow moment, but does not go back and forth', () => {
    const x = new Extras(true); run(x, 30, 7); expect(run(x, 60, 13)).toBe('medium'); expect(run(x, 30, 7)).toBe('low'); expect(run(x, 60, 60)).toBe('low');
  });
});
