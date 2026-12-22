import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import { newSalt, stretch, weakness } from '../src/editor/stretch';
import { fullSignIn, halfSignIn, ORIGIN, PASS, startWorker } from './worker-setup';

let env: Env;
let call: Awaited<ReturnType<typeof startWorker>>['call'];
let stop: () => Promise<void>;
beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });

const post = (path: string, body: unknown, cookie = '') =>
  call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', Cookie: cookie } });
const get = (path: string, cookie = '') => call(path, { headers: { Cookie: cookie } });
const cookieOf = (r: Response) => r.headers.get('set-cookie')!.split(';')[0];
const WRONG = 'w'.repeat(43);

describe('editor password (second lock)', () => {
  it('before any password exists, a link alone opens nothing', async () => {
    const half = await halfSignIn(call, env);
    expect(await (await get('/api/auth/session', half)).json()).toEqual({ admin: false, step: 'new' });
    for (const p of ['data', 'passkeys', 'messages', 'export', 'password']) expect((await get(`/api/admin/${p}`, half)).status).toBe(401);
    for (const p of ['link', 'passkeys/options', 'password']) expect((await post(`/api/admin/${p}`, {}, half)).status).toBe(401);
  });

  it('strangers cannot set, try or even learn about the password', async () => {
    expect((await post('/api/auth/password/new', PASS)).status).toBe(401);
    expect((await post('/api/auth/password', { proof: PASS.proof })).status).toBe(401);
    expect(await (await get('/api/auth/session')).json()).toEqual({ admin: false });
    expect((await call('/api/auth/password/new', { method: 'POST', body: JSON.stringify(PASS), headers: { Origin: 'https://evil.example', 'X-PF': '1' } })).status).toBe(403);
  });

  it('refuses malformed values', async () => {
    const half = await halfSignIn(call, env);
    for (const b of [null, {}, { salt: 'x', proof: PASS.proof }, { salt: PASS.salt, proof: 'my real password' }, { salt: 1, proof: 2 }]) expect((await post('/api/auth/password/new', b, half)).status).toBe(400);
  });

  it('sets it once, stores only a hash, and swaps the session', async () => {
    const half = await halfSignIn(call, env), other = await halfSignIn(call, env);
    const res = await post('/api/auth/password/new', PASS, half);
    expect(res.status).toBe(200);
    const open = cookieOf(res);
    expect(open).not.toBe(half);
    expect((await get('/api/admin/data', open)).status).toBe(200);
    expect((await get('/api/admin/data', half)).status).toBe(401);
    expect((await post('/api/auth/password/new', { ...PASS, proof: WRONG }, other)).status).toBe(409);   // can't be overwritten
    const row = await env.DB.prepare('SELECT * FROM editor_password').first();
    expect(JSON.stringify(row)).not.toContain(PASS.proof);
    const log = await env.DB.prepare("SELECT * FROM audit_log WHERE table_name = 'auth'").all();
    expect(JSON.stringify(log.results)).not.toContain(PASS.proof);
    expect(await (await get('/api/admin/export', open)).text()).not.toContain(String(row!.proof_hash));
  });

  it('a wrong password keeps it locked; the right one opens it', async () => {
    const half = await halfSignIn(call, env);
    expect(await (await get('/api/auth/session', half)).json()).toEqual({ admin: false, step: 'password', salt: PASS.salt });
    for (const proof of [WRONG, '', null, 5]) expect((await post('/api/auth/password', { proof }, half)).status).toBe(401);
    expect((await get('/api/admin/data', half)).status).toBe(401);
    expect((await get('/api/admin/data', cookieOf(await post('/api/auth/password', { proof: PASS.proof }, half)))).status).toBe(200);
  });

  it('stops guessing after 10 tries, even across new sessions, and even for the right password', async () => {
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await post('/api/auth/password', { proof: WRONG }, await halfSignIn(call, env))).status;
    expect(last).toBe(429);
    expect((await post('/api/auth/password', { proof: PASS.proof }, await halfSignIn(call, env))).status).toBe(429);
    await env.DB.prepare("DELETE FROM rate_limits WHERE key = 'pass:all'").run();   // what `npm run editor` does
  });

  it('a locked session expires', async () => {
    const half = await halfSignIn(call, env);
    await env.DB.prepare("UPDATE sessions SET expires_at = datetime('now', '-1 minute') WHERE locked = 1").run();
    expect((await post('/api/auth/password', { proof: PASS.proof }, half)).status).toBe(401);
  });

  it('changing it needs the current one and signs out every other device', async () => {
    const a = await fullSignIn(call, env), b = await fullSignIn(call, env);
    const next = { salt: 'T'.repeat(22), proof: 'n'.repeat(43) };
    expect((await post('/api/admin/password', { ...next, current: WRONG }, a)).status).toBe(400);
    expect((await get('/api/admin/data', b)).status).toBe(200);
    const res = await post('/api/admin/password', { ...next, current: PASS.proof }, a);
    expect(res.status).toBe(200);
    for (const old of [a, b]) expect((await get('/api/admin/data', old)).status).toBe(401);
    expect((await get('/api/admin/data', cookieOf(res))).status).toBe(200);
    const half = await halfSignIn(call, env);
    expect((await post('/api/auth/password', { proof: PASS.proof }, half)).status).toBe(401);
    expect((await post('/api/auth/password', { proof: next.proof }, half)).status).toBe(200);
  });
});

