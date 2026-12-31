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
  for (const f of ['migrations/0001_schema.sql', 'migrations/0002_auth.sql', 'migrations/0003_extras.sql', 'migrations/0004_ops.sql', 'migrations/0005_story.sql', 'scripts/seed.sql', 'migrations/0006_case_studies.sql', 'migrations/0007_resume_file.sql', 'migrations/0008_resume_update.sql', 'migrations/0009_questos_retralytix.sql', 'migrations/0010_login_links.sql', 'migrations/0011_editor_password.sql', 'migrations/0012_trusted_browsers.sql', 'migrations/0013_content_dec.sql', 'migrations/0014_meeting_and_note.sql']) {
    await env.DB.batch(statements(f).map((s) => env.DB.prepare(s)));
  }
  const call = (path: string, init: RequestInit = {}, origin = ORIGIN) =>
    worker.fetch(new Request(`${origin}${path}`, init) as never, env, proxy.ctx as never);
  const stop = async () => { await proxy.dispose(); rmSync(dir, { recursive: true, force: true }); };
  return { env, call, stop };
}

/** Stores a one-time link the way `npm run editor` does, and returns its token. */
export async function makeLink(env: Env, life = '+10 minutes'): Promise<string> {
  const token = randomToken();
  await env.DB.prepare("INSERT INTO login_links (token_hash, expires_at) VALUES (?, datetime('now', ?))").bind(await sha256(token), life).run();
  return token;
}

/** Test-only stand-ins for the stretched password the browser sends. */
export const PASS = { salt: 'S'.repeat(22), proof: 'p'.repeat(43) };
type Call = Awaited<ReturnType<typeof startWorker>>['call'];
let visitorN = 0;
const send = (call: Call, path: string, body: unknown, cookie = '') => call(path, {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-PF': '1', 'CF-Connecting-IP': `10.77.0.${++visitorN}`, Cookie: cookie },
});
const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0];

/** First lock only: a one-time link. The session is still locked. */
export async function halfSignIn(call: Call, env: Env): Promise<string> {
  const res = await send(call, '/api/auth/link', { token: await makeLink(env) });
  if (res.status !== 200) throw new Error(`link: ${res.status}`);
  return cookieOf(res);
}

/** Both locks: link, then the password (set on first use). */
export async function fullSignIn(call: Call, env: Env): Promise<string> {
  const cookie = await halfSignIn(call, env);
  const { step } = await (await call('/api/auth/session', { headers: { Cookie: cookie } })).json() as { step: string };
  const res = await send(call, step === 'new' ? '/api/auth/password/new' : '/api/auth/password', step === 'new' ? PASS : { proof: PASS.proof }, cookie);
  if (res.status !== 200) throw new Error(`password: ${res.status}`);
  return cookieOf(res);
}
