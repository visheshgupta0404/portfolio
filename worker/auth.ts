import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticatorTransport,
} from '@simplewebauthn/server';
import type { Env } from './env';
import { b64url, fromB64url, randomToken, sha256 } from './crypto';
import { error, json } from './http';
import { allow, audit, CHALLENGE_COOKIE, clientKey, cookie, createSession, endSession, sessionState, setCookie } from './session';
import { nextStep, passwordRoute } from './password';
import { trustedId } from './trusted';

interface CredRow { id: string; public_key: string; counter: number; transports: string; label: string; created_at: string; last_used_at: string | null }

export async function readJson<T>(req: Request, max = 65536): Promise<T | null> {
  const len = Number(req.headers.get('Content-Length') ?? 0);
  if (len > max) return null;
  const text = await req.text();
  if (text.length > max) return null;
  try { return JSON.parse(text) as T; } catch { return null; }
}

const rp = (req: Request) => { const u = new URL(req.url); return { origin: u.origin, id: u.hostname }; };
const transports = (s: string) => { try { return JSON.parse(s) as AuthenticatorTransport[]; } catch { return []; } };

async function saveChallenge(env: Env, challenge: string, purpose: 'register' | 'login'): Promise<string> {
  const id = randomToken(18);
  await env.DB.prepare("DELETE FROM challenges WHERE expires_at < datetime('now')").run();
  await env.DB.prepare("INSERT INTO challenges (id, challenge, purpose, expires_at) VALUES (?, ?, ?, datetime('now', '+5 minutes'))")
    .bind(id, challenge, purpose).run();
  return setCookie(CHALLENGE_COOKIE, id, 300);
}

/** Single use: the challenge is deleted as it is read. */
async function takeChallenge(req: Request, env: Env, purpose: 'register' | 'login'): Promise<string | null> {
  const id = cookie(req, CHALLENGE_COOKIE);
  if (!id) return null;
  const row = await env.DB.prepare("DELETE FROM challenges WHERE id = ? AND purpose = ? AND expires_at > datetime('now') RETURNING challenge")
    .bind(id, purpose).first<{ challenge: string }>();
  return row?.challenge ?? null;
}

const clearChallenge = setCookie(CHALLENGE_COOKIE, '', 0);

/** Public auth routes: /api/auth/* (POSTs are already CSRF-checked by the router). */
export async function authRoute(req: Request, env: Env, path: string): Promise<Response> {
  const ip = await clientKey(req, env);

  if (path === '/api/auth/session' && req.method === 'GET') {
    const s = await sessionState(req, env);
    const step = async () => {
      if (s === 'locked') return nextStep(env);
      const next = s === 'none' && await trustedId(req, env) ? await nextStep(env) : null;
      return next?.step === 'password' ? next : {};
    };
    return json({ admin: s === 'open', ...(await step()) }, 200, { 'Cache-Control': 'no-store' });
  }
  if (req.method !== 'POST') return error(405, 'method not allowed');

  if (path === '/api/auth/logout') {
    return json({ ok: true }, 200, { 'Set-Cookie': await endSession(req, env), 'Cache-Control': 'no-store' });
  }

  // Second lock: has its own limit, and only answers someone who already passed the first one.
  if (path.startsWith('/api/auth/password')) return passwordRoute(req, env, path);

  // Every sign-in attempt counts: 10 per 15 minutes per visitor, 60 per hour overall.
  // One-time links (256 random bits, so not guessable) are counted apart: failed sign-ins must not lock the owner out of them.
  const allowed = path === '/api/auth/link' ? await allow(env, `link:${ip}`, 10, 900)
    : (await allow(env, `login:${ip}`, 10, 900)) && (await allow(env, 'login:all', 60, 3600));
  if (!allowed) {
    return error(429, 'Too many tries. Wait 15 minutes, then try again.', { 'Retry-After': '900' });
  }

  // One-time link, made on the owner's computer (npm run editor) or by a signed-in editor for a phone.
  // It arrives in the #fragment (never sent to servers or logs) and is deleted as it is read, so it works once.
  if (path === '/api/auth/link') {
    const token = (await readJson<{ token?: unknown }>(req, 1024))?.token;
    const row = typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)
      ? await env.DB.prepare("DELETE FROM login_links WHERE token_hash = ? AND expires_at > datetime('now') RETURNING 1 AS ok").bind(await sha256(token)).first<{ ok: number }>()
      : null;
    if (!row) {
      await audit(env, 'auth', 'login_failed', 'link');
      return error(401, 'This link was already used or is too old. Run npm run editor again for a new one.');
    }
    await audit(env, 'auth', 'login', 'link');
    return json(await nextStep(env), 200, { 'Set-Cookie': await createSession(env, true), 'Cache-Control': 'no-store' });
  }

  if (path === '/api/auth/passkey/options') {
    const creds = (await env.DB.prepare("SELECT id, transports FROM admin_credentials WHERE kind = 'passkey'").all<CredRow>()).results;
    if (!creds.length) return error(404, 'no fingerprint saved');
    const options = await generateAuthenticationOptions({
      rpID: rp(req).id,
      allowCredentials: creds.map((c) => ({ id: c.id, transports: transports(c.transports) })),
      userVerification: 'required',
    });
    return json(options, 200, { 'Set-Cookie': await saveChallenge(env, options.challenge, 'login'), 'Cache-Control': 'no-store' });
  }

  if (path === '/api/auth/passkey/verify') {
    const body = await readJson<{ response?: { id?: string } }>(req, 16384);
    const challenge = await takeChallenge(req, env, 'login');
    const id = body?.response?.id;
    const cred = id ? await env.DB.prepare("SELECT * FROM admin_credentials WHERE kind = 'passkey' AND id = ?").bind(id).first<CredRow>() : null;
    let verified = false, newCounter = 0;
    if (challenge && cred && body?.response) {
      try {
        const r = await verifyAuthenticationResponse({
          response: body.response as never,
          expectedChallenge: challenge,
          expectedOrigin: rp(req).origin,
          expectedRPID: rp(req).id,
          credential: { id: cred.id, publicKey: fromB64url(cred.public_key), counter: cred.counter, transports: transports(cred.transports) },
          requireUserVerification: true,
        });
        verified = r.verified;
        newCounter = r.authenticationInfo.newCounter;
      } catch { verified = false; }
    }
    if (!verified || !cred) {
      await audit(env, 'auth', 'login_failed', 'passkey');
      return error(401, 'sign-in failed', { 'Set-Cookie': clearChallenge });
    }
    await env.DB.prepare("UPDATE admin_credentials SET counter = ?, last_used_at = datetime('now') WHERE id = ?").bind(newCounter, cred.id).run();
    await audit(env, 'auth', 'login', 'passkey');
    const res = json(await nextStep(env), 200, { 'Cache-Control': 'no-store' });
    res.headers.append('Set-Cookie', await createSession(env, true));
    res.headers.append('Set-Cookie', clearChallenge);
    return res;
  }
  return error(404, 'not found');
}

