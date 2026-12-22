import type { Content, Project } from '../data/types';

const SKILL_GROUPS: [string, string[]][] = [
  ['Languages', ['java', 'python', 'javascript', 'typescript', 'sql', 'c', 'c++', 'go', 'kotlin', 'bash']],
  ['Web and APIs', ['react', 'next.js', 'node.js', 'fastapi', 'express', 'html', 'css', 'tailwind', 'tailwind css', 'rest', 'vite']],
  ['Data and AI', ['postgresql', 'supabase', 'sqlite', 'mysql', 'mongodb', 'duckdb', 'pandas', 'gemini', 'pytorch']],
  ['Tools', ['docker', 'git', 'github actions', 'cloudflare', 'cloudflare workers', 'linux', 'aws', 'playwright', 'postman', 'vercel']],
];
export function groupSkills(skills: string[]): { name: string; tags: string[] }[] {
  const left = new Set(skills);
  const out = SKILL_GROUPS.map(([name, keys]) => { const tags = skills.filter((s) => keys.includes(s.toLowerCase())); tags.forEach((t) => left.delete(t)); return { name, tags }; });
  if (left.size) out.push({ name: 'Also', tags: [...left] });
  return out.filter((g) => g.tags.length);
}

/** Does this project list this skill? Whole words only: "React 19" counts for React, "SQLite" does not count for SQL. */
export const uses = (p: Project, skill: string) => {
  const s = skill.toLowerCase();
  return p.tech.some((t) => ` ${t.toLowerCase()} `.includes(` ${s} `));
};
export const shownProjects = (c: Content) => c.projects.filter((p) => p.visible !== false && !p.experience).slice(0, 5);
/** The work experience on the big screen of the project room (the first one marked so in the editor). */
export const shownExperience = (c: Content) => c.projects.find((p) => p.visible !== false && p.experience);
/** Everything the tour explains, experience first. */
export const shownWork = (c: Content) => [shownExperience(c), ...shownProjects(c)].filter((p): p is Project => !!p);
/** Where the project screens hang: right to left, so the walk leads from the experience wall back to the hallway door. */
export const station = (i: number, n: number) => { const pitch = Math.min(1.65, 6.25 / n), k = pitch / 1.65; return { x: 6.7 + ((n - 1) / 2 - i) * pitch, k, z: -7.1 + 3.15 * k }; };
/** A project's tech list without the "60 tests" style entries. */
export const techOf = (p: Pick<Project, 'tech'>) => p.tech.filter((t) => !/\d+\+? tests?$/i.test(t));

const CAPS: Record<string, [string, string]> = {
  java: ['Ja', '#f08a24'], python: ['Py', '#4b9be0'], javascript: ['JS', '#f7df1e'], typescript: ['TS', '#4a90e2'], sql: ['SQL', '#a5b4cf'],
  react: ['Re', '#61dafb'], 'next.js': ['Nx', '#f2f4f8'], 'node.js': ['No', '#6cc24a'], fastapi: ['Fa', '#1cc4a9'], postgresql: ['Pg', '#6f97ff'],
  supabase: ['Sb', '#3ecf8e'], docker: ['Dk', '#38a7ff'], git: ['Git', '#ff6a4d'], 'github actions': ['CI', '#8ab4ff'],
};
const SPARE = ['#c4a1ff', '#ffb86b', '#7ee0c3', '#ff8fb8'];
/** Short letters and a colour for a keycap. */
export const capOf = (skill: string, i: number): [string, string] => CAPS[skill.toLowerCase()] ?? [skill.slice(0, 2), SPARE[i % SPARE.length]];
