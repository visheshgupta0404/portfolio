import { describe, expect, it } from 'vitest';
import { comeBack, leaveFrom } from '../src/apt/recover';

const shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage; };

describe('coming back after the graphics card dropped out', () => {
  it('goes back to the same step, once', () => {
    const s = shelf(); expect(leaveFrom('skills', 1, 1000, s)).toBe(true);
    expect(comeBack(9000, s)).toMatchObject({ key: 'skills', step: 1 }); expect(comeBack(9500, s)).toBeNull();
  });
  it('gives up when it happens again right away', () => {
    const s = shelf(); leaveFrom('skills', 1, 1000, s); comeBack(9000, s); expect(leaveFrom('skills', 1, 20_000, s)).toBe(false);
  });
  it('tries again when it happens much later', () => {
    const s = shelf(); leaveFrom('skills', 1, 1000, s); comeBack(9000, s); expect(leaveFrom('coop', 0, 400_000, s)).toBe(true); expect(comeBack(401_000, s)?.key).toBe('coop');
  });
  it('an old or broken note is ignored', () => {
    const s = shelf(); leaveFrom('skills', 1, 1000, s); expect(comeBack(500_000, s)).toBeNull(); s.setItem('back-to', '{'); expect(comeBack(1000, s)).toBeNull(); s.setItem('back-to', '{"key":5,"at":1000}'); expect(comeBack(1000, s)).toBeNull();
  });
  it('cannot remember without storage', () => { expect(leaveFrom('skills', 1, 1000, null)).toBe(false); expect(comeBack(1000, null)).toBeNull(); });
});
