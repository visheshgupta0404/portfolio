import type { Env } from './env';
import type { Calendar, GithubStats } from '../src/data/types';
import { parseCalendar } from '../src/data/calendar';

const TTL = 3600;
/** A refresh that only half worked is tried again much sooner. */
const RETRY = 300;
const USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.slice(0, n) : '');

export function githubUser(profileUrl: string): string | null {
  try {
    const u = new URL(profileUrl);
    const name = u.pathname.split('/').filter(Boolean)[0] ?? '';
    return u.hostname === 'github.com' && USER_RE.test(name) ? name : null;
  } catch { return null; }
}

async function gh<T>(env: Env, path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'User-Agent': 'portfolio-worker', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } });
  if (!res.ok) throw new Error(`github ${path.split('?')[0]} ${res.status}`);
  return res.json() as Promise<T>;
}

interface Repo { name: string; description: string | null; language: string | null; stargazers_count: number; html_url: string; pushed_at: string; fork: boolean; archived: boolean; homepage: string | null; topics?: string[] }

export async function listRepos(env: Env, user: string): Promise<Repo[]> {
  return gh<Repo[]>(env, `/users/${user}/repos?per_page=100&sort=pushed&type=owner`);
}

/** Commits per week for the last 12 weeks. GraphQL (exact) with a token, public events (approximate) without. */
async function weeks(env: Env, user: string): Promise<number[]> {
  if (env.GITHUB_TOKEN) {
    const q = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionCount}}}}}}`;
    const r = await gh<{ data?: { user?: { contributionsCollection: { contributionCalendar: { weeks: { contributionDays: { contributionCount: number }[] }[] } } } } }>(
      env, '/graphql', { method: 'POST', body: JSON.stringify({ query: q, variables: { u: user } }), headers: { 'Content-Type': 'application/json' } });
    const w = r.data?.user?.contributionsCollection.contributionCalendar.weeks ?? [];
    return w.slice(-12).map((x) => x.contributionDays.reduce((a, d) => a + d.contributionCount, 0));
  }
  const events = await gh<{ type: string; created_at: string; payload?: { size?: number; commits?: unknown[] } }[]>(env, `/users/${user}/events/public?per_page=100`);
  const out = new Array(12).fill(0);
  const now = Date.now();
  for (const e of events) {
    if (e.type !== 'PushEvent') continue;
    const age = Math.floor((now - Date.parse(e.created_at)) / (7 * 864e5));
    if (age >= 0 && age < 12) out[11 - age] += e.payload?.size ?? e.payload?.commits?.length ?? 1;
  }
  return out;
}

async function calendar(user: string): Promise<Calendar | null> {
  const res = await fetch(`https://github.com/users/${user}/contributions`, { headers: { 'User-Agent': 'portfolio-worker', Accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
  return res.ok ? parseCalendar(await res.text()) : null;
}

async function build(env: Env, user: string, old: GithubStats | null): Promise<GithubStats> {
  const cal = calendar(user).catch((e) => { console.warn('github calendar', e); return null; });
  // Repos can be rate-limited while the graph still works (and the other way round): keep whichever half is good.
  const repos = await listRepos(env, user).catch((e) => { if (!old) throw e; console.warn('github repos', e); return null; });
  const c = (await cal) ?? old?.calendar;
  if (!repos) return { ...old!, ...(c ? { calendar: c } : {}), complete: false, updated: new Date().toISOString() };
  const w = c ? Array.from({ length: 12 }, (_, i) => { const n = Math.ceil(c.counts.length / 7) - 12 + i; return c.counts.slice(n * 7, n * 7 + 7).reduce((a, b) => a + b, 0); })
    : await weeks(env, user).catch(() => new Array(12).fill(0));
  const own = repos.filter((r) => !r.fork && !r.archived);
  const langs = new Map<string, number>();
  for (const r of own) if (r.language) langs.set(r.language, (langs.get(r.language) ?? 0) + 1);
  return {
    user,
    repos: own.length,
    stars: own.reduce((a, r) => a + (r.stargazers_count || 0), 0),
    languages: [...langs].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name: clip(name, 30), count })),
    recent: own.slice(0, 4).map((r) => ({
      name: clip(r.name, 60), description: clip(r.description, 160), language: clip(r.language, 30),
      stars: r.stargazers_count | 0, url: `https://github.com/${user}/${encodeURIComponent(r.name)}`, pushed: clip(r.pushed_at, 25),
    })),
    weeks: w.map((x) => Math.max(0, Math.min(10000, x | 0))),
    ...(c ? { calendar: c } : {}),
    complete: !!(await cal),
    updated: new Date().toISOString(),
  };
}

/** Public, cached 1 h in KV. If GitHub is down, serves the last good copy. */
export async function githubStats(env: Env, profileUrl: string): Promise<GithubStats | null> {
  const user = githubUser(profileUrl);
  if (!user) return null;
  const key = `cache:github:${user.toLowerCase()}`;
  const fresh = await env.FILES.get<GithubStats>(key, 'json');
  if (fresh?.calendar && Date.now() - Date.parse(fresh.updated) < (fresh.complete ? TTL : RETRY) * 1000) return fresh;
  try {
    const stats = await build(env, user, fresh);
    await env.FILES.put(key, JSON.stringify(stats), { metadata: { type: 'application/json' } });
    return stats;
  } catch (err) {
    console.warn('github', err);
    return fresh;   // stale is better than nothing
  }
}
