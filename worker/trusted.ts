import type { Env } from './env';
import { randomToken, sha256 } from './crypto';
import { error, json } from './http';
import { audit, cookie, setCookie } from './session';

const TRUST_COOKIE = '__Host-pf_browser', DAYS = 180;

const labelOf = (ua: string) => {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone or iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${b} on ${os}` : b;
};

/** The id of this browser if it was set up before, else null. */
export async function trustedId(req: Request, env: Env): Promise<number | null> {
  const token = cookie(req, TRUST_COOKIE);
  if (!token || token.length > 100) return null;
  const row = await env.DB.prepare("SELECT id FROM trusted_browsers WHERE token_hash = ? AND expires_at > datetime('now')").bind(await sha256(token)).first<{ id: number }>();
  return row?.id ?? null;
}

/** Called only after both locks passed. A new token every time, so a copied old cookie stops working. */
export async function trust(req: Request, env: Env): Promise<string> {
  const token = randomToken(), hash = await sha256(token), id = await trustedId(req, env), life = `+${DAYS} days`;
  if (id) {
    await env.DB.prepare("UPDATE trusted_browsers SET token_hash = ?, last_used_at = datetime('now'), expires_at = datetime('now', ?) WHERE id = ?").bind(hash, life, id).run();
  } else {
    await env.DB.prepare("DELETE FROM trusted_browsers WHERE expires_at < datetime('now')").run();
    const label = labelOf(req.headers.get('User-Agent') ?? '');
    await env.DB.prepare("INSERT INTO trusted_browsers (token_hash, label, expires_at) VALUES (?, ?, datetime('now', ?))").bind(hash, label, life).run();
    await audit(env, 'auth', 'insert', `browser: ${label}`);
  }
  return setCookie(TRUST_COOKIE, token, DAYS * 86400);
}

/** Signed-in only: list and remove. Removing one also signs everything out except the browser you are using. */
export async function trustedRoute(req: Request, env: Env, path: string): Promise<Response> {
  if (path === '/api/admin/browsers' && req.method === 'GET') {
    const here = await trustedId(req, env);
    const rows = (await env.DB.prepare("SELECT id, label, created_at, last_used_at FROM trusted_browsers WHERE expires_at > datetime('now') ORDER BY last_used_at DESC").all<{ id: number }>()).results;
    return json(rows.map((r) => ({ ...r, here: r.id === here })), 200, { 'Cache-Control': 'no-store' });
  }
  const m = path.match(/^\/api\/admin\/browsers\/(\d{1,9})$/);
  if (m && req.method === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM trusted_browsers WHERE id = ?').bind(Number(m[1])).run();
    if (!r.meta.changes) return error(404, 'not found');
    const mine = await sha256(cookie(req, '__Host-pf_session') ?? '');
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash <> ?').bind(mine).run();
    await audit(env, 'auth', 'delete', 'browser');
    return json({ ok: true });
  }
  return error(404, 'not found');
}
