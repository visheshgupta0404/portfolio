import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../worker/env';
import type { Content } from '../src/data/types';
import { sha256 } from '../worker/crypto';
import { renderResume } from '../worker/resume';
import { validate } from '../worker/validate';
import { ORIGIN, startWorker } from './worker-setup';

let env: Env, call: Awaited<ReturnType<typeof startWorker>>['call'], stop: () => Promise<void>;
beforeAll(async () => { ({ env, call, stop } = await startWorker()); }, 60_000);
afterAll(async () => { await stop?.(); });
const post = (path: string, body: unknown, ip: string) => call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', 'CF-Connecting-IP': ip }, body: JSON.stringify(body) });
const good = { name: 'Asha', email: 'asha@example.com', message: 'Hello, I would like to talk about an internship.', website: '', elapsed: 9000 };
const rows = async (sql: string) => (await env.DB.prepare(sql).all<Record<string, unknown>>()).results;

describe('contact form limits', () => {
  it('does not count mistakes as messages', async () => {
    const who = '10.8.0.1';
    for (let i = 0; i < 5; i++) expect((await post('/api/contact', { ...good, email: 'oops' }, who)).status).toBe(400);
    for (let i = 0; i < 3; i++) expect((await post('/api/contact', good, who)).status).toBe(201);
    expect((await post('/api/contact', good, who)).status).toBe(429);
  });
  it('still stops a flood of mistakes', async () => {
    const seen = new Set<number>(); for (let i = 0; i < 22; i++) seen.add((await post('/api/contact', { ...good, email: 'oops' }, '10.8.0.2')).status);
    expect([...seen]).toEqual([400, 429]);
  });
  it('drops a message that does not say how long it took to write', async () => {
    const n = (await rows('SELECT id FROM messages')).length, { elapsed: _, ...rest } = good;
    expect((await post('/api/contact', rest, '10.8.0.3')).status).toBe(200); expect((await rows('SELECT id FROM messages')).length).toBe(n);
  });
});

describe('addresses are never kept', () => {
  it('stores nothing that can be traced back to one', async () => {
    const ip = '203.0.113.9'; await post('/api/contact', good, ip); await post('/api/event', { name: 'view', label: '/' }, ip);
    const plain = (await sha256(`ip:${ip}`)).slice(0, 32), all = JSON.stringify([await rows('SELECT * FROM rate_limits'), await rows('SELECT * FROM messages'), await rows('SELECT * FROM visitors')]);
    expect(all).not.toContain(ip); expect(all).not.toContain(plain);
    expect((await rows('SELECT ip_hash FROM messages')).every((r) => r.ip_hash === null)).toBe(true);
  });
  it('clears old days on the first visit of a new one', async () => {
    const old = await startWorker();   // nothing has been asked here today
    try {
      const run = (sql: string) => old.env.DB.prepare(sql).run(), n = async (t: string) => (await old.env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())!.n;
      await run("INSERT INTO salts (day, salt) VALUES ('2026-01-01', 'x')"); await run("INSERT INTO visitors (day, hash) VALUES ('2026-01-01', 'x')");
      await run("INSERT INTO rate_limits (key, count, window_start) VALUES ('event:old', 4, 1000)"); await run("INSERT INTO rate_limits (key, count, window_start) VALUES ('pass:all', 4, unixepoch())");
      expect((await old.call('/api/visitors')).status).toBe(200);
      expect(await n('salts')).toBe(1); expect(await n('visitors')).toBe(0);
      expect((await old.env.DB.prepare('SELECT key FROM rate_limits').all<{ key: string }>()).results.map((r) => r.key.split(':')[0]).sort()).toEqual(['pass', 'vis']);   // a running limit stays
    } finally { await old.stop(); }
  }, 60_000);
});

describe('saving', () => {
  it('refuses a name, title or list entry made of spaces', () => {
    expect(validate('profile', { name: '   ' }, false)).toEqual({ error: 'invalid name' });
    expect(validate('projects', { title: ' ', slug: 'x' }, true)).toEqual({ error: 'invalid title' });
    expect(validate('projects', { tech: [' '] }, false)).toEqual({ error: 'invalid tech' });
    expect(validate('profile', { name: ' Asha ' }, false)).toEqual({ data: { name: 'Asha' } });
    expect(validate('profile', { location: '' }, false)).toEqual({ data: { location: '' } });
  });
});

describe('the skills on the one-page summary', () => {
  it('know which project really uses them', async () => {
    const c = await (await call('/api/content')).json() as Content, html = renderResume(c, ORIGIN);
    const of = (title: string) => html.match(new RegExp(`data-skills="([^"]*)">(?:(?!</article>)[\\s\\S])*?<h3>${title}`))?.[1].split('|') ?? [];
    expect(of('RoleRadar')).toContain('github actions'); expect(of('RoleRadar')).toContain('git'); expect(of('RoleRadar')).toContain('sql');
    expect(of('Syncora')).toContain('javascript'); expect(of('Syncora')).toContain('react'); expect(of('Syncora')).not.toContain('java');
    expect(html).toContain('id="skill-note"');
  });
});
