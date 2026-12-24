import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fullSignIn, ORIGIN, startWorker } from './worker-setup';
import type { Content } from '../src/data/types';
import file from '../public/content.json';

let w: Awaited<ReturnType<typeof startWorker>>;
const get = async () => (await (await w.call('/api/content')).json()) as Content;
beforeAll(async () => { w = await startWorker(); }, 60000);
afterAll(() => w.stop());

describe('the December content update', () => {
  it('ends up with the same words as content.json', async () => {
    const c = await get();
    expect(c.profile.openTo).toBe(file.profile.openTo); expect(c.skills).toEqual(file.skills);
    const p = (s: string) => c.projects.find((x) => x.slug === s)!, q = (s: string) => file.projects.find((x) => x.slug === s)!;
    for (const s of ['fixonce', 'syncora', 'retralytix']) { expect(p(s).body, s).toBe(q(s).body); expect(p(s).image, s).toBe(q(s).image); expect(p(s).details?.replace(/\r/g, '').trim(), s).toBe(q(s).details?.trim()); }
    expect(c.beyond.items.some((i) => i.org === 'Social Media Club BMU · Jul 2025 – Jun 2026')).toBe(true);
  });
  it('serves a picture for each project and the finished role on the summary page', async () => {
    const page = await (await w.call('/resume')).text();
    expect(page).toContain('src="/projects/small/fixonce-fixed.webp"'); expect(page).toMatch(/Social Media Club BMU <span class="muted">Jul 2025 – Jun 2026 \(past\)/); expect(page).not.toContain('style=');
  });
  it('keeps the GitHub note private until it is ticked, and takes only a safe calendar link', async () => {
    expect(await get()).toMatchObject({ meeting: '', githubNote: '' });
    const Cookie = await fullSignIn(w.call, w.env);
    const put = (body: unknown) => w.call('/api/admin/story', { method: 'PUT', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', Cookie } });
    expect((await put({ github_note: 'Quiet months: a private repo.' })).status).toBe(200); expect((await get()).githubNote).toBe('');
    expect((await put({ github_note_visible: true, meeting_url: 'https://cal.com/x' })).status).toBe(200); expect(await get()).toMatchObject({ meeting: 'https://cal.com/x', githubNote: 'Quiet months: a private repo.' });
    expect((await put({ meeting_url: 'javascript:alert(1)' })).status).toBe(400);
  });
  it('still answers when the code is live before the migration', async () => {
    await w.env.DB.prepare('ALTER TABLE story DROP COLUMN github_note').run();
    const res = await w.call('/api/content?again'); expect(res.status).toBe(200); expect(((await res.json()) as Content).meeting).toBe('');
  });
});
