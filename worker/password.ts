import type { Env } from './env';
import { sha256 } from './crypto';
import { error, json } from './http';
import { allow, audit, createSession, endSession, sessionState } from './session';
import { readJson } from './auth';

/** What the browser sends: 32 stretched bytes (never the password), and a 16-byte random salt when choosing a new one. */
const PROOF = /^[A-Za-z0-9_-]{43}$/, SALT = /^[A-Za-z0-9_-]{22}$/;
const NO_STORE = { 'Cache-Control': 'no-store' };
const TRIES = 'pass:all';

const saved = (env: Env) => env.DB.prepare('SELECT salt, proof_hash FROM editor_password WHERE id = 1').first<{ salt: string; proof_hash: string }>();

/** What a half-signed-in browser must do next. Only shown to someone who already passed the first lock. */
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

/** Swaps the locked session for a fresh open one (new token, so the old cookie is worthless). */
async function unlock(req: Request, env: Env): Promise<Response> {
  await endSession(req, env);
  await audit(env, 'auth', 'login', 'password');
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, false), ...NO_STORE });
}

/** POST /api/auth/password (unlock) and /api/auth/password/new (first time only). Needs a locked session. */
export async function passwordRoute(req: Request, env: Env, path: string): Promise<Response> {
  if ((await sessionState(req, env)) !== 'locked') return error(401, 'That took too long. Sign in again.');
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
    env.DB.prepare('DELETE FROM sessions'), env.DB.prepare('DELETE FROM login_links'),
  ]);
  await audit(env, 'auth', 'update', 'password');
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, false), ...NO_STORE });
}
