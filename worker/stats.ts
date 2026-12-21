import type { Env } from './env';
import { randomToken, sha256 } from './crypto';

const EVENTS = new Set(['view', 'project', 'resume', 'contact', 'egg', 'sound', 'theme', 'palette', 'link', 'game', 'apt-click', 'apt-secret']);
const day = () => new Date().toISOString().slice(0, 10);
const clean = (s: unknown) => (typeof s === 'string' ? s.toLowerCase().replace(/[^a-z0-9/_-]/g, '').slice(0, 40) : '');

async function bump(env: Env, kind: string, name: string) {
  await env.DB.prepare('INSERT INTO stats (day, kind, name, count) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, name) DO UPDATE SET count = count + 1')
    .bind(day(), kind, name).run();
}

/**
 * Privacy-friendly counting: no cookies, no IP stored. A visitor hash uses a random salt that
 * exists for one day only, so nobody (including the owner) can link visits across days.
 * Browsers that send Do-Not-Track or Global Privacy Control are not counted at all.
 */
export async function record(req: Request, env: Env, body: { name?: unknown; label?: unknown } | null): Promise<void> {
  if (req.headers.get('DNT') === '1' || req.headers.get('Sec-GPC') === '1') return;
  const name = clean(body?.name);
  if (!EVENTS.has(name)) return;
  const label = clean(body?.label);
  const d = day();
  if (name === 'view') {
    await bump(env, 'view', label || '/');
    let salt = (await env.DB.prepare('SELECT salt FROM salts WHERE day = ?').bind(d).first<{ salt: string }>())?.salt;
    if (!salt) {
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(d, randomToken(24)),
        env.DB.prepare('DELETE FROM salts WHERE day < ?').bind(d),
        env.DB.prepare('DELETE FROM visitors WHERE day < ?').bind(d),
      ]);
      salt = (await env.DB.prepare('SELECT salt FROM salts WHERE day = ?').bind(d).first<{ salt: string }>())!.salt;
    }
    const who = await sha256(`${salt}|${req.headers.get('CF-Connecting-IP') ?? ''}|${req.headers.get('User-Agent') ?? ''}`);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO visitors (day, hash) VALUES (?, ?)').bind(d, who.slice(0, 32)).run();
    if (r.meta.changes) await bump(env, 'visitor', 'unique');
    return;
  }
  await bump(env, 'event', label ? `${name}:${label}` : name);
}

/** Public all-time unique-visitor count (sum of daily unique counts; no personal data). */
export async function visitorTotal(env: Env): Promise<number> {
  const r = await env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS n FROM stats WHERE kind = 'visitor'").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function summary(env: Env, days = 30) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const rows = (await env.DB.prepare('SELECT day, kind, name, count FROM stats WHERE day >= ? ORDER BY day').bind(since).all<{ day: string; kind: string; name: string; count: number }>()).results;
  const perDay = new Map<string, { views: number; visitors: number }>();
  const top = new Map<string, number>();
  for (const r of rows) {
    const d = perDay.get(r.day) ?? { views: 0, visitors: 0 };
    if (r.kind === 'view') d.views += r.count;
    if (r.kind === 'visitor') d.visitors += r.count;
    perDay.set(r.day, d);
    if (r.kind !== 'visitor') top.set(`${r.kind}:${r.name}`, (top.get(`${r.kind}:${r.name}`) ?? 0) + r.count);
  }
  return {
    days: [...perDay].map(([day, v]) => ({ day, ...v })),
    top: [...top].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([name, count]) => ({ name, count })),
  };
}
