import { daySalt } from './salt';
import type { Env } from './env';
import { randomToken, sha256 } from './crypto';
import { error } from './http';

export const SESSION_COOKIE = '__Host-pf_session';
export const CHALLENGE_COOKIE = '__Host-pf_challenge';
const SESSION_HOURS = 8, LOCKED_MINUTES = 15;

export function cookie(req: Request, name: string): string | null {
  const raw = req.headers.get('Cookie') ?? '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=') || null;
  }
  return null;
}

/** __Host- prefix: Secure, no Domain, Path=/. HttpOnly so scripts can't read it; Strict so other sites can't send it. */
export const setCookie = (name: string, value: string, maxAge: number) =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

/** Locked = the first lock is passed (fingerprint or link) and only the password can be entered next. */
export async function createSession(env: Env, locked: boolean): Promise<string> {
  const token = randomToken(), minutes = locked ? LOCKED_MINUTES : SESSION_HOURS * 60;
  await env.DB.prepare("INSERT INTO sessions (token_hash, expires_at, locked) VALUES (?, datetime('now', ?), ?)")
    .bind(await sha256(token), `+${minutes} minutes`, locked ? 1 : 0).run();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  return setCookie(SESSION_COOKIE, token, minutes * 60);
}

export async function sessionState(req: Request, env: Env): Promise<'none' | 'locked' | 'open'> {
  const token = cookie(req, SESSION_COOKIE);
  if (!token || token.length > 100) return 'none';
  const row = await env.DB.prepare("SELECT locked FROM sessions WHERE token_hash = ? AND expires_at > datetime('now')")
    .bind(await sha256(token)).first<{ locked: number }>();
  return !row ? 'none' : row.locked === 0 ? 'open' : 'locked';
}

/** Fully signed in: both locks passed. */
export const hasSession = async (req: Request, env: Env) => (await sessionState(req, env)) === 'open';

export async function endSession(req: Request, env: Env): Promise<string> {
  const token = cookie(req, SESSION_COOKIE);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return setCookie(SESSION_COOKIE, '', 0);
}

/**
 * CSRF guard for every state-changing request: must come from this site's own pages
 * (Origin check) and carry the custom header that cross-site forms can't set.
 */
export function sameOrigin(req: Request): Response | null {
  const url = new URL(req.url);
  const origin = req.headers.get('Origin');
  const fetchSite = req.headers.get('Sec-Fetch-Site');
  const okOrigin = origin ? origin === url.origin : fetchSite === 'same-origin';
  if (!okOrigin || req.headers.get('X-PF') !== '1') return error(403, 'forbidden');
  return null;
}

/** Tells visitors apart for the limits below, today only: never the address itself, and nothing that can be turned back into it later. */
export async function clientKey(req: Request, env: Env): Promise<string> {
  return (await sha256(`${await daySalt(env)}|ip:${req.headers.get('CF-Connecting-IP') ?? 'local'}`)).slice(0, 32);
}

/** Fixed-window rate limit stored in D1. Returns true if the request is allowed. */
export async function allow(env: Env, key: string, limit: number, windowSec: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, count, window_start) VALUES (?1, 1, ?2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN window_start <= ?2 - ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN window_start <= ?2 - ?3 THEN ?2 ELSE window_start END
     RETURNING count`,
  ).bind(key, now, windowSec).first<{ count: number }>();
  return (row?.count ?? 0) <= limit;
}

export async function audit(env: Env, table: string, action: string, rowId: string | null, oldRow?: unknown, newRow?: unknown) {
  await env.DB.prepare('INSERT INTO audit_log (table_name, action, row_id, old_row, new_row) VALUES (?, ?, ?, ?, ?)')
    .bind(table, action, rowId, oldRow === undefined ? null : JSON.stringify(oldRow), newRow === undefined ? null : JSON.stringify(newRow)).run();
}
