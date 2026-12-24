import type { Content, Project } from '../data/types';
import { techOf } from '../apt/stack';

/** Tags that describe how a project was built, not a tool it was built with. */
const IDEAS = new Set(['multi-agent', 'data pipeline', 'ci', 'ci/cd', 'ocr', 'pwa', 'auth + rls', 'rls', 'auth', 'streaming ui', 'rest', 'rest api', 'rest apis', 'ai', 'ai/ml', 'machine learning', 'full-stack']);
/** Tools a project uses although its short tag list leaves them out (checked in each repo, December 2026), so they are never offered as a wrong answer. */
const ALSO: Record<string, string[]> = {
  fixonce: ['Docker', 'JavaScript', 'SQL'],
  'scholarship-keep': ['Gemini', 'Node.js', 'Python'],
  syncora: ['PostgreSQL', 'Node.js', 'SQL', 'Cloudflare'],
  questos: ['Gemini', 'PostgreSQL', 'SQLite', 'SQL', 'Node.js'],
  roleradar: ['JavaScript', 'SQL', 'PostgreSQL', 'Node.js', 'Flask'],
  retralytix: ['Python', 'JavaScript', 'SQL', 'Node.js'],
};
/** Using the first always means using the others too. */
const IMPLIES: Record<string, string[]> = {
  typescript: ['javascript'], react: ['javascript'], 'next.js': ['react', 'javascript', 'node.js'], 'node.js': ['javascript'], fastapi: ['python'], flask: ['python'],
  supabase: ['postgresql', 'sql'], postgresql: ['sql'], sqlite: ['sql'], duckdb: ['sql'], mysql: ['sql'],
};
/** Every project lives in Git and is tested on GitHub: true for all of them, so useless as an answer. */
const EVERYWHERE = new Set(['git', 'github', 'github actions']);

/** One name for the same tool: "React 19" is React, "Supabase Realtime" is Supabase, "Gemini API" is Gemini. */
export function family(tag: string): string {
  const t = tag.trim().toLowerCase().replace(/\s+v?\d[\d.]*$/, '').replace(/^google\s+(?=gemini)/, '');
  for (const f of ['supabase', 'cloudflare', 'gemini', 'react native', 'docker', 'tailwind']) if (t === f || t.startsWith(`${f} `)) return f;
  return t;
}
const once = (tags: string[]) => { const seen = new Set<string>(); return tags.filter((t) => { const f = family(t); return !seen.has(f) && !!seen.add(f); }); };
/** The real technologies in a project's tags. */
export const stackOf = (p: Pick<Project, 'tech'>) => once(techOf(p).filter((t) => !IDEAS.has(t.trim().toLowerCase()) && !EVERYWHERE.has(family(t))));

/** Everything this project is known to use, as families. */
export function usedBy(p: Pick<Project, 'tech' | 'slug'>): Set<string> {
  const out = new Set<string>(), add = (f: string) => { if (!out.has(f)) { out.add(f); IMPLIES[f]?.forEach(add); } };
  for (const t of [...techOf(p), ...(ALSO[p.slug] ?? [])]) add(family(t));
  return out;
}
/** The projects worth a round, and the wrong choices that are really wrong for each. */
export const quizPool = (c: Content) => c.projects.filter((p) => stackOf(p).length >= 2);
export function decoysFor(p: Project, c: Content): string[] {
  const used = usedBy(p), all = once([...c.projects.flatMap(stackOf), ...c.skills.filter((s) => !EVERYWHERE.has(family(s)))]);
  return all.filter((t) => !used.has(family(t)));
}
