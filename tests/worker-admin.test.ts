import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import { SHAPES, validShape } from '../worker/validate';
import { sniff } from '../worker/admin';
import { library } from '../src/particles/shapes/library';
import { makeLink, ORIGIN, startWorker, TEST } from './worker-setup';

let env: Env;
let call: Awaited<ReturnType<typeof startWorker>>['call'];
let stop: () => Promise<void>;
let ipN = 0;

beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });

/** Each test gets its own visitor IP so rate limits don't leak between tests. */
const visitor = () => `10.0.0.${++ipN}`;
const post = (path: string, body: unknown, extra: Record<string, string> = {}) =>
  call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', 'CF-Connecting-IP': visitor(), ...extra }, body: JSON.stringify(body) });

/** Signs in with a one-time link. */
async function signIn(): Promise<string> {
  const res = await post('/api/auth/link', { token: await makeLink(env) });
  expect(res.status).toBe(200);
  return res.headers.get('set-cookie')!.split(';')[0];
}
const as = (cookie: string, method = 'GET', body?: unknown) => ({
  method, headers: { Cookie: cookie, Origin: ORIGIN, 'X-PF': '1', 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

describe('sign-in', () => {
  it('blocks cross-site requests (CSRF), and does not use up the link', async () => {
    const token = await makeLink(env), body = JSON.stringify({ token });
    expect((await call('/api/auth/link', { method: 'POST', body, headers: { Origin: 'https://evil.example', 'X-PF': '1' } })).status).toBe(403);
    expect((await call('/api/auth/link', { method: 'POST', body, headers: { Origin: ORIGIN } })).status).toBe(403);
    expect((await call('/api/auth/link', { method: 'POST', body })).status).toBe(403);
    expect((await call('/api/auth/link')).status).toBe(405);
    expect((await post('/api/auth/link', { token })).status).toBe(200);
  });

  it('rejects wrong, expired and malformed links, and logs it', async () => {
    const old = await makeLink(env, '-1 minutes');
    for (const token of ['A'.repeat(43), old, '', 'x', null, 5, { a: 1 }, "' OR 1=1 --"]) expect((await post('/api/auth/link', { token })).status).toBe(401);
    const failed = await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'login_failed'").first<{ n: number }>();
    expect(failed!.n).toBeGreaterThanOrEqual(8);
  });

  it('works once, even when opened twice at the same moment', async () => {
    const token = await makeLink(env);
    const both = await Promise.all([post('/api/auth/link', { token }), post('/api/auth/link', { token })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
    expect((await post('/api/auth/link', { token })).status).toBe(401);
  });

  it('issues a locked-down session cookie and stores only hashes', async () => {
    const link = await makeLink(env);
    const plain = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_links WHERE token_hash = ?').bind(link).first<{ n: number }>();
    expect(plain!.n).toBe(0);
    const res = await post('/api/auth/link', { token: link });
    const c = res.headers.get('set-cookie')!;
    expect(c).toMatch(/^__Host-pf_session=[A-Za-z0-9_-]{40,}/);
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) expect(c).toContain(flag);
    expect(c).not.toContain('Domain=');
    const token = c.split(';')[0].split('=')[1];
    const raw = await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE token_hash = ?').bind(token).first<{ n: number }>();
    expect(raw!.n).toBe(0);
  });

  it('rate-limits guessing', async () => {
    const ip = '10.9.9.9';
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await post('/api/auth/link', { token: 'x' }, { 'CF-Connecting-IP': ip })).status;
    expect(last).toBe(429);
  });

  it('a sign-in lock does not block a real one-time link', async () => {
    const from = { 'CF-Connecting-IP': '10.9.9.8' };
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await post('/api/auth/passkey/options', {}, from)).status;
    expect(last).toBe(429);
    expect((await post('/api/auth/link', { token: await makeLink(env) }, from)).status).toBe(200);
  });

  it('only a signed-in editor can make a link for a phone, and it works once', async () => {
    expect((await post('/api/admin/link', {})).status).toBe(401);
    const res = await call('/api/admin/link', as(await signIn(), 'POST', {}));
    expect(res.status).toBe(201);
    const { token } = (await res.json()) as { token: string };
    expect((await post('/api/auth/link', { token })).status).toBe(200);
    expect((await post('/api/auth/link', { token })).status).toBe(401);
  });

  it('the old setup-code sign-in is gone', async () => {
    expect((await post('/api/auth/backup', { setupCode: 'x', code: '123456' })).status).toBe(404);
  });

  it('passkey sign-in needs a registered passkey and a valid response', async () => {
    expect((await post('/api/auth/passkey/options', {})).status).toBe(404);
    await env.DB.prepare("INSERT INTO admin_credentials (id, kind, public_key, label) VALUES ('fake-cred', 'passkey', 'AAAA', 'Test')").run();
    const opts = await post('/api/auth/passkey/options', {});
    expect(opts.status).toBe(200);
    expect(((await opts.json()) as { challenge: string }).challenge.length).toBeGreaterThan(20);
    const challengeCookie = opts.headers.get('set-cookie')!.split(';')[0];
    const bad = await post('/api/auth/passkey/verify', { response: { id: 'fake-cred', rawId: 'fake-cred', type: 'public-key', response: {} } }, { Cookie: challengeCookie });
    expect(bad.status).toBe(401);
    expect(bad.headers.get('set-cookie') ?? '').not.toContain('pf_session=');   // no session issued
    // The challenge was single use.
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM challenges').first<{ n: number }>();
    expect(n!.n).toBe(0);
    await env.DB.prepare("DELETE FROM admin_credentials WHERE id = 'fake-cred'").run();
  });

  it('rejects forged or expired session cookies', async () => {
    expect((await call('/api/admin/data', { headers: { Cookie: '__Host-pf_session=forged-token-value' } })).status).toBe(401);
    const cookie = await signIn();
    await env.DB.prepare("UPDATE sessions SET expires_at = datetime('now', '-1 minute')").run();
    expect((await call('/api/admin/data', as(cookie))).status).toBe(401);
  });

  it('sign-out ends the session', async () => {
    const cookie = await signIn();
    expect((await call('/api/admin/data', as(cookie))).status).toBe(200);
    expect((await call('/api/auth/logout', as(cookie, 'POST', {}))).status).toBe(200);
    expect((await call('/api/admin/data', as(cookie))).status).toBe(401);
  });
});

describe('editor writes', () => {
  let cookie = '';
  beforeAll(async () => { cookie = await signIn(); });

  it('needs the CSRF header even with a valid session', async () => {
    const res = await call('/api/admin/projects', { method: 'POST', headers: { Cookie: cookie, Origin: ORIGIN }, body: '{}' });
    expect(res.status).toBe(403);
  });

  it('sees hidden rows that the public cannot', async () => {
    const d = (await (await call('/api/admin/data', as(cookie))).json()) as { projects: { slug: string }[] };
    expect(d.projects.map((p) => p.slug)).toContain('trioplan');
  });

  it('rejects unsafe or unknown input', async () => {
    const bad = [
      { slug: 'x1', title: 'X', github: 'javascript:alert(1)' },
      { slug: 'x2', title: 'X', live: 'http://insecure.example' },
      { slug: 'x3', title: 'X', color: 'red' },
      { slug: 'X Bad', title: 'X' },
      { slug: 'x4', title: 'X', shape: '<script>' },
      { slug: 'x5', title: 'X', is_admin: true },
      { slug: 'x6', title: 'X', tech: 'not-a-list' },
      { slug: 'x7', title: 'X'.repeat(500) },
      { title: 'missing slug' },
    ];
    for (const b of bad) expect((await call('/api/admin/projects', as(cookie, 'POST', b))).status, JSON.stringify(b).slice(0, 60)).toBe(400);
    expect((await call('/api/admin/profile', as(cookie, 'PUT', { photo: '//evil.example/p.png' }))).status).toBe(400);
    expect((await call('/api/admin/settings', as(cookie, 'PUT', { particles: 10 }))).status).toBe(400);
    expect((await call('/api/admin/projects', { ...as(cookie, 'POST'), body: '{not json' })).status).toBe(400);
  });

  it('creates, publishes, reorders and deletes, purging nothing it should keep', async () => {
    const created = await call('/api/admin/projects', as(cookie, 'POST', { slug: 'new-thing', title: 'New Thing', visible: false, tech: ['Go'] }));
    expect(created.status).toBe(201);
    const row = (await created.json()) as { id: number };
    expect(await (await call('/api/content')).text()).not.toContain('new-thing');

    expect((await call(`/api/admin/projects/${row.id}`, as(cookie, 'PUT', { visible: true }))).status).toBe(200);
    expect(await (await call('/api/content')).text()).toContain('new-thing');

    expect((await call('/api/admin/projects', as(cookie, 'POST', { slug: 'new-thing', title: 'Dup' }))).status).toBe(409);

    const d = (await (await call('/api/admin/data', as(cookie))).json()) as { projects: { id: number }[] };
    const ids = d.projects.map((p) => p.id).reverse();
    expect((await call('/api/admin/projects/reorder', as(cookie, 'POST', { ids }))).status).toBe(200);
    expect((await call('/api/admin/projects/reorder', as(cookie, 'POST', { ids: ['1; DROP TABLE projects'] }))).status).toBe(400);

    expect((await call(`/api/admin/projects/${row.id}`, as(cookie, 'DELETE'))).status).toBe(200);
    expect((await call(`/api/admin/projects/${row.id}`, as(cookie, 'DELETE'))).status).toBe(404);

    const log = (await (await call('/api/admin/audit', as(cookie))).json()) as { action: string; table_name: string }[];
    for (const a of ['insert', 'update', 'delete']) expect(log.some((l) => l.action === a && l.table_name === 'projects')).toBe(true);
  });

  it('accepts real images/PDFs only, by content not by name', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const up = (bytes: Uint8Array, name: string) => {
      const fd = new FormData();
      fd.append('file', new Blob([bytes]), name);
      return call('/api/admin/files', { method: 'POST', headers: { Cookie: cookie, Origin: ORIGIN, 'X-PF': '1' }, body: fd });
    };
    expect((await up(new TextEncoder().encode('<script>alert(1)</script>'), 'photo.png')).status).toBe(415);
    const ok = await up(png, '../../Evil Name!.png');
    expect(ok.status).toBe(201);
    const { url, key } = (await ok.json()) as { url: string; key: string };
    expect(key).toMatch(/^evil-name-[a-z0-9]+\.png$/);
    const served = await call(url);
    expect(served.headers.get('content-type')).toBe('image/png');
    expect((await up(new Uint8Array(5 * 1024 * 1024 + 10), 'big.pdf')).status).toBe(413);
  });

  it("saves the picture of a PDF's first page next to that PDF, and only there", async () => {
    const pdf = new TextEncoder().encode('%PDF-1.4 test'), webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]);
    const up = async (bytes: Uint8Array, name: string, pageOf = '') => {
      const fd = new FormData();
      fd.append('file', new Blob([bytes]), name); if (pageOf) fd.append('pageOf', pageOf);
      return (await (await call('/api/admin/files', { method: 'POST', headers: { Cookie: cookie, Origin: ORIGIN, 'X-PF': '1' }, body: fd })).json()) as { key: string };
    };
    const { key } = await up(pdf, 'cv.pdf');
    expect((await up(webp, 'cv.webp', key)).key).toBe(key.replace('.pdf', '.webp'));
    // an unknown PDF, a path trick, or a file that is not a picture never picks its own name
    for (const [b, of] of [[webp, 'missing.pdf'], [webp, '../x.pdf'], [webp, 'visitors.json'], [pdf, key]] as const) expect((await up(b, 'cv.webp', of)).key).toMatch(/^cv-[a-z0-9]+\.(webp|pdf)$/);
  });

  it('passkey registration requires a session', async () => {
    expect((await post('/api/admin/passkeys/options', {})).status).toBe(401);
    const res = await call('/api/admin/passkeys/options', as(cookie, 'POST', {}));
    expect(res.status).toBe(200);
    const o = (await res.json()) as { rp: { id: string }; authenticatorSelection: { userVerification: string } };
    expect(o.rp.id).toBe('example.test');
    expect(o.authenticatorSelection.userVerification).toBe('required');
    expect((await call('/api/admin/passkeys/verify', as(cookie, 'POST', { response: { id: 'x' } }))).status).toBe(400);
  });
});

describe('hidden editor path', () => {
  it('redirects only the exact private path', async () => {
    const res = await call(`/${TEST.EDITOR_PATH}`);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/#editor');
    expect(res.headers.get('x-robots-tag')).toBe('noindex');
    expect((await call('/admin')).status).toBe(200);           // just the normal site
    expect(await (await call('/admin')).text()).toBe('static');
  });
});

describe('validation helpers', () => {
  it('shape list matches the particle library', () => {
    expect([...SHAPES].sort()).toEqual(Object.keys(library).sort());
    for (const ok of ['sphere', 'text:HELLO', "text:LET'S BUILD", 'github:commits', 'image:/files/me.webp']) expect(validShape(ok), ok).toBe(true);
    for (const bad of ['text:', 'image://evil.example/x.png', 'image:javascript:x', 'unknown', 'text:<b>x</b>']) expect(validShape(bad), bad).toBe(false);
  });
  it('sniffs file types from bytes', () => {
    expect(sniff(new TextEncoder().encode('%PDF-1.7'))?.type).toBe('application/pdf');
    expect(sniff(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))?.type).toBe('image/webp');
    expect(sniff(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
  });
});