describe('trusted browsers', () => {
  const jar = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]);
  const trustOf = (r: Response) => jar(r).find((c) => c.startsWith('__Host-pf_browser='))!;
  const sessionOf = (r: Response) => jar(r).find((c) => c.startsWith('__Host-pf_session='))!;
  const NOW = { salt: 'T'.repeat(22), proof: 'n'.repeat(43) };   // set by the test above
  const setUp = async () => post('/api/auth/password', { proof: NOW.proof }, await halfSignIn(call, env));

  it('after one full sign-in, the password alone opens it there', async () => {
    const first = await setUp(), t = trustOf(first);
    expect(first.headers.getSetCookie().find((c) => c.startsWith('__Host-pf_browser='))).toMatch(/HttpOnly; Secure; SameSite=Strict/);
    expect((await get('/api/admin/data', t)).status).toBe(401);                    // the cookie alone opens nothing
    expect(await (await get('/api/auth/session', t)).json()).toEqual({ admin: false, step: 'password', salt: NOW.salt });
    expect((await post('/api/auth/password', { proof: WRONG }, t)).status).toBe(401);
    const again = await post('/api/auth/password', { proof: NOW.proof }, t);
    expect(again.status).toBe(200);
    expect((await get('/api/admin/data', sessionOf(again))).status).toBe(200);
    expect((await post('/api/auth/password', { proof: NOW.proof }, t)).status).toBe(401);   // old cookie replaced
    const rows = JSON.stringify((await env.DB.prepare('SELECT * FROM trusted_browsers').all()).results);
    expect(rows).not.toContain(trustOf(again).split('=')[1]);
  });

  it('the right password is refused in any other browser', async () => {
    for (const c of ['', '__Host-pf_browser=made-up', `__Host-pf_browser=${'A'.repeat(43)}`]) {
      expect((await post('/api/auth/password', { proof: NOW.proof }, c)).status).toBe(401);
      expect(await (await get('/api/auth/session', c)).json()).toEqual({ admin: false });
    }
  });

  it('a trusted browser is still limited to 10 wrong tries', async () => {
    const t = trustOf(await setUp());
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await post('/api/auth/password', { proof: WRONG }, t)).status;
    expect(last).toBe(429);
    await env.DB.prepare("DELETE FROM rate_limits WHERE key = 'pass:all'").run();
  });

  it('can be removed, expires, and cannot set a first password by itself', async () => {
    const a = await setUp(), b = await setUp();
    const mine = `${sessionOf(a)}; ${trustOf(a)}`;
    const list = await (await get('/api/admin/browsers', mine)).json() as { id: number; here: boolean }[];
    expect(list.filter((x) => x.here).length).toBe(1);
    expect((await get('/api/admin/browsers', trustOf(b))).status).toBe(401);
    const bId = (await env.DB.prepare('SELECT MAX(id) AS id FROM trusted_browsers').first<{ id: number }>())!.id;
    const del = await call(`/api/admin/browsers/${bId}`, { method: 'DELETE', headers: { Origin: ORIGIN, 'X-PF': '1', Cookie: mine } });
    expect(del.status).toBe(200);
    expect((await get('/api/admin/data', sessionOf(b))).status).toBe(401);
    expect((await post('/api/auth/password', { proof: NOW.proof }, trustOf(b))).status).toBe(401);
    expect((await get('/api/admin/data', mine)).status).toBe(200);
    await env.DB.prepare('DELETE FROM editor_password').run();
    expect((await post('/api/auth/password/new', NOW, trustOf(a))).status).toBe(401);
    expect(await (await get('/api/auth/session', trustOf(a))).json()).toEqual({ admin: false });
    await env.DB.prepare("UPDATE trusted_browsers SET expires_at = datetime('now', '-1 minute')").run();
    expect((await post('/api/auth/password', { proof: NOW.proof }, trustOf(a))).status).toBe(401);
  });
});

describe('password in the browser', () => {
  it('stretches the same way every time, and differently per salt and password', async () => {
    const salt = newSalt();
    expect(salt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const one = await stretch('three random words', salt);
    expect(one).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await stretch('three random words', salt)).toBe(one);
    expect(await stretch('three random wordS', salt)).not.toBe(one);
    expect(await stretch('three random words', newSalt())).not.toBe(one);
  });
  it('refuses weak passwords', () => {
    for (const p of ['', 'short', 'aaaaaaaaaaaa', 'Password2026', 'vishesh-2026', '1234567890']) expect(weakness(p)).not.toBe('');
    expect(weakness('copper lantern river')).toBe('');
  });
});
