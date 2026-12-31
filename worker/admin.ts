import { githubUser, listRepos } from './github';
import { summary } from './stats';
import { backup, health, listBackups } from './ops';
import { shown } from '../src/data/home';
import type { Env } from './env';
import { readContent } from './content';
import { error, json } from './http';
import { readJson, newLink, passkeyRoute } from './auth';
import { audit } from './session';
import { changePassword } from './password';
import { trustedRoute } from './trusted';
import { validate, type Table } from './validate';

const LISTS = ['chapters', 'projects', 'skills', 'activities', 'timeline', 'testimonials', 'certificates'] as const;
type ListTable = (typeof LISTS)[number];
const MAX_UPLOAD = 5 * 1024 * 1024;

/** Detects the real file type from its first bytes (never trusts the name or the browser's claim). */
export function sniff(b: Uint8Array): { type: string; ext: string } | null {
  const s = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return { type: 'image/png', ext: 'png' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  if (s(4, 4) === 'ftyp' && (s(8, 4) === 'avif' || s(8, 4) === 'avis')) return { type: 'image/avif', ext: 'avif' };
  if (s(0, 5) === '%PDF-') return { type: 'application/pdf', ext: 'pdf' };
  return null;
}

async function purgeContentCache(req: Request) {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  await cache?.delete(new Request(new URL('/api/content', shown(new URL(req.url).origin)).toString()));
}

async function row(env: Env, table: string, id: string | number) {
  return env.DB.prepare(`SELECT * FROM ${table} WHERE ${table === 'blocks' ? 'key' : 'id'} = ?`).bind(id).first();
}

async function update(env: Env, table: Table, idCol: string, id: string | number, body: unknown): Promise<Response> {
  const v = validate(table, body, false);
  if ('error' in v) return error(400, v.error);
  const before = await row(env, table, id);
  if (!before) return error(404, 'not found');
  const cols = Object.keys(v.data);   // allow-listed by validate(), safe to place in SQL
  await env.DB.prepare(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = datetime('now') WHERE ${idCol} = ?`)
    .bind(...cols.map((c) => v.data[c]), id).run();
  const after = await row(env, table, id);
  await audit(env, table, 'update', String(id), before, after);
  return json(after);
}

function dbError(e: unknown): Response {
  const m = String(e instanceof Error ? e.message : e);
  if (m.includes('UNIQUE')) return error(409, 'that name or slug is already used');
  if (m.includes('CHECK')) return error(400, 'value rejected by database rules');
  console.error('admin write', m);
  return error(500, 'save failed');
}

async function upload(req: Request, env: Env): Promise<Response> {
  const len = Number(req.headers.get('Content-Length') ?? 0);
  if (len > MAX_UPLOAD + 4096) return error(413, 'file too large (max 5 MB)');
  let form: FormData;
  try { form = await req.formData(); } catch { return error(400, 'expected a file upload'); }
  const file = form.get('file');
  if (!file || typeof file === 'string') return error(400, 'no file');
  if (file.size > MAX_UPLOAD) return error(413, 'file too large (max 5 MB)');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return error(415, 'only PNG, JPEG, WebP, AVIF or PDF files');
  const base = (String(form.get('name') ?? file.name ?? 'file').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)) || 'file';
  // The picture of a PDF's first page is stored under the PDF's own name, so the site can find it.
  const pdf = String(form.get('pageOf') ?? '');
  const page = kind.type === 'image/webp' && /^[a-z0-9][a-z0-9._-]{0,80}\.pdf$/.test(pdf) && (await env.FILES.list({ prefix: pdf, limit: 1 })).keys[0]?.name === pdf;
  const key = page ? pdf.replace(/pdf$/, 'webp') : `${base}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}.${kind.ext}`;
  await env.FILES.put(key, bytes, { metadata: { type: kind.type, size: bytes.length, at: new Date().toISOString() } });
  await audit(env, 'files', 'upload', key, undefined, { type: kind.type, size: bytes.length });
  return json({ url: `/files/${key}`, key, type: kind.type }, 201);
}

const UNDOABLE = new Set(['profile', 'settings', 'blocks', 'chapters', 'projects', 'skills', 'activities', 'timeline', 'testimonials', 'certificates', 'story']);

/** Reverses one audited change: an insert is deleted, an update or delete gets its old row back. */
async function undo(env: Env, auditId: number): Promise<Response> {
  const a = await env.DB.prepare('SELECT table_name, action, row_id, old_row FROM audit_log WHERE id = ?').bind(auditId)
    .first<{ table_name: string; action: string; row_id: string | null; old_row: string | null }>();
  if (!a || !UNDOABLE.has(a.table_name) || !a.row_id || a.row_id === 'reorder' || !['insert', 'update', 'delete'].includes(a.action)) {
    return error(400, 'this change cannot be undone');
  }
  const table = a.table_name;                          // allow-listed above
  const idCol = table === 'blocks' ? 'key' : 'id';
  const current = await row(env, table, a.row_id);
  if (a.action === 'insert') {
    if (!current) return error(409, 'already removed');
    await env.DB.prepare(`DELETE FROM ${table} WHERE ${idCol} = ?`).bind(a.row_id).run();
    await audit(env, table, 'delete', a.row_id, current);
    return json({ ok: true });
  }
  const old = JSON.parse(a.old_row ?? 'null') as Record<string, unknown> | null;
  if (!old) return error(400, 'nothing to restore');
  // Only real column names of this table go into SQL; values are bound and still checked by the schema.
  const known = new Set((await env.DB.prepare(`SELECT name FROM pragma_table_info('${table}')`).all<{ name: string }>()).results.map((c) => c.name));
  const cols = Object.keys(old).filter((c) => known.has(c));
  await env.DB.prepare(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
    .bind(...cols.map((c) => old[c] as string | number | null)).run();
  await audit(env, table, current ? 'update' : 'insert', a.row_id, current ?? undefined, old);
  return json({ ok: true });
}

/** All routes under /api/admin/ (session and CSRF already checked by the router). */
export async function adminRoute(req: Request, env: Env, path: string): Promise<Response> {
  const m = req.method;
  let res: Response | null = null;
  if (path.startsWith('/api/admin/passkeys')) return passkeyRoute(req, env, path);
  if (path === '/api/admin/link' && m === 'POST') return newLink(env);
  if (path.startsWith('/api/admin/browsers')) return trustedRoute(req, env, path);
  if (path === '/api/admin/password') return changePassword(req, env);

  if (path === '/api/admin/data' && m === 'GET') {
    const q = (t: string) => env.DB.prepare(`SELECT * FROM ${t} ORDER BY ${t === 'blocks' ? 'key' : t === 'profile' || t === 'settings' || t === 'story' ? 'id' : 'sort, id'}`);
    const [profile, settings, chapters, projects, skills, activities, blocks, timeline, testimonials, certificates, story] = await env.DB.batch(
      ['profile', 'settings', 'chapters', 'projects', 'skills', 'activities', 'blocks', 'timeline', 'testimonials', 'certificates', 'story'].map(q));
    return json({
      profile: profile.results[0], settings: settings.results[0], chapters: chapters.results, projects: projects.results,
      skills: skills.results, activities: activities.results, blocks: blocks.results,
      timeline: timeline.results, testimonials: testimonials.results, certificates: certificates.results, story: story.results[0],
    }, 200, { 'Cache-Control': 'no-store' });
  }
  if (path === '/api/admin/export' && m === 'GET') {
    return json(await readContent(env.DB, true), 200, { 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="content.json"' });
  }
  if (path === '/api/admin/audit' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, at, table_name, action, row_id FROM audit_log ORDER BY id DESC LIMIT 100').all()).results;
    return json(rows, 200, { 'Cache-Control': 'no-store' });
  }

  if (path === '/api/admin/messages' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, at, name, email, body, handled FROM messages ORDER BY id DESC LIMIT 200').all()).results;
    return json(rows, 200, { 'Cache-Control': 'no-store' });
  }
  const msg = path.match(/^\/api\/admin\/messages\/(\d{1,9})$/);
  if (msg && m === 'PUT') {
    const b = await readJson<{ handled?: unknown }>(req);
    if (typeof b?.handled !== 'boolean') return error(400, 'handled must be true or false');
    await env.DB.prepare('UPDATE messages SET handled = ? WHERE id = ?').bind(b.handled ? 1 : 0, Number(msg[1])).run();
    return json({ ok: true });
  }
  if (msg && m === 'DELETE') {
    await env.DB.prepare('DELETE FROM messages WHERE id = ?').bind(Number(msg[1])).run();
    return json({ ok: true });
  }
  if (path === '/api/admin/backups' && m === 'GET') return json(await listBackups(env), 200, { 'Cache-Control': 'no-store' });
  if (path === '/api/admin/backups' && m === 'POST') {
    const key = await backup(env, 'manual');
    await audit(env, 'backups', 'insert', key);
    return json({ ok: true, date: key.slice(7) }, 201);
  }
  const bk = path.match(/^\/api\/admin\/backups\/(\d{4}-\d{2}-\d{2})$/);
  if (bk && m === 'GET') {
    const body = await env.FILES.get(`backup:${bk[1]}`);
    if (!body) return error(404, 'not found');
    return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="portfolio-backup-${bk[1]}.json"`, 'X-Content-Type-Options': 'nosniff' } });
  }
  if (path === '/api/admin/health' && m === 'GET') {
    const errors = (await env.DB.prepare('SELECT id, at, message, source, stack, browser, count FROM client_errors ORDER BY at DESC LIMIT 50').all()).results;
    const backups = await listBackups(env);
    return json({ ...(await health(env)), lastBackup: backups[0]?.date ?? null, errors }, 200, { 'Cache-Control': 'no-store' });
  }
  if (path === '/api/admin/health/errors' && m === 'DELETE') {
    await env.DB.prepare('DELETE FROM client_errors').run();
    return json({ ok: true });
  }
  if (path === '/api/admin/stats' && m === 'GET') return json(await summary(env, 30), 200, { 'Cache-Control': 'no-store' });

  // GitHub import: lists your public repos that are not on the site yet. Adding one goes through the normal (validated) POST.
  if (path === '/api/admin/github/repos' && m === 'GET') {
    const profile = await env.DB.prepare('SELECT github FROM profile WHERE id = 1').first<{ github: string }>();
    const user = githubUser(profile?.github ?? '');
    if (!user) return error(400, 'set your GitHub URL in Profile first');
    try {
      const repos = (await listRepos(env, user)).filter((r) => !r.fork && !r.archived);
      const have = new Set((await env.DB.prepare('SELECT github FROM projects').all<{ github: string }>()).results.map((r) => r.github.toLowerCase().replace(/\/$/, '')));
      return json(repos.map((r) => ({
        name: r.name.slice(0, 60), description: (r.description ?? '').slice(0, 300), language: (r.language ?? '').slice(0, 30),
        topics: (r.topics ?? []).slice(0, 8).map((t) => t.slice(0, 30)), homepage: (r.homepage ?? '').slice(0, 300),
        url: `https://github.com/${user}/${r.name}`, stars: r.stargazers_count | 0,
        added: have.has(`https://github.com/${user}/${r.name}`.toLowerCase()),
      })), 200, { 'Cache-Control': 'no-store' });
    } catch (e) {
      console.warn('github import', e);
      return error(502, 'GitHub is not responding, try again later');
    }
  }

  // Undo one change from the log.
  const undoM = path.match(/^\/api\/admin\/audit\/(\d{1,9})\/undo$/);
  if (undoM && m === 'POST') {
    try { res = await undo(env, Number(undoM[1])); } catch (e) { return dbError(e); }
    if (res.ok) await purgeContentCache(req);
    return res;
  }

  // Files
  if (path === '/api/admin/files' && m === 'POST') return upload(req, env);
  if (path === '/api/admin/files' && m === 'GET') {
    const list = await env.FILES.list({ limit: 1000 });
    return json(list.keys.filter((k) => !k.name.includes(':')).slice(0, 200).map((k) => ({ key: k.name, url: `/files/${k.name}`, ...(k.metadata as object) })), 200, { 'Cache-Control': 'no-store' });
  }
  const fileDel = path.match(/^\/api\/admin\/files\/([a-z0-9][a-z0-9._-]{0,80})$/);
  if (fileDel && m === 'DELETE') {
    await env.FILES.delete(fileDel[1]);
    await audit(env, 'files', 'delete', fileDel[1]);
    return json({ ok: true });
  }

  try {
    // Single-row tables
    if ((path === '/api/admin/profile' || path === '/api/admin/settings' || path === '/api/admin/story') && m === 'PUT') {
      res = await update(env, path.slice(11) as Table, 'id', 1, await readJson(req));
    }
    const block = path.match(/^\/api\/admin\/blocks\/(github|beyond)$/);
    if (block && m === 'PUT') res = await update(env, 'blocks', 'key', block[1], await readJson(req));

    // List tables
    const list = path.match(/^\/api\/admin\/(chapters|projects|skills|activities|timeline|testimonials|certificates)(?:\/(\d{1,9}|reorder))?$/);
    if (list) {
      const table = list[1] as ListTable;
      const id = list[2];
      if (!id && m === 'POST') {
        const v = validate(table, await readJson(req), true);
        if ('error' in v) return error(400, v.error);
        const cols = Object.keys(v.data);
        const r = await env.DB.prepare(
          `INSERT INTO ${table} (${cols.join(', ')}, sort) VALUES (${cols.map(() => '?').join(', ')}, (SELECT COALESCE(MAX(sort), -1) + 1 FROM ${table})) RETURNING *`)
          .bind(...cols.map((c) => v.data[c])).first<{ id: number }>();
        await audit(env, table, 'insert', String(r?.id), undefined, r);
        res = json(r, 201);
      } else if (id === 'reorder' && m === 'POST') {
        const body = await readJson<{ ids?: unknown }>(req);
        const ids = body?.ids;
        if (!Array.isArray(ids) || ids.length > 200 || !ids.every((x) => Number.isInteger(x))) return error(400, 'ids must be a list of row ids');
        await env.DB.batch((ids as number[]).map((rid, i) => env.DB.prepare(`UPDATE ${table} SET sort = ? WHERE id = ?`).bind(i, rid)));
        await audit(env, table, 'update', 'reorder', undefined, ids);
        res = json({ ok: true });
      } else if (id && id !== 'reorder' && m === 'PUT') {
        res = await update(env, table, 'id', Number(id), await readJson(req));
      } else if (id && id !== 'reorder' && m === 'DELETE') {
        const before = await row(env, table, Number(id));
        if (!before) return error(404, 'not found');
        await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(Number(id)).run();
        await audit(env, table, 'delete', id, before);
        res = json({ ok: true });
      }
    }
  } catch (e) {
    return dbError(e);
  }
  if (!res) return error(404, 'not found');
  if (res.ok) await purgeContentCache(req);
  return res;
}
