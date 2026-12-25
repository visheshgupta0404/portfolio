import { describe, expect, it } from 'vitest';
import { CURE, LIMIT, lessonBook, Outage, RUNBOOK, stepNow, told, words, type Lesson, type Phase } from '../src/apt/outage';

/** Plays it to the end with a visitor who answers after `react` seconds (Infinity: never). */
function play(lesson: Lesson | null, react: (n: number) => number, hand = -1) {
  const o = new Outage(lesson), seen: Phase[] = [o.phase], errors: number[] = [], power: number[] = []; let total = 0, asked = 0, n = 0;
  while (!o.ended && total < 120) {
    const was = o.phase; o.tick(0.05); total += 0.05;
    if (o.phase !== was) { seen.push(o.phase); asked = 0; }
    if (o.phase === 'approve') { asked += 0.05; if (asked >= react(n)) { if (n === hand) o.hand(); else o.approve(); n++; seen.push(o.phase); asked = 0; } }
    if (errors.at(-1) !== o.errors) errors.push(o.errors);
    if (power.at(-1) !== o.power) power.push(o.power);
    expect(words(o).length).toBeLessThan(150);
  }
  return { o, total, seen, errors, power };
}
const LESSON: Lesson = { wrong: RUNBOOK.map((f) => f.name), senior: true, s: 24 };

describe('Break the server', () => {
  it('goes through the real steps: triage, recall, a suggestion, approval, a saved lesson', () => {
    const { o, seen } = play(null, () => 1);
    expect(seen.filter((p, i) => p !== seen[i - 1])).toEqual(['triage', 'recall', 'approve', 'apply', 'approve', 'apply', 'approve', 'apply', 'senior', 'approve', 'apply', 'saved', 'done']);
    expect(o.tried).toEqual(RUNBOOK); expect(o.senior).toBe(true); expect(o.fix).toBe(CURE);
    expect(o.learned()).toMatchObject({ wrong: RUNBOOK.map((f) => f.name), senior: true });
  });
  it('stays under 40 seconds however long the visitor takes', () => {
    for (const lesson of [null, LESSON]) for (let r = 0; r <= 12; r += 0.25) for (const hand of [-1, 0, 1, 2]) {
      const { o, total } = play(lesson, () => r, hand); expect(o.ended).toBe(true); expect(total, `answers after ${r} s`).toBeLessThan(LIMIT);
    }
    for (const late of [0, 1, 2, 3]) expect(play(null, (n) => (n >= late ? Infinity : 7.9)).total).toBeLessThan(LIMIT);
  });
  it('is faster the second time, for quick and slow visitors', () => {
    for (const r of [0.5, 1, 2, 4, 7]) {
      const first = play(null, () => r), second = play(first.o.learned(), () => r);
      expect(second.total).toBeLessThan(first.total * 0.65); expect(second.o.t).toBeLessThan(first.o.t * 0.65);
      expect(second.o.tried).toEqual([]); expect(second.o.senior).toBe(false);
    }
  });
  it('never applies anything without a yes', () => {
    const { o, seen } = play(null, () => Infinity);
    expect(o.tried).toEqual([]); expect(o.waited).toBe(true); expect(o.senior).toBe(true);
    expect(seen.indexOf('apply')).toBeGreaterThan(seen.indexOf('senior'));
    const early = new Outage(null); expect(early.approve()).toBe(false); expect(early.hand()).toBe(false); expect(early.phase).toBe('triage');
  });
  it('lets the visitor hand it to a senior, once', () => {
    const { o } = play(null, () => 1, 0); expect(o.tried).toEqual([]); expect(o.senior).toBe(true);
    const q = new Outage(null); while (q.phase !== 'approve') q.tick(0.1); q.hand(); while (q.phase !== 'approve') q.tick(0.1);
    expect(q.fix).toBe(CURE); expect(q.hand()).toBe(false);
  });
  it('changes the light in a few single steps, never back and forth', () => {
    const { power, errors } = play(null, () => 1);
    expect(power.at(-1)).toBe(1); const dark = power.slice(0, -1); expect([...dark].sort((a, b) => b - a)).toEqual(dark); expect(Math.min(...dark)).toBeGreaterThan(0.1);
    expect([...errors.slice(0, -1)].sort((a, b) => a - b)).toEqual(errors.slice(0, -1)); expect(errors.at(-1)).toBeLessThan(1);
  });
  it('shows the right step, and says what happened', () => {
    const o = new Outage(null); expect(stepNow(o)).toBe(0); while (o.phase !== 'approve') o.tick(0.1); expect(stepNow(o)).toBe(3);
    expect(told(3, true)).toBe('3 wrong tries, then a senior'); expect(told(1, true)).toBe('1 wrong try, then a senior'); expect(told(0, true)).toBe('A senior had to help'); expect(told(0, false)).toBe('Right on the first try');
  });
  it('remembers the lesson for the visit, and can forget it', () => {
    const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } };
    lessonBook(store).keep(LESSON); expect(lessonBook(store).now).toEqual(LESSON);
    const book = lessonBook(store); book.forget(); expect(book.now).toBeNull(); expect(lessonBook(store).now).toBeNull();
    kept.set('fixonce-lesson', '{"wrong":["<b>"],"s":3}'); expect(lessonBook(store).now?.wrong).toEqual([]);
    kept.set('fixonce-lesson', 'broken'); expect(lessonBook(store).now).toBeNull();
    const none = lessonBook(null); none.keep(LESSON); expect(none.now).toEqual(LESSON);
  });
});
