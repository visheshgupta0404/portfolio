import type { GithubStats } from '../data/types';
import { safeUrl } from '../data/source';
import { h } from '../story/render';

/** Fills the "Live" section with cached GitHub data from the Worker. Returns weekly commits for the particles. */
export async function loadGithub(): Promise<number[] | null> {
  const box = document.getElementById('gh-stats');
  if (!box) return null;
  let d: GithubStats;
  try {
    const r = await fetch('/api/github', { credentials: 'same-origin' });
    if (!r.ok) throw new Error(String(r.status));
    d = await r.json();
  } catch {
    box.replaceChildren(h('span', { class: 'meta' }, 'GitHub data is unavailable right now.'));
    document.getElementById('gh-note')?.remove();
    return null;
  }
  const total = d.weeks.reduce((a, b) => a + b, 0);
  const stat = (n: number | string, label: string) => h('div', { class: 'gh-stat' }, h('strong', {}, String(n)), h('span', {}, label));
  box.replaceChildren(stat(d.repos, 'public repos'), stat(total, 'commits, 12 weeks'), stat(d.stars, 'stars'));
  document.getElementById('gh-langs')?.replaceChildren(...d.languages.map((l) => h('span', { class: 'chip' }, `${l.name} · ${l.count}`)));
  document.getElementById('gh-repos')?.replaceChildren(...d.recent.map((r) => {
    const url = safeUrl(r.url);
    return h('li', {},
      url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, r.name) : h('span', {}, r.name),
      h('span', { class: 'meta' }, [r.language, r.pushed ? `updated ${new Date(r.pushed).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''].filter(Boolean).join(' · ')));
  }));
  const note = document.getElementById('gh-note');
  if (note) note.textContent = `Bars: commits per week, last 12 weeks. Updated ${new Date(d.updated).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`;
  return total > 0 ? d.weeks : null;
}
