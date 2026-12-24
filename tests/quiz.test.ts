import { describe, expect, it } from 'vitest';
import raw from '../public/content.json';
import { decoysFor, family, quizPool, stackOf, usedBy } from '../src/ui/quiz';
import { buildAptActs, projectStop } from '../src/apt/acts';
import type { Content } from '../src/data/types';

const c = raw as unknown as Content;
const project = (slug: string) => c.projects.find((p) => p.slug === slug)!;

describe('Guess the Stack', () => {
  it('never asks for a test count or a way of working', () => {
    for (const p of c.projects) for (const t of stackOf(p)) expect(t).not.toMatch(/\btests?\b|multi-agent|data pipeline|auth \+ rls/i);
  });
  it('never offers something the project really uses as a wrong answer', () => {
    for (const p of quizPool(c)) { const used = usedBy(p); for (const d of decoysFor(p, c)) expect(used.has(family(d)), `${d} for ${p.title}`).toBe(false); }
  });
  it('knows what the short tag lists leave out', () => {
    const wrong = (slug: string) => decoysFor(project(slug), c).map(family);
    expect(wrong('scholarship-keep')).not.toContain('gemini'); expect(wrong('questos')).not.toContain('gemini');
    expect(wrong('fixonce')).not.toContain('docker'); expect(wrong('syncora')).not.toContain('postgresql');
    expect(wrong('syncora')).toContain('docker');
  });
  it('has enough right and wrong answers for a full round', () => {
    const pool = quizPool(c); expect(pool.length).toBeGreaterThanOrEqual(5);
    for (const p of pool) { expect(stackOf(p).length).toBeGreaterThanOrEqual(2); expect(decoysFor(p, c).length).toBeGreaterThanOrEqual(5); }
  });
});

describe('ways to a project', () => {
  const acts = buildAptActs(c);
  it('finds the stop of every project, the experience too', () => {
    for (const p of c.projects.filter((x) => x.visible !== false)) expect(acts[projectStop(acts, p.slug)]?.title).toBe(p.title);
    expect(projectStop(acts, 'nope')).toBe(-1);
  });
  it('names the bookshelf labels plainly', () => { for (const a of acts) expect(a.cart).not.toMatch(/boss|campaign|co-op|coin|glitch|level \d|player/i); });
});
