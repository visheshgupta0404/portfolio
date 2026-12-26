import type { Env } from './env';
import { readContent } from './content';
import { readJson } from './auth';
import { allow, clientKey } from './session';

const KEEP_DAYS = 84;   // 12 weekly backups

/** Weekly (cron) or on demand: a JSON copy of all content, kept 12 weeks in KV. Messages are not included. */
export async function backup(env: Env, reason: 'weekly' | 'manual'): Promise<string> {
  const day = new Date().toISOString().slice(0, 10);
  const key = `backup:${day}`;
  const data = await readContent(env.DB, true);
  await env.FILES.put(key, JSON.stringify({ at: new Date().toISOString(), reason, content: data }), {
    expirationTtl: KEEP_DAYS * 86400, metadata: { type: 'application/json', at: new Date().toISOString(), reason },
  });
  return key;
}

export async function listBackups(env: Env) {
  const list = await env.FILES.list({ prefix: 'backup:', limit: 50 });
  return list.keys.map((k) => ({ date: k.name.slice(7), ...(k.metadata as object) })).sort((a, b) => (a.date < b.date ? 1 : -1));
}

const browserOf = (ua: string) => (/Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other');
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n) : '');

/** POST /api/error: browser errors, deduplicated, rate-limited, no IP or URL query stored. */
export async function clientError(req: Request, env: Env): Promise<Response> {
  const who = await clientKey(req, env);
  if (!(await allow(env, `err:${who}`, 20, 3600)) || !(await allow(env, 'err:all', 500, 86400))) return new Response(null, { status: 204 });
  const b = await readJson<{ message?: unknown; source?: unknown; stack?: unknown }>(req, 4096);
  const message = text(b?.message, 300);
  if (!message) return new Response(null, { status: 204 });
  let source = text(b?.source, 200);
  try { const u = new URL(source, req.url); source = u.origin === new URL(req.url).origin ? u.pathname : 'external'; } catch { source = ''; }
  const stack = text(b?.stack, 1500).replace(/https?:\/\/[^/\s)]+/g, '');   // keep paths, drop hosts
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO client_errors (message, source, stack, browser) VALUES (?, ?, ?, ?)
      ON CONFLICT (message, source) DO UPDATE SET count = count + 1, at = datetime('now')`).bind(message, source, stack, browserOf(req.headers.get('User-Agent') ?? '')),
    env.DB.prepare('DELETE FROM client_errors WHERE id NOT IN (SELECT id FROM client_errors ORDER BY at DESC LIMIT 200)'),
  ]);
  return new Response(null, { status: 204 });
}

export async function health(env: Env) {
  const t = Date.now();
  let db = false;
  try { db = (await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>())?.ok === 1; } catch { /* reported below */ }
  return { ok: db, db, ms: Date.now() - t };
}
