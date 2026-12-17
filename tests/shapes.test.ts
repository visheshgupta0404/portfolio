import { describe, expect, it } from 'vitest';
import { MODES, mulberry32 } from '../src/particles/shapes/core';
import { bars, cloud, library } from '../src/particles/shapes/library';
import { safeColor, safeUrl } from '../src/data/source';

const N = 3000;
const ctx = () => ({ n: N, color: '#7cc4ff', rng: mulberry32(1) });

describe('shape generators', () => {
  const all = { ...library, cloud, bars: (c: ReturnType<typeof ctx>) => bars(c, [3, 9, 1, 12]) };
  for (const [name, gen] of Object.entries(all)) {
    it(`${name}: right sizes, finite, in bounds, valid colours and mode`, () => {
      const s = gen(ctx());
      expect(s.pos.length).toBe(N * 3);
      expect(s.col.length).toBe(N * 3);
      expect(s.meta.length).toBe(N);
      expect(MODES).toContain(s.mode);
      const limit = name === 'cloud' ? 14 : 3;
      for (const v of s.pos) { expect(Number.isFinite(v)).toBe(true); expect(Math.abs(v)).toBeLessThan(limit); }
      for (const v of s.col) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      for (const v of s.meta) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    });
  }

  it('is deterministic for the same seed', () => {
    expect(library.radar(ctx()).pos).toEqual(library.radar(ctx()).pos);
  });

  it('bars handles empty and zero data', () => {
    expect(() => bars(ctx(), [])).not.toThrow();
    expect(() => bars(ctx(), [0, 0])).not.toThrow();
  });
});

describe('content safety', () => {
  it('only allows https, mailto and same-site links', () => {
    expect(safeUrl('https://github.com/x')).toBe('https://github.com/x');
    expect(safeUrl('mailto:a@b.com')).toBe('mailto:a@b.com');
    expect(safeUrl('/resume.pdf')).toBe('/resume.pdf');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('//evil.com')).toBeNull();
    expect(safeUrl('http://insecure.com')).toBeNull();
    expect(safeUrl('')).toBeNull();
  });
  it('only allows hex colours', () => {
    expect(safeColor('#aabbcc', '#000000')).toBe('#aabbcc');
    expect(safeColor('red;background:url(x)', '#000000')).toBe('#000000');
  });
});