/** Passkey management (signed-in only): /api/admin/passkeys* */
export async function passkeyRoute(req: Request, env: Env, path: string): Promise<Response> {
  if (path === '/api/admin/passkeys' && req.method === 'GET') {
    const rows = (await env.DB.prepare("SELECT id, label, created_at, last_used_at FROM admin_credentials WHERE kind = 'passkey' ORDER BY created_at").all()).results;
    return json(rows, 200, { 'Cache-Control': 'no-store' });
  }
  if (path === '/api/admin/passkeys/options' && req.method === 'POST') {
    const existing = (await env.DB.prepare("SELECT id, transports FROM admin_credentials WHERE kind = 'passkey'").all<CredRow>()).results;
    if (existing.length >= 10) return error(400, 'passkey limit reached');
    const options = await generateRegistrationOptions({
      rpName: 'Portfolio editor',
      rpID: rp(req).id,
      userName: 'owner',
      userDisplayName: 'Portfolio owner',
      userID: new TextEncoder().encode('portfolio-owner'),
      attestationType: 'none',
      excludeCredentials: existing.map((c) => ({ id: c.id, transports: transports(c.transports) })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
    });
    return json(options, 200, { 'Set-Cookie': await saveChallenge(env, options.challenge, 'register'), 'Cache-Control': 'no-store' });
  }
  if (path === '/api/admin/passkeys/verify' && req.method === 'POST') {
    const body = await readJson<{ response?: unknown; label?: string }>(req, 16384);
    const challenge = await takeChallenge(req, env, 'register');
    if (!challenge || !body?.response) return error(400, 'registration expired, try again');
    try {
      const r = await verifyRegistrationResponse({
        response: body.response as never,
        expectedChallenge: challenge,
        expectedOrigin: rp(req).origin,
        expectedRPID: rp(req).id,
        requireUserVerification: true,
      });
      if (!r.verified || !r.registrationInfo) return error(400, 'passkey not verified');
      const c = r.registrationInfo.credential;
      const label = String(body.label ?? 'Passkey').slice(0, 60);
      await env.DB.prepare("INSERT INTO admin_credentials (id, kind, public_key, counter, label, transports) VALUES (?, 'passkey', ?, ?, ?, ?)")
        .bind(c.id, b64url(c.publicKey), c.counter, label, JSON.stringify(c.transports ?? [])).run();
      await audit(env, 'admin_credentials', 'insert', c.id, undefined, { label });
      return json({ ok: true }, 201, { 'Set-Cookie': clearChallenge });
    } catch {
      return error(400, 'passkey not verified');
    }
  }
  const del = path.match(/^\/api\/admin\/passkeys\/([A-Za-z0-9_-]{1,512})$/);
  if (del && req.method === 'DELETE') {
    const r = await env.DB.prepare("DELETE FROM admin_credentials WHERE kind = 'passkey' AND id = ?").bind(del[1]).run();
    if (!r.meta.changes) return error(404, 'not found');
    await audit(env, 'admin_credentials', 'delete', del[1]);
    return json({ ok: true });
  }
  return error(404, 'not found');
}

/** Signed-in only: a one-time link for signing in on another device (shown as a QR code). */
export async function newLink(env: Env): Promise<Response> {
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_links'),
    env.DB.prepare("INSERT INTO login_links (token_hash, expires_at) VALUES (?, datetime('now', '+10 minutes'))").bind(await sha256(token)),
  ]);
  return json({ token }, 201, { 'Cache-Control': 'no-store' });
}
