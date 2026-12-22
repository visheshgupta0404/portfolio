import { afterEach, describe, expect, it, vi } from 'vitest';
import { githubStats } from '../worker/github';
import type { Env } from '../worker/env';

const URL_ = 'https://github.com/someone';
const repo = (description: string) => ({ name: 'portfolio', description, language: 'TypeScript', stargazers_count: 0, html_url: '', pushed_at: '2026-12-22T15:32:06Z', fork: false, archived: false, homepage: null });
const saved = (complete: boolean | undefined, minutesAgo: number) => ({
  user: 'someone', repos: 1, stars: 0, languages: [], weeks: new Array(12).fill(0), calendar: { counts: [1], total: 1 },
  recent: [{ name: 'portfolio', description: 'old', language: '', stars: 0, url: '', pushed: '' }],
  ...(complete === undefined ? {} : { complete }), updated: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
});

function setup(start: unknown, reposOk: boolean) {
  let value = start;
  const env = { FILES: { get: async () => value, put: async (_k: string, v: string) => { value = JSON.parse(v); } } } as unknown as Env;
  const fetched = vi.fn(async (u: string | URL | Request) => {
    if (String(u).startsWith('https://api.github.com/')) return reposOk ? Response.json([repo('new')]) : new Response('rate limited', { status: 403 });
    return new Response('down', { status: 503 });
  });
  vi.stubGlobal('fetch', fetched);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  return { env, fetched };
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('GitHub refresh', () => {
  it('leaves a complete copy alone for an hour', async () => {
    const { env, fetched } = setup(saved(true, 50), true);
    expect((await githubStats(env, URL_))?.recent[0].description).toBe('old');
    expect(fetched).not.toHaveBeenCalled();
  });

  it('keeps the old repos when GitHub refuses, and marks the copy for an early retry', async () => {
    const { env } = setup(saved(true, 61), false);
    const s = await githubStats(env, URL_);
    expect(s?.recent[0].description).toBe('old');
    expect(s?.complete).toBe(false);
  });

  it.each([false, undefined])('retries an incomplete copy (%s) after five minutes, not before', async (complete) => {
    const early = setup(saved(complete, 4), true);
    expect((await githubStats(early.env, URL_))?.recent[0].description).toBe('old');
    expect(early.fetched).not.toHaveBeenCalled();
    const later = setup(saved(complete, 6), true);
    expect((await githubStats(later.env, URL_))?.recent[0].description).toBe('new');
  });
});
