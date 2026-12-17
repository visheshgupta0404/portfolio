import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import { totp } from '../worker/crypto';
import { githubUser } from '../worker/github';
import { ORIGIN, startWorker, TEST } from './worker-setup';

let env: Env;
let call: Awaited<ReturnType<typeof startWorker>>['call'];
let stop: () => Promise<void>;
let ipN = 0;
beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });

const ip = () => `10.5.0.${++ipN}`;
const post = (path: string, body: unknown, extra: Record<string, string> = {}) =>
  call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', 'CF-Connecting-IP': ip(), ...extra }, body: JSON.stringify(body) });
const count = async (sql: string) => (await env.DB.prepare(sql).first<{ n: number }>())!.n;

async function signIn(): Promise<string> {
  await env.DB.prepare("DELETE FROM rate_limits WHERE key = 'totp:last'").run();
  const res = await post('/api/auth/backup', { setupCode: TEST.SETUP_CODE, code: await totp(TEST.TOTP_SECRET, Math.floor(Date.now() / 30000)) });
  expect(res.status).toBe(200);
  return res.headers.get('set-cookie')!.split(';')[0];
}
const as = (cookie: string, method = 'GET', body?: unknown) => ({
  method, headers: { Cookie: cookie, Origin: ORIGIN, 'X-PF': '1', 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const good = { name: 'Asha', email: 'asha@example.com', message: 'Hello, I would like to talk about an internship.', website: '', elapsed: 9000 };

describe('contact form', () => {
  it('needs same-origin + header (CSRF) and only accepts POST', async () => {
    expect((await call('/api/contact', { method: 'POST', body: JSON.stringify(good), headers: { Origin: 'https://evil.example', 'X-PF': '1' } })).status).toBe(403);
    expect((await call('/api/contact', { method: 'POST', body: JSON.stringify(good), headers: { Origin: ORIGIN } })).status).toBe(403);
    expect((await call('/api/contact')).status).toBe(405);
  });

  it('stores a valid message', async () => {
    const before = await count('SELECT COUNT(*) AS n FROM messages');
    expect((await post('/api/contact', good)).status).toBe(201);
    expect(await count('SELECT COUNT(*) AS n FROM messages')).toBe(before + 1);
  });

  it('silently drops bots (honeypot filled or submitted too fast)', async () => {
    const before = await count('SELECT COUNT(*) AS n FROM messages');
    expect((await post('/api/contact', { ...good, website: 'http://spam.example' })).status).toBe(200);
    expect((await post('/api/contact', { ...good, elapsed: 400 })).status).toBe(200);
    expect(await count('SELECT COUNT(*) AS n FROM messages')).toBe(before);
  });

  it('rejects bad input', async () => {
    expect((await post('/api/contact', { ...good, email: 'not-an-email' })).status).toBe(400);
    expect((await post('/api/contact', { ...good, message: 'hi' })).status).toBe(400);
    expect((await post('/api/contact', { ...good, message: 'x'.repeat(4001) })).status).toBe(400);
    expect((await post('/api/contact', { ...good, name: '' })).status).toBe(400);
    expect((await post('/api/contact', { ...good, email: 'a@b.co\r\nBcc: x@y.z' })).status).toBe(400);
  });

  it('rate-limits one visitor to 3 messages an hour', async () => {
    const who = { 'CF-Connecting-IP': '10.9.9.9' };
    for (let i = 0; i < 3; i++) expect((await post('/api/contact', good, who)).status).toBe(201);
    expect((await post('/api/contact', good, who)).status).toBe(429);
  });
});

describe('private analytics', () => {
  it('counts views and unique visitors without storing IPs', async () => {
    const h = { 'User-Agent': 'test-ua' };
    expect((await post('/api/event', { name: 'view', label: '/' }, { ...h, 'CF-Connecting-IP': '10.7.0.1' })).status).toBe(204);
    await post('/api/event', { name: 'view', label: '/' }, { ...h, 'CF-Connecting-IP': '10.7.0.1' });
    await post('/api/event', { name: 'view', label: '/' }, { ...h, 'CF-Connecting-IP': '10.7.0.2' });
    expect(await count("SELECT SUM(count) AS n FROM stats WHERE kind = 'view'")).toBe(3);
    expect(await count("SELECT SUM(count) AS n FROM stats WHERE kind = 'visitor'")).toBe(2);
    const stored = JSON.stringify((await env.DB.prepare('SELECT * FROM visitors').all()).results);
    expect(stored).not.toContain('10.7.0.1');
  });

  it('ignores unknown events and honours Do-Not-Track / GPC', async () => {
    const before = await count('SELECT COALESCE(SUM(count), 0) AS n FROM stats');
    await post('/api/event', { name: 'drop table', label: 'x' });
    await post('/api/event', { name: 'resume' }, { DNT: '1' });
    await post('/api/event', { name: 'resume' }, { 'Sec-GPC': '1' });
    expect(await count('SELECT COALESCE(SUM(count), 0) AS n FROM stats')).toBe(before);
    await post('/api/event', { name: 'project', label: 'FixOnce<script>' });
    expect(await count("SELECT COUNT(*) AS n FROM stats WHERE name = 'project:fixoncescript'")).toBe(1);
  });
});

describe('editor: inbox, stats, undo, project pages', () => {
  it('keeps messages and stats private', async () => {
    expect((await call('/api/admin/messages')).status).toBe(401);
    expect((await call('/api/admin/stats')).status).toBe(401);
    expect((await call('/api/admin/github/repos')).status).toBe(401);
  });

  it('lists, marks and deletes messages', async () => {
    const c = await signIn();
    const list = await (await call('/api/admin/messages', as(c))).json() as { id: number; email: string }[];
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).not.toHaveProperty('ip_hash');
    expect((await call(`/api/admin/messages/${list[0].id}`, as(c, 'PUT', { handled: true }))).status).toBe(200);
    expect((await call(`/api/admin/messages/${list[0].id}`, as(c, 'PUT', { handled: 'yes' }))).status).toBe(400);
    expect((await call(`/api/admin/messages/${list[0].id}`, as(c, 'DELETE'))).status).toBe(200);
    const s = await (await call('/api/admin/stats', as(c))).json() as { days: unknown[] };
    expect(s.days.length).toBeGreaterThan(0);
  });

  it('undoes an edit, a create and a delete', async () => {
    const c = await signIn();
    const lastAudit = async () => (await env.DB.prepare('SELECT id FROM audit_log ORDER BY id DESC LIMIT 1').first<{ id: number }>())!.id;
    const title = async () => (await env.DB.prepare("SELECT title FROM projects WHERE slug = 'fixonce'").first<{ title: string }>())!.title;
    const id = (await env.DB.prepare("SELECT id FROM projects WHERE slug = 'fixonce'").first<{ id: number }>())!.id;

    expect((await call(`/api/admin/projects/${id}`, as(c, 'PUT', { title: 'Changed' }))).status).toBe(200);
    expect(await title()).toBe('Changed');
    expect((await call(`/api/admin/audit/${await lastAudit()}/undo`, as(c, 'POST', {}))).status).toBe(200);
    expect(await title()).toBe('FixOnce');

    const made = await (await call('/api/admin/skills', as(c, 'POST', { name: 'Undo-Test' }))).json() as { id: number };
    expect((await call(`/api/admin/audit/${await lastAudit()}/undo`, as(c, 'POST', {}))).status).toBe(200);
    expect(await env.DB.prepare('SELECT id FROM skills WHERE id = ?').bind(made.id).first()).toBeNull();

    expect((await call(`/api/admin/projects/${id}`, as(c, 'DELETE'))).status).toBe(200);
    expect((await call(`/api/admin/audit/${await lastAudit()}/undo`, as(c, 'POST', {}))).status).toBe(200);
    expect(await title()).toBe('FixOnce');
    expect((await call('/api/admin/audit/999999/undo', as(c, 'POST', {}))).status).toBe(400);
    expect((await call('/api/admin/audit/1/undo', { method: 'POST', headers: { Origin: ORIGIN, 'X-PF': '1' } })).status).toBe(401);
  });

  it('saves a project story page and rejects unsafe images', async () => {
    const c = await signIn();
    const id = (await env.DB.prepare("SELECT id FROM projects WHERE slug = 'fixonce'").first<{ id: number }>())!.id;
    expect((await call(`/api/admin/projects/${id}`, as(c, 'PUT', { details: '## Why\nBecause.', image: '/files/shot-1.png' }))).status).toBe(200);
    for (const image of ['https://evil.example/x.png', '//evil.example/x.png', 'javascript:alert(1)', '/a\\b.png']) {
      expect((await call(`/api/admin/projects/${id}`, as(c, 'PUT', { image }))).status).toBe(400);
    }
    expect((await call(`/api/admin/projects/${id}`, as(c, 'PUT', { details: 'x'.repeat(6001) }))).status).toBe(400);
    const content = await (await call('/api/content')).json() as { projects: { slug: string; details: string }[]; contact: object };
    expect(content.projects.find((p) => p.slug === 'fixonce')!.details).toContain('## Why');
    expect(content.contact).toEqual({ turnstileSiteKey: '' });
  });
});

describe('GitHub helpers', () => {
  it('only accepts real github.com profile URLs', () => {
    expect(githubUser('https://github.com/visheshgupta0404')).toBe('visheshgupta0404');
    expect(githubUser('https://github.com/visheshgupta0404/repo')).toBe('visheshgupta0404');
    expect(githubUser('https://evil.example/visheshgupta0404')).toBeNull();
    expect(githubUser('https://github.com/bad_name!')).toBeNull();
    expect(githubUser('http://github.com.evil.example/x')).toBeNull();
    expect(githubUser('not a url')).toBeNull();
  });
  it('refuses writes to the public endpoints', async () => {
    expect((await post('/api/github', {})).status).toBe(405);
  });
});
