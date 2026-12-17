import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import { totp } from '../worker/crypto';
import { escapeAttr } from '../worker/seo';
import worker from '../worker/index';
import { ORIGIN, startWorker, TEST } from './worker-setup';

let env: Env;
let call: Awaited<ReturnType<typeof startWorker>>['call'];
let stop: () => Promise<void>;
let n = 0;
beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });

const post = (path: string, body: unknown, extra: Record<string, string> = {}) =>
  call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', 'CF-Connecting-IP': `10.6.0.${++n}`, ...extra }, body: JSON.stringify(body) });
async function signIn(): Promise<string> {
  await env.DB.prepare("DELETE FROM rate_limits WHERE key = 'totp:last'").run();
  const res = await post('/api/auth/backup', { setupCode: TEST.SETUP_CODE, code: await totp(TEST.TOTP_SECRET, Math.floor(Date.now() / 30000)) });
  return res.headers.get('set-cookie')!.split(';')[0];
}
const as = (cookie: string, method = 'GET', body?: unknown) => ({
  method, headers: { Cookie: cookie, Origin: ORIGIN, 'X-PF': '1', 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
});

describe('SEO', () => {
  it('serves robots.txt and a sitemap with the site origin', async () => {
    const r = await (await call('/robots.txt')).text();
    expect(r).toContain('Disallow: /api/');
    expect(r).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    const s = await call('/sitemap.xml');
    expect(s.headers.get('content-type')).toContain('application/xml');
    expect(await s.text()).toContain(`<loc>${ORIGIN}/</loc>`);
  });

  it('escapes attribute text', () => {
    expect(escapeAttr('"><script>&')).toBe('&quot;&gt;&lt;script&gt;&amp;');
  });

  it('leaves non-HTML responses alone and handles the home page', async () => {
    // Test ASSETS returns plain text, so the page passes through unchanged.
    expect(await (await call('/')).text()).toBe('static');
  });
});

describe('error log', () => {
  it('stores browser errors without hosts or queries, deduplicated', async () => {
    const e = { message: 'boom', source: `${ORIGIN}/assets/index.js?token=abc`, stack: `Error: boom\n at f (${ORIGIN}/assets/index.js:1:2)` };
    expect((await post('/api/error', e)).status).toBe(204);
    await post('/api/error', e);
    const row = await env.DB.prepare('SELECT * FROM client_errors').first<{ source: string; stack: string; count: number }>();
    expect(row!.source).toBe('/assets/index.js');
    expect(row!.stack).not.toContain('example.test');
    expect(row!.count).toBe(2);
    await post('/api/error', { message: 'x', source: 'https://evil.example/a.js' });
    expect((await env.DB.prepare("SELECT source FROM client_errors WHERE message = 'x'").first<{ source: string }>())!.source).toBe('external');
  });
  it('needs CSRF headers and caps per visitor', async () => {
    expect((await call('/api/error', { method: 'POST', body: '{"message":"a"}' })).status).toBe(403);
    const who = { 'CF-Connecting-IP': '10.8.8.8' };
    for (let i = 0; i < 25; i++) await post('/api/error', { message: `m${i}` }, who);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM client_errors WHERE message LIKE 'm%'").first<{ n: number }>()).toEqual({ n: 20 });
  });
});

describe('health and backups', () => {
  it('reports database health publicly', async () => {
    const r = await call('/api/health');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, db: true });
  });

  it('keeps backups and the health page private', async () => {
    for (const p of ['/api/admin/backups', '/api/admin/health', '/api/admin/backups/2026-01-01']) expect((await call(p)).status).toBe(401);
  });

  it('makes, lists and downloads backups; cron does the same', async () => {
    const c = await signIn();
    const made = await (await call('/api/admin/backups', as(c, 'POST', {}))).json() as { date: string };
    const list = await (await call('/api/admin/backups', as(c))).json() as { date: string }[];
    expect(list[0].date).toBe(made.date);
    const dl = await call(`/api/admin/backups/${made.date}`, as(c));
    expect(dl.headers.get('content-disposition')).toContain('attachment');
    const data = await dl.json() as { content: { projects: unknown[] }; messages?: unknown };
    expect(data.content.projects.length).toBeGreaterThan(0);
    expect(data).not.toHaveProperty('messages');
    expect((await call('/api/admin/backups/../../x', as(c))).status).toBe(404);

    await env.FILES.delete(`backup:${made.date}`);
    const waits: Promise<unknown>[] = [];
    await worker.scheduled!({} as ScheduledController, env, { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException() {} } as unknown as ExecutionContext);
    await Promise.all(waits);
    expect(await env.FILES.get(`backup:${made.date}`)).not.toBeNull();

    const h = await (await call('/api/admin/health', as(c))).json() as { lastBackup: string; errors: unknown[] };
    expect(h.lastBackup).toBe(made.date);
  });

  it('hides internal KV keys from the Files list', async () => {
    const c = await signIn();
    await env.FILES.put('cache:github:x', '{}');
    const files = await (await call('/api/admin/files', as(c))).json() as { key: string }[];
    expect(files.some((f) => f.key.includes(':'))).toBe(false);
    expect((await call('/files/cache:github:x')).status).toBe(404);
  });
});
