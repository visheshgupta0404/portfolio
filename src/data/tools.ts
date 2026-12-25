import type { Project } from './types';

/**
 * What each project really uses. The tags in the editor are short on purpose; these tables add what the code shows,
 * so the wall, the game and the search all agree.
 */

/** A project's tech list without the "60 tests" style entries. */
export const techOf = (p: Pick<Project, 'tech'>) => p.tech.filter((t) => !/\d+\+? tests?$/i.test(t));

/** Tags that describe how a project was built, not a tool it was built with. */
const IDEAS = new Set(['multi-agent', 'data pipeline', 'ci', 'ci/cd', 'ocr', 'pwa', 'auth + rls', 'rls', 'auth', 'streaming ui', 'rest', 'rest api', 'rest apis', 'ai', 'ai/ml', 'machine learning', 'full-stack']);
/** Main tools the tags leave out, checked in each repo and in the resume (December 2026). Shown as "used in". */
const MAIN: Record<string, string[]> = {
  fixonce: ['Docker', 'GitHub Actions'],
  'scholarship-keep': ['Gemini'],
  syncora: ['JavaScript', 'GitHub Actions'],
  questos: ['Gemini', 'GitHub Actions'],
  roleradar: ['GitHub Actions'],
  retralytix: ['Python'],
};
/** Smaller traces of a tool. Never shown as a skill, but never offered as a wrong answer either. */
const TRACES: Record<string, string[]> = {
  fixonce: ['JavaScript', 'SQL'],
  'scholarship-keep': ['Node.js', 'Python'],
  syncora: ['PostgreSQL', 'Node.js', 'SQL', 'Cloudflare'],
  questos: ['PostgreSQL', 'SQLite', 'SQL', 'Node.js'],
  roleradar: ['JavaScript', 'SQL', 'PostgreSQL', 'Node.js', 'Flask'],
  retralytix: ['JavaScript', 'SQL', 'Node.js'],
};
/** Using the first always means using the others too. */
const IMPLIES: Record<string, string[]> = {
  typescript: ['javascript'], react: ['javascript'], 'next.js': ['react', 'javascript', 'node.js'], 'node.js': ['javascript'], fastapi: ['python'], flask: ['python'],
  supabase: ['postgresql', 'sql'], postgresql: ['sql'], sqlite: ['sql'], duckdb: ['sql'], mysql: ['sql'],
};
/** The part of the table above that is fair to claim as a skill. */
const CLAIMS: Record<string, string[]> = { fastapi: ['python'], flask: ['python'], supabase: ['postgresql', 'sql'], postgresql: ['sql'], sqlite: ['sql'], 'next.js': ['react'] };
/** Every project lives in Git and is tested on GitHub: true for all of them, so useless as an answer. */
const EVERYWHERE = new Set(['git', 'github', 'github actions']);

/** One name for the same tool: "React 19" is React, "Supabase Realtime" is Supabase, "Gemini API" is Gemini. */
export function family(tag: string): string {
  const t = tag.trim().toLowerCase().replace(/\s+v?\d[\d.]*$/, '').replace(/^google\s+(?=gemini)/, '');
  for (const f of ['supabase', 'cloudflare', 'gemini', 'react native', 'docker', 'tailwind']) if (t === f || t.startsWith(`${f} `)) return f;
  return t;
}
export const once = (tags: string[]) => { const seen = new Set<string>(); return tags.filter((t) => { const f = family(t); return !seen.has(f) && !!seen.add(f); }); };
export const everywhere = (tag: string) => EVERYWHERE.has(family(tag));
/** The real technologies in a project's tags. */
export const stackOf = (p: Pick<Project, 'tech'>) => once(techOf(p).filter((t) => !IDEAS.has(t.trim().toLowerCase()) && !everywhere(t)));

function closure(tags: string[], table: Record<string, string[]>): Set<string> {
  const out = new Set<string>(), add = (f: string) => { if (!out.has(f)) { out.add(f); table[f]?.forEach(add); } };
  for (const t of tags) add(family(t));
  return out;
}
type Named = Pick<Project, 'tech' | 'slug'>;
/** Everything this project is known to touch, as families. For ruling answers out. */
export const usedBy = (p: Named) => closure([...techOf(p), ...(MAIN[p.slug] ?? []), ...(TRACES[p.slug] ?? [])], IMPLIES);
/** Does this project really show this skill? Whole names only: "React 19" counts for React, "SQLite" counts for SQL. */
export const uses = (p: Named, skill: string) => family(skill) === 'git' || closure([...techOf(p), ...(MAIN[p.slug] ?? [])], CLAIMS).has(family(skill));
