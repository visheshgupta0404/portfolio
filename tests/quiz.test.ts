import { describe, expect, it } from 'vitest';
import raw from '../public/content.json';
import { decoysFor, quizPool } from '../src/ui/quiz';
import { family, stackOf, usedBy, uses } from '../src/data/tools';
import { buildAptActs, meeting, projectStop } from '../src/apt/acts';
import { groupSkills } from '../src/apt/stack';
import { roleOf, rolesOf } from '../src/data/roles';
import { existsSync, readdirSync } from 'node:fs';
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

describe('where a skill was used', () => {
  it('knows the main tools, and does not overclaim', () => {
    expect(uses(project('fixonce'), 'Gemini API')).toBe(true); expect(uses(project('scholarship-keep'), 'Gemini API')).toBe(true);
    expect(uses(project('retralytix'), 'Flask')).toBe(true); expect(uses(project('retralytix'), 'Python')).toBe(true); expect(uses(project('syncora'), 'React')).toBe(true);
    expect(uses(project('roleradar'), 'Flask')).toBe(false); expect(uses(project('syncora'), 'Java')).toBe(false); expect(uses(project('fixonce'), 'JavaScript')).toBe(false);
  });
  it('gives every skill on the wall a known group', () => { expect(groupSkills(c.skills).map((g) => g.name)).toEqual(['Languages', 'Web and APIs', 'Data and AI', 'Tools']); });
});

describe('roles', () => {
  const now = new Date(2026, 11, 25);
  it('splits the dates off and knows what is over', () => {
    expect(roleOf({ role: 'Lead', org: 'Club · Jul 2025 – Jun 2026' }, now)).toEqual({ role: 'Lead', org: 'Club', dates: 'Jul 2025 – Jun 2026', past: true });
    expect(roleOf({ role: 'Lead', org: 'Club · Jul 2025 – Jun 2026' }, new Date(2026, 5, 30)).past).toBe(false);
    expect(roleOf({ role: 'Lead', org: 'Prize · Aug 2025 – Present' }, now).past).toBe(false);
    expect(roleOf({ role: 'Lead', org: 'EIS 4.0 · I2E, BMU' }, now)).toEqual({ role: 'Lead', org: 'EIS 4.0 · I2E, BMU', dates: '', past: false });
  });
  it('puts finished roles last', () => { expect(rolesOf(c.beyond.items, now).at(-1)!.org).toBe('Social Media Club BMU'); });
});

describe('meeting', () => {
  it('is honest about being an email until there is a calendar link', () => {
    expect(meeting(c).label).toBe('Email me to set up a time'); expect(meeting(c).url).toMatch(/^mailto:/);
    expect(meeting({ ...c, meeting: 'https://cal.com/x' })).toMatchObject({ label: 'Book a meeting', url: 'https://cal.com/x' });
  });
});

describe('the words on the site', () => {
  const all = JSON.stringify(c);
  it('has one availability line and one FixOnce result', () => {
    expect(c.profile.openTo).toBe('Open to SDE internships now · full-time from 2028 · Delhi NCR or remote');
    expect(all).not.toMatch(/join immediately|3 → 1/); expect(all).toContain('10+ friends');
  });
  it('has a small copy of every project picture', () => { for (const f of readdirSync('public/projects').filter((x) => x.endsWith('.webp'))) expect(existsSync(`public/projects/small/${f}`), f).toBe(true); });
});

describe('ways to a project', () => {
  const acts = buildAptActs(c);
  it('finds the stop of every project, the experience too', () => {
    for (const p of c.projects.filter((x) => x.visible !== false)) expect(acts[projectStop(acts, p.slug)]?.title).toBe(p.title);
    expect(projectStop(acts, 'nope')).toBe(-1);
  });
  it('names the bookshelf labels plainly', () => { for (const a of acts) expect(a.cart).not.toMatch(/boss|campaign|co-op|coin|glitch|level \d|player/i); });
});
