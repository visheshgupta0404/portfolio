import type { Env } from './env';
import { sha256 } from './crypto';
import { error, json } from './http';
import { allow, audit, createSession, endSession, sessionState } from './session';
import { readJson } from './auth';
import { trust, trustedId } from './trusted';

/** What the browser sends: 32 stretched bytes (never the password), and a 16-byte random salt when choosing a new one. */
const PROOF = /^[A-Za-z0-9_-]{43}$/, SALT = /^[A-Za-z0-9_-]{22}$/;
const NO_STORE = { 'Cache-Control': 'no-store' };
const TRIES = 'pass:all';

const saved = (env: Env) => env.DB.prepare('SELECT salt, proof_hash FROM editor_password WHERE id = 1').first<{ salt: string; proof_hash: string }>();

/** What this browser must do next. Only shown to someone who passed the first lock (link, fingerprint, or a browser set up before). */
export async function nextStep(env: Env): Promise<{ step: 'password'; salt: string } | { step: 'new' }> {
  const row = await saved(env);
  return row ? { step: 'password', salt: row.salt } : { step: 'new' };
}

/** True if the proof matches. Ten tries per 15 minutes in total, whichever device they come from. */
async function check(env: Env, proof: unknown): Promise<Response | null> {
  if (!(await allow(env, TRIES, 10, 900))) return error(429, 'Too many wrong passwords. Wait 15 minutes, then try again.', { 'Retry-After': '900' });
  const row = await saved(env);
  // Hashes are compared, not the proof, so timing reveals nothing useful.
  if (!row || typeof proof !== 'string' || !PROOF.test(proof) || (await sha256(proof)) !== row.proof_hash) {
    await audit(env, 'auth', 'login_failed', 'password');
    return error(401, 'Wrong password. Try again.');
  }
  await env.DB.prepare('DELETE FROM rate_limits WHERE key = ?').bind(TRIES).run();
  return null;
}

/** A fresh open session, and this browser is remembered so the password is enough next time. */
async function opened(req: Request, env: Env): Promise<Response> {
  const res = json({ ok: true }, 200, NO_STORE);
  res.headers.append('Set-Cookie', await createSession(env, false));
  res.headers.append('Set-Cookie', await trust(req, env));
  return res;
}

/** Swaps the locked session for an open one (new token, so the old cookie is worthless). */
async function unlock(req: Request, env: Env): Promise<Response> {
  await endSession(req, env);
  await audit(env, 'auth', 'login', 'password');
  return opened(req, env);
}

/** POST /api/auth/password (unlock) and /api/auth/password/new (first time only). Unlocking needs a locked session or a browser that was set up before; setting the first password always needs a locked session. */
export async function passwordRoute(req: Request, env: Env, path: string): Promise<Response> {
  const locked = (await sessionState(req, env)) === 'locked';
  if (!locked && !(path === '/api/auth/password' && await trustedId(req, env))) return error(401, 'That took too long. Close this box and sign in again.');
  const body = await readJson<{ salt?: unknown; proof?: unknown }>(req, 1024);
  if (path === '/api/auth/password') return (await check(env, body?.proof)) ?? unlock(req, env);
  if (path !== '/api/auth/password/new') return error(404, 'not found');

  const { salt, proof } = body ?? {};
  if (typeof salt !== 'string' || !SALT.test(salt) || typeof proof !== 'string' || !PROOF.test(proof)) return error(400, 'password not accepted');
  // Never replaces a password that is already there.
  const made = await env.DB.prepare('INSERT INTO editor_password (id, salt, proof_hash) VALUES (1, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING 1 AS ok')
    .bind(salt, await sha256(proof)).first<{ ok: number }>();
  if (!made) return error(409, 'A password is already set. Sign in again and use it.');
  await audit(env, 'auth', 'insert', 'password');
  return unlock(req, env);
}

/** Signed-in only. GET: the salt. POST: change the password (needs the current one); signs out every other device. */
export async function changePassword(req: Request, env: Env): Promise<Response> {
  if (req.method === 'GET') return json(await nextStep(env), 200, NO_STORE);
  if (req.method !== 'POST') return error(405, 'method not allowed');
  const b = await readJson<{ current?: unknown; salt?: unknown; proof?: unknown }>(req, 1024);
  if (typeof b?.salt !== 'string' || !SALT.test(b.salt) || typeof b.proof !== 'string' || !PROOF.test(b.proof)) return error(400, 'password not accepted');
  const wrong = await check(env, b.current);
  if (wrong) return wrong.status === 401 ? error(400, 'The current password is wrong.') : wrong;
  await env.DB.batch([
    env.DB.prepare("UPDATE editor_password SET salt = ?, proof_hash = ?, updated_at = datetime('now') WHERE id = 1").bind(b.salt, await sha256(b.proof)),
    env.DB.prepare('DELETE FROM sessions'), env.DB.prepare('DELETE FROM login_links'), env.DB.prepare('DELETE FROM trusted_browsers'),
  ]);
  await audit(env, 'auth', 'update', 'password');
  return opened(req, env);
}
