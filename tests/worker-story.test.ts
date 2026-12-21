import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import { totp } from '../worker/crypto';
import { ORIGIN, startWorker, TEST } from './worker-setup';

let env: Env;
let call: Awaited<ReturnType<typeof startWorker>>['call'];
let stop: () => Promise<void>;
beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });

async function signIn(): Promise<string> {
  await env.DB.prepare("DELETE FROM rate_limits WHERE key = 'totp:last'").run();
  const code = await totp(TEST.TOTP_SECRET, Math.floor(Date.now() / 30000));
  const res = await call('/api/auth/backup', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', 'CF-Connecting-IP': '10.9.0.1' }, body: JSON.stringify({ setupCode: TEST.SETUP_CODE, code }) });
  expect(res.status).toBe(200);
  return res.headers.get('set-cookie')!.split(';')[0];
}
const as = (cookie: string, method = 'GET', body?: unknown) => ({
  method, headers: { Cookie: cookie, Origin: ORIGIN, 'X-PF': '1', 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const content = async () => (await call('/api/content')).json() as Promise<Record<string, unknown>>;

describe('apartment story content', () => {
  it('starts empty: no Game Over, no testimonials', async () => {
    const c = await content();
    expect(c.gameOver).toBeNull();
    expect(c.timeline).toEqual([]); expect(c.testimonials).toEqual([]); expect(c.certificates).toEqual([]);
  });

  it('needs a session to write', async () => {
    expect((await call('/api/admin/timeline', { method: 'POST', headers: { Origin: ORIGIN, 'X-PF': '1', 'Content-Type': 'application/json' }, body: '{"year":"2024","title":"x"}' })).status).toBe(401);
  });

  it('saves timeline, certificates and the Game Over story; testimonials stay hidden until ticked', async () => {
    const ck = await signIn();
    expect((await call('/api/admin/timeline', as(ck, 'POST', { year: '2024', title: 'Joined BMU' }))).status).toBe(201);
    expect((await call('/api/admin/certificates', as(ck, 'POST', { title: 'Cert A', url: '/files/a.pdf' }))).status).toBe(201);
    const t = await (await call('/api/admin/testimonials', as(ck, 'POST', { quote: 'Great teammate.', who: 'A. Person' }))).json() as { id: number; visible: number };
    expect(t.visible).toBe(0);
    let c = await content();
    expect(c.testimonials).toEqual([]);
    expect((await call(`/api/admin/testimonials/${t.id}`, as(ck, 'PUT', { visible: true }))).status).toBe(200);
    expect((await call('/api/admin/story', as(ck, 'PUT', { gameover_body: 'My first deploy broke prod.', gameover_visible: true }))).status).toBe(200);
    c = await content();
    expect(c.timeline).toEqual([{ year: '2024', title: 'Joined BMU' }]);
    expect(c.testimonials).toEqual([{ quote: 'Great teammate.', who: 'A. Person' }]);
    expect((c.gameOver as { body: string }).body).toBe('My first deploy broke prod.');
  });

  it('rejects bad input (allow-list, lengths, unsafe links)', async () => {
    const ck = await signIn();
    expect((await call('/api/admin/timeline', as(ck, 'POST', { year: '2024', title: 'x', evil: 1 }))).status).toBe(400);
    expect((await call('/api/admin/timeline', as(ck, 'POST', { year: '1234567890123', title: 'x' }))).status).toBe(400);
    expect((await call('/api/admin/certificates', as(ck, 'POST', { title: 'x', url: 'javascript:alert(1)' }))).status).toBe(400);
    expect((await call('/api/admin/story', as(ck, 'PUT', { gameover_body: 'x'.repeat(801) }))).status).toBe(400);
  });
});

describe('/resume Essentials page', () => {
  it('is server-rendered, strict CSP, no 3D, escapes content', async () => {
    const res = await call('/resume');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const csp = res.headers.get('content-security-policy')!;
    expect(csp).toContain("script-src 'self'"); expect(csp).toContain("frame-ancestors 'none'"); expect(csp).not.toContain('unsafe');
    const html = await res.text();
    expect(html).toContain('Enter the apartment');
    expect(html).not.toMatch(/style=/);
    expect(html).not.toContain('<canvas');
  });
  it('escapes HTML that someone typed into a field', async () => {
    const { renderResume } = await import('../worker/resume');
    const c = await (await call('/api/content')).json() as Parameters<typeof renderResume>[0];
    c.profile.name = '<img src=x onerror=alert(1)>';
    c.education = '"><script>alert(1)</script>';
    const html = renderResume(c, 'https://x.test');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>alert');
  });
  it('only accepts GET/HEAD', async () => {
    expect((await call('/resume', { method: 'POST' })).status).toBe(405);
  });
});

describe('live features', () => {
  it('visitor counter returns a number and is rate limited', async () => {
    const r = await call('/api/visitors', { headers: { 'CF-Connecting-IP': '10.8.0.1' } });
    expect(r.status).toBe(200);
    expect(typeof ((await r.json()) as { total: number }).total).toBe('number');
    let last = 200;
    for (let i = 0; i < 35; i++) last = (await call('/api/visitors', { headers: { 'CF-Connecting-IP': '10.8.0.2' } })).status;
    expect(last).toBe(429);
  });
  it('"Currently" line is editable and public', async () => {
    const ck = await signIn();
    expect((await call('/api/admin/story', as(ck, 'PUT', { currently: 'Building a 3D portfolio' }))).status).toBe(200);
    expect((await content()).currently).toBe('Building a 3D portfolio');
  });
});
