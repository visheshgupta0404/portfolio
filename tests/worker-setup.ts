import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import worker from '../worker/index';
import type { Env } from '../worker/env';
import { randomToken, sha256 } from '../worker/crypto';

export const ORIGIN = 'https://example.test';
/** Test-only values (never used anywhere real). */
export const TEST = { EDITOR_PATH: 'test-door-1234' };

const statements = (file: string) =>
  readFileSync(file, 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
    .split(/;\s*\n/).map((s) => s.trim().replace(/;$/, '')).filter(Boolean);

/** Real Worker + throwaway local D1/KV (no network, no Cloudflare account). */
export async function startWorker() {
  const dir = mkdtempSync(join(tmpdir(), 'pf-d1-'));
  const proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.jsonc', persist: { path: dir }, remoteBindings: false });
  const env: Env = { ...proxy.env, ...TEST, ASSETS: { fetch: async () => new Response('static') } as unknown as Fetcher };
  for (const f of ['migrations/0001_schema.sql', 'migrations/0002_auth.sql', 'migrations/0003_extras.sql', 'migrations/0004_ops.sql', 'migrations/0005_story.sql', 'scripts/seed.sql', 'migrations/0006_case_studies.sql', 'migrations/0007_resume_file.sql', 'migrations/0008_resume_update.sql', 'migrations/0009_questos_retralytix.sql', 'migrations/0010_login_links.sql']) {
    await env.DB.batch(statements(f).map((s) => env.DB.prepare(s)));
  }
  const call = (path: string, init: RequestInit = {}) =>
    worker.fetch(new Request(`${ORIGIN}${path}`, init) as never, env, proxy.ctx as never);
  const stop = async () => { await proxy.dispose(); rmSync(dir, { recursive: true, force: true }); };
  return { env, call, stop };
}

/** Stores a one-time link the way `npm run editor` does, and returns its token. */
export async function makeLink(env: Env, life = '+10 minutes'): Promise<string> {
  const token = randomToken();
  await env.DB.prepare("INSERT INTO login_links (token_hash, expires_at) VALUES (?, datetime('now', ?))").bind(await sha256(token), life).run();
  return token;
}
