import type { Env } from './env';
import { readContent } from './content';
import { error, json } from './http';
import { readJson, passkeyRoute } from './auth';
import { audit } from './session';
import { validate, type Table } from './validate';

const LISTS = ['chapters', 'projects', 'skills', 'activities'] as const;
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
  await cache?.delete(new Request(new URL('/api/content', req.url).toString()));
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
  const key = `${base}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}.${kind.ext}`;
  await env.FILES.put(key, bytes, { metadata: { type: kind.type, size: bytes.length, at: new Date().toISOString() } });
  await audit(env, 'files', 'upload', key, undefined, { type: kind.type, size: bytes.length });
  return json({ url: `/files/${key}`, key, type: kind.type }, 201);
}

/** All routes under /api/admin/ (session and CSRF already checked by the router). */
export async function adminRoute(req: Request, env: Env, path: string): Promise<Response> {
  const m = req.method;
  if (path.startsWith('/api/admin/passkeys')) return passkeyRoute(req, env, path);

  if (path === '/api/admin/data' && m === 'GET') {
    const q = (t: string) => env.DB.prepare(`SELECT * FROM ${t} ORDER BY ${t === 'blocks' ? 'key' : t === 'profile' || t === 'settings' ? 'id' : 'sort, id'}`);
    const [profile, settings, chapters, projects, skills, activities, blocks] = await env.DB.batch(
      ['profile', 'settings', 'chapters', 'projects', 'skills', 'activities', 'blocks'].map(q));
    return json({
      profile: profile.results[0], settings: settings.results[0], chapters: chapters.results, projects: projects.results,
      skills: skills.results, activities: activities.results, blocks: blocks.results,
    }, 200, { 'Cache-Control': 'no-store' });
  }
  if (path === '/api/admin/export' && m === 'GET') {
    return json(await readContent(env.DB, true), 200, { 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="content.json"' });
  }
  if (path === '/api/admin/audit' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, at, table_name, action, row_id FROM audit_log ORDER BY id DESC LIMIT 100').all()).results;
    return json(rows, 200, { 'Cache-Control': 'no-store' });
  }

  // Files
  if (path === '/api/admin/files' && m === 'POST') return upload(req, env);
  if (path === '/api/admin/files' && m === 'GET') {
    const list = await env.FILES.list({ limit: 200 });
    return json(list.keys.map((k) => ({ key: k.name, url: `/files/${k.name}`, ...(k.metadata as object) })), 200, { 'Cache-Control': 'no-store' });
  }
  const fileDel = path.match(/^\/api\/admin\/files\/([a-z0-9][a-z0-9._-]{0,80})$/);
  if (fileDel && m === 'DELETE') {
    await env.FILES.delete(fileDel[1]);
    await audit(env, 'files', 'delete', fileDel[1]);
    return json({ ok: true });
  }

  let res: Response | null = null;
  try {
    // Single-row tables
    if ((path === '/api/admin/profile' || path === '/api/admin/settings') && m === 'PUT') {
      res = await update(env, path.slice(11) as Table, 'id', 1, await readJson(req));
    }
    const block = path.match(/^\/api\/admin\/blocks\/(github|beyond)$/);
    if (block && m === 'PUT') res = await update(env, 'blocks', 'key', block[1], await readJson(req));

    // List tables
    const list = path.match(/^\/api\/admin\/(chapters|projects|skills|activities)(?:\/(\d{1,9}|reorder))?$/);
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
