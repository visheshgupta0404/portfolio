/** Allow-list validation for every editor write. Unknown fields are rejected, never ignored. */

export const SHAPES = ['sphere', 'torus', 'wave', 'cube', 'spark', 'exploded', 'network', 'check', 'checklist',
  'rings', 'radar', 'orbs3', 'teams', 'fireworks', 'code', 'helix', 'globe'] as const;

type Field =
  | { k: 'text'; max: number; min?: number; nullable?: boolean }
  | { k: 'url'; path?: boolean }
  | { k: 'path' }
  | { k: 'email' } | { k: 'color' } | { k: 'bool' } | { k: 'slug' } | { k: 'shape' }
  | { k: 'list'; items: number; len: number }
  | { k: 'int'; min: number; max: number } | { k: 'num'; min: number; max: number }
  | { k: 'enum'; values: string[] };

const t = (max: number, min = 0): Field => ({ k: 'text', max, min });

export const TABLES = {
  profile: { name: t(80, 1), headline: t(120), tagline: t(400), location: t(80), email: { k: 'email' }, github: { k: 'url' },
    linkedin: { k: 'url' }, leetcode: { k: 'url' }, photo: { k: 'url', path: true }, resume: { k: 'url', path: true }, open_to: t(200) },
  settings: { accent: { k: 'color' }, particles: { k: 'int', min: 4000, max: 60000 }, particle_size: { k: 'num', min: 0.6, max: 4 } },
  chapters: { slug: { k: 'slug' }, place: { k: 'enum', values: ['before', 'end'] }, eyebrow: t(60), title: t(120, 1),
    meta: { k: 'text', max: 200, nullable: true }, body: { k: 'list', items: 8, len: 1000 }, shape: { k: 'shape' }, color: { k: 'color' },
    show_skills: { k: 'bool' }, visible: { k: 'bool' } },
  projects: { slug: { k: 'slug' }, title: t(60, 1), subtitle: t(120), hook: t(300), body: t(2000), tech: { k: 'list', items: 16, len: 40 },
    github: { k: 'url' }, live: { k: 'url' }, shape: { k: 'shape' }, color: { k: 'color' }, featured: { k: 'bool' }, visible: { k: 'bool' },
    details: t(6000), image: { k: 'path' }, experience: { k: 'bool' } },
  skills: { name: t(30, 1), visible: { k: 'bool' } },
  activities: { role: t(80, 1), org: t(120, 1), visible: { k: 'bool' } },
  blocks: { title: t(120), body: t(600), shape: { k: 'shape' }, color: { k: 'color' }, visible: { k: 'bool' } },
  timeline: { year: t(12, 1), title: t(120, 1), visible: { k: 'bool' } },
  testimonials: { quote: t(400, 1), who: t(80, 1), visible: { k: 'bool' } },
  certificates: { title: t(120, 1), issuer: t(80), url: { k: 'url', path: true }, visible: { k: 'bool' } },
  story: { gameover_title: t(120), gameover_body: t(800), gameover_visible: { k: 'bool' }, education: t(300), currently: t(160),
    meeting_url: { k: 'url' }, github_note: t(200), github_note_visible: { k: 'bool' } },
} satisfies Record<string, Record<string, Field>>;

export type Table = keyof typeof TABLES;
/** Columns that must be present when creating a row. */
export const REQUIRED: Partial<Record<Table, string[]>> = {
  chapters: ['slug', 'title'], projects: ['slug', 'title'], skills: ['name'], activities: ['role', 'org'],
  timeline: ['year', 'title'], testimonials: ['quote', 'who'], certificates: ['title'],
};

export function safeLink(v: string, path = false): boolean {
  if (v === '') return true;
  if (path && v.startsWith('/') && !v.startsWith('//') && !v.includes('\\') && v.length <= 200) return true;
  if (v.length > 300 || /[\s<>"'`]/.test(v)) return false;
  try { return new URL(v).protocol === 'https:'; } catch { return false; }
}

export function validShape(v: string): boolean {
  if ((SHAPES as readonly string[]).includes(v)) return true;
  if (v === 'github:commits') return true;
  if (v.startsWith('text:')) return /^text:[\p{L}\p{N} '!?.,&+#-]{1,24}$/u.test(v);
  if (v.startsWith('image:')) return safeLink(v.slice(6), true) && v.slice(6).startsWith('/');
  return false;
}

function check(f: Field, v: unknown): { ok: true; v: unknown } | { ok: false } {
  switch (f.k) {
    case 'text':
      if (v === null && f.nullable) return { ok: true, v: null };
      return typeof v === 'string' && v.trim().length >= (f.min ?? 0) && v.length <= f.max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v) ? { ok: true, v: v.trim() } : { ok: false };
    case 'path': return typeof v === 'string' && (v === '' || (v.startsWith('/') && safeLink(v, true))) ? { ok: true, v } : { ok: false };
    case 'url': return typeof v === 'string' && safeLink(v.trim(), f.path) ? { ok: true, v: v.trim() } : { ok: false };
    case 'email': return typeof v === 'string' && v.length <= 200 && /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(v) ? { ok: true, v } : { ok: false };
    case 'color': return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? { ok: true, v } : { ok: false };
    case 'bool': return typeof v === 'boolean' ? { ok: true, v: v ? 1 : 0 } : { ok: false };
    case 'slug': return typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? { ok: true, v } : { ok: false };
    case 'shape': return typeof v === 'string' && validShape(v) ? { ok: true, v } : { ok: false };
    case 'enum': return typeof v === 'string' && f.values.includes(v) ? { ok: true, v } : { ok: false };
    case 'int': return Number.isInteger(v) && (v as number) >= f.min && (v as number) <= f.max ? { ok: true, v } : { ok: false };
    case 'num': return typeof v === 'number' && Number.isFinite(v) && v >= f.min && v <= f.max ? { ok: true, v } : { ok: false };
    case 'list':
      return Array.isArray(v) && v.length <= f.items && v.every((x) => typeof x === 'string' && x.trim().length >= 1 && x.length <= f.len)
        ? { ok: true, v: JSON.stringify(v.map((x: string) => x.trim())) } : { ok: false };
  }
}

/** Returns a clean column→value map, or the name of the first bad field. */
export function validate(table: Table, body: unknown, creating: boolean): { data: Record<string, unknown> } | { error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'body must be an object' };
  const spec = TABLES[table] as Record<string, Field>;
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    const f = spec[key];
    if (!f) return { error: `unknown field: ${key}` };
    const r = check(f, value);
    if (!r.ok) return { error: `invalid ${key}` };
    data[key] = r.v;
  }
  if (creating) for (const k of REQUIRED[table] ?? []) if (!(k in data)) return { error: `missing ${k}` };
  if (!Object.keys(data).length) return { error: 'nothing to save' };
  return { data };
}
