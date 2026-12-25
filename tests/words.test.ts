import { describe, expect, it } from 'vitest';
import { DAYS, longDate, MONTHS, thousands } from '../src/data/words';

describe('numbers and dates written by hand are the ones the browser would write', () => {
  it('numbers', () => { for (const n of [0, 7, 999, 1000, 1141, 25_300, 999_999, 1_000_000, 12_345_678]) expect(thousands(n)).toBe(n.toLocaleString('en')); });
  it('months, weekdays and whole dates', () => {
    for (let i = 0; i < 400; i += 9) {
      const d = new Date(Date.UTC(2026, 0, 1 + i, 12));
      expect(longDate(d)).toBe(d.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
      expect(MONTHS[d.getUTCMonth()].slice(0, 3)).toBe(d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })); expect(DAYS[d.getUTCDay()]).toBe(d.toLocaleString('en', { weekday: 'long', timeZone: 'UTC' }));
    }
  });
});
