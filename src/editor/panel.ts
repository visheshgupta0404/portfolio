import { startRegistration } from '@simplewebauthn/browser';
import { h } from '../story/render';
import { api, ApiError } from './api';
import { bridge } from './bridge';

/* ---------- field descriptors (the Worker re-validates everything) ---------- */
type Kind = 'text' | 'area' | 'url' | 'path' | 'email' | 'color' | 'bool' | 'list' | 'shape' | 'int' | 'num' | 'slug' | 'place';
interface F { key: string; label: string; kind: Kind; max?: number; min?: number; step?: number; hint?: string }
type Row = Record<string, unknown> & { id?: number; key?: string };
interface Data {
  profile: Row; settings: Row; chapters: Row[]; projects: Row[]; skills: Row[]; activities: Row[]; blocks: Row[];
  timeline: Row[]; testimonials: Row[]; certificates: Row[]; story: Row;
}
type ListKind = 'chapters' | 'projects' | 'skills' | 'activities' | 'timeline' | 'testimonials' | 'certificates';

const SHAPES = ['sphere', 'torus', 'wave', 'cube', 'spark', 'exploded', 'network', 'check', 'checklist',
  'rings', 'radar', 'orbs3', 'teams', 'fireworks', 'code', 'helix', 'globe', 'github:commits'];

const FORMS: Record<string, F[]> = {
  profile: [
    { key: 'name', label: 'Name', kind: 'text', max: 80 }, { key: 'headline', label: 'Headline', kind: 'text', max: 120 },
    { key: 'tagline', label: 'Tagline', kind: 'area', max: 400 }, { key: 'location', label: 'Location', kind: 'text', max: 80 },
    { key: 'email', label: 'Email', kind: 'email' }, { key: 'github', label: 'GitHub URL', kind: 'url' },
    { key: 'linkedin', label: 'LinkedIn URL', kind: 'url' }, { key: 'leetcode', label: 'LeetCode URL', kind: 'url' },
    { key: 'photo', label: 'Photo', kind: 'path', hint: 'Upload in Files, then paste its /files/… link' },
    { key: 'resume', label: 'Resume PDF', kind: 'path', hint: 'Upload in Files, then paste its /files/… link' },
    { key: 'open_to', label: 'Open to', kind: 'text', max: 200 },
  ],
  settings: [
    { key: 'accent', label: 'Accent colour', kind: 'color' },
    { key: 'particles', label: 'Particles', kind: 'int', min: 4000, max: 60000, step: 1000, hint: 'Phones use 40% of this' },
    { key: 'particle_size', label: 'Particle size', kind: 'num', min: 0.6, max: 4, step: 0.1 },
  ],
  chapters: [
    { key: 'title', label: 'Title', kind: 'text', max: 120 }, { key: 'eyebrow', label: 'Small label above', kind: 'text', max: 60 },
    { key: 'meta', label: 'Meta line', kind: 'text', max: 200 }, { key: 'body', label: 'Paragraphs (one per line)', kind: 'list' },
    { key: 'shape', label: 'Particle shape', kind: 'shape' }, { key: 'color', label: 'Colour', kind: 'color' },
    { key: 'place', label: 'Position', kind: 'place' }, { key: 'show_skills', label: 'Show skills here', kind: 'bool' },
    { key: 'slug', label: 'Slug (in links)', kind: 'slug' },
  ],
  projects: [
    { key: 'title', label: 'Title', kind: 'text', max: 60 }, { key: 'subtitle', label: 'Subtitle', kind: 'text', max: 120 },
    { key: 'hook', label: 'The problem (why)', kind: 'area', max: 300 }, { key: 'body', label: 'What it does', kind: 'area', max: 2000 },
    { key: 'tech', label: 'Tech (one per line)', kind: 'list' }, { key: 'github', label: 'GitHub URL', kind: 'url' },
    { key: 'live', label: 'Live URL', kind: 'url' }, { key: 'shape', label: 'Particle shape', kind: 'shape' },
    { key: 'color', label: 'Colour', kind: 'color' }, { key: 'featured', label: 'Featured', kind: 'bool' },
    { key: 'details', label: 'Case study', kind: 'area', max: 6000, hint: 'Shown at the project’s stop in the tour. Start each part with “## Heading” (the first four become the steps, the rest go in the full case study). “1. Name: what it does” makes a flow step, “- 35 | tests” a big number, “- text” a bullet, “![what it shows](/files/…)” a picture. Blank line between paragraphs.' },
    { key: 'image', label: 'Screenshot (wall screen)', kind: 'path', hint: 'Optional. Upload in Files, then paste its /files/… link' },
    { key: 'slug', label: 'Slug (in links)', kind: 'slug' },
  ],
  skills: [{ key: 'name', label: 'Skill', kind: 'text', max: 30 }],
  activities: [{ key: 'role', label: 'Role', kind: 'text', max: 80 }, { key: 'org', label: 'Organisation', kind: 'text', max: 120 }],
  timeline: [{ key: 'year', label: 'Year or label (e.g. 2024, NOW)', kind: 'text', max: 12 }, { key: 'title', label: 'What happened', kind: 'text', max: 120 }],
  testimonials: [{ key: 'quote', label: 'Quote (only with their permission)', kind: 'area', max: 400 }, { key: 'who', label: 'Who said it (name · role)', kind: 'text', max: 80 }],
  certificates: [{ key: 'title', label: 'Certificate', kind: 'text', max: 120 }, { key: 'issuer', label: 'Issued by', kind: 'text', max: 80 },
    { key: 'url', label: 'Link or uploaded PDF', kind: 'path', hint: 'https://… or a /files/… link from Files' }],
  story: [{ key: 'gameover_title', label: 'Title', kind: 'text', max: 120 }, { key: 'gameover_body', label: 'Something that failed, and what it taught you', kind: 'area', max: 800 },
    { key: 'gameover_visible', label: 'Show the Game Over interlude in the tour', kind: 'bool' },
    { key: 'currently', label: 'Currently building / learning', kind: 'text', max: 160, hint: 'Shown in the server closet. Leave empty to hide.' },
    { key: 'education', label: 'Education line (Essentials page)', kind: 'text', max: 300, hint: 'e.g. University · Degree · years · CGPA' }],
  blocks: [
    { key: 'title', label: 'Title', kind: 'text', max: 120 }, { key: 'body', label: 'Text', kind: 'area', max: 600 },
    { key: 'shape', label: 'Particle shape', kind: 'shape' }, { key: 'color', label: 'Colour', kind: 'color' },
    { key: 'visible', label: 'Visible', kind: 'bool' },
  ],
};

/* ---------- small helpers ---------- */
let data: Data;
let root: HTMLElement;
let body: HTMLElement;
let status: HTMLElement;
let current = 'profile';

const say = (text: string, bad = false) => {
  status.textContent = text;
  status.classList.toggle('bad', bad);
};
const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong');
const parseList = (v: unknown): string[] => {
  if (Array.isArray(v)) return v as string[];
  try { const x = JSON.parse(String(v ?? '[]')); return Array.isArray(x) ? x : []; } catch { return []; }
};

/** One input per field; returns the element and a getter for its value. */
function field(f: F, value: unknown, color: () => string): { el: HTMLElement; get: () => unknown } {
  const id = `ed-${f.key}-${Math.random().toString(36).slice(2, 7)}`;
  const wrap = (input: HTMLElement, extra?: HTMLElement) =>
    h('div', { class: `ed-field ed-${f.kind}` }, h('label', { for: id }, f.label), input, extra ?? null, f.hint ? h('small', {}, f.hint) : null);

  switch (f.kind) {
    case 'bool': {
      const i = h('input', { id, type: 'checkbox' }) as HTMLInputElement;
      i.checked = value === 1 || value === true;
      return { el: h('div', { class: 'ed-field ed-bool' }, i, h('label', { for: id }, f.label)), get: () => i.checked };
    }
    case 'area': case 'list': {
      const t = h('textarea', { id, rows: f.kind === 'list' ? '4' : '3', maxlength: String(f.max ?? 4000) }) as HTMLTextAreaElement;
      t.value = f.kind === 'list' ? parseList(value).join('\n') : String(value ?? '');
      return { el: wrap(t), get: () => (f.kind === 'list' ? t.value.split('\n').map((s) => s.trim()).filter(Boolean) : t.value) };
    }
    case 'color': {
      const c = h('input', { id, type: 'color' }) as HTMLInputElement;
      const t = h('input', { type: 'text', maxlength: '7', 'aria-label': `${f.label} hex`, class: 'ed-hex' }) as HTMLInputElement;
      c.value = t.value = String(value ?? '#7cc4ff');
      c.addEventListener('input', () => { t.value = c.value; });
      t.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(t.value)) c.value = t.value; });
      return { el: wrap(h('div', { class: 'ed-row' }, c, t)), get: () => t.value };
    }
    case 'int': case 'num': {
      const i = h('input', { id, type: 'number', min: String(f.min), max: String(f.max), step: String(f.step ?? 1) }) as HTMLInputElement;
      i.value = String(value ?? '');
      return { el: wrap(i), get: () => (f.kind === 'int' ? parseInt(i.value, 10) : parseFloat(i.value)) };
    }
    case 'place': {
      const s = h('select', { id }, h('option', { value: 'before' }, 'Before projects'), h('option', { value: 'end' }, 'At the end')) as HTMLSelectElement;
      s.value = String(value ?? 'before');
      return { el: wrap(s), get: () => s.value };
    }
    case 'shape': {
      const s = h('select', { id }, ...SHAPES.map((x) => h('option', { value: x }, x)), h('option', { value: 'text:' }, 'text: (spell a word)'),
        h('option', { value: 'image:' }, 'image: (a picture)')) as HTMLSelectElement;
      const extra = h('input', { type: 'text', maxlength: '60', 'aria-label': 'Word or image path', class: 'ed-shape-extra' }) as HTMLInputElement;
      const v = String(value ?? 'sphere');
      const prefix = v.startsWith('text:') ? 'text:' : v.startsWith('image:') ? 'image:' : null;
      s.value = prefix ?? v;
      extra.value = prefix ? v.slice(prefix.length) : '';
      const sync = () => { extra.hidden = !s.value.endsWith(':'); };
      sync();
      s.addEventListener('change', sync);
      const get = () => (s.value.endsWith(':') ? s.value + extra.value.trim() : s.value);
      const preview = h('button', { type: 'button', class: 'btn small' }, 'Preview') as HTMLButtonElement;
      preview.addEventListener('click', () => { bridge.preview(get(), color()); say('Previewing on the page. It returns when you scroll.'); });
      return { el: wrap(h('div', { class: 'ed-row' }, s, extra, preview)), get };
    }
    default: {
      const type = f.kind === 'email' ? 'email' : f.kind === 'url' ? 'url' : 'text';
      const i = h('input', { id, type, maxlength: String(f.max ?? 300) }) as HTMLInputElement;
      if (f.kind === 'slug') i.pattern = '[a-z0-9\\-]{1,40}';
      i.value = String(value ?? '');
      return { el: wrap(i), get: () => (f.kind === 'text' && f.key === 'meta' && i.value === '' ? null : i.value) };
    }
  }
}

/** Builds a form for a row and saves only the fields that changed. */
function form(kind: string, row: Row, save: (changes: Record<string, unknown>) => Promise<void>): HTMLElement {
  const fields = FORMS[kind].map((f) => {
    let colorGet = () => String(row.color ?? '#7cc4ff');
    const made = field(f, row[f.key], () => colorGet());
    if (f.key === 'color') colorGet = made.get as () => string;
    return { f, ...made };
  });
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Save') as HTMLButtonElement;
  const el = h('form', { class: 'ed-form' }, fields.map((x) => x.el), h('div', { class: 'ed-actions' }, btn));
  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const changes: Record<string, unknown> = {};
    for (const { f, get } of fields) {
      const v = get();
      const old = f.kind === 'list' ? parseList(row[f.key]) : f.kind === 'bool' ? row[f.key] === 1 || row[f.key] === true : row[f.key];
      if (JSON.stringify(v) !== JSON.stringify(old)) changes[f.key] = v;
    }
    if (!Object.keys(changes).length) return say('No changes to save.');
    btn.disabled = true;
    try { await save(changes); say('Saved. Use “View changes” to reload the site.'); } catch (err) { say(errText(err), true); } finally { btn.disabled = false; }
  });
  return el;
}

/* ---------- tabs ---------- */
async function reload() { data = await api<Data>('/api/admin/data'); }

function singleTab(kind: 'profile' | 'settings') {
  body.replaceChildren(form(kind, data[kind], async (c) => { data[kind] = await api<Row>(`/api/admin/${kind}`, { method: 'PUT', body: c }); }));
}

function storyTab() {
  body.replaceChildren(
    h('section', { class: 'ed-card' }, h('h3', {}, 'Game Over… Continue? (the interlude in the project lab)'),
      h('p', { class: 'ed-hint' }, 'Hidden from the tour until you write it and tick “Show”.'),
      form('story', data.story, async (c) => { data.story = await api<Row>('/api/admin/story', { method: 'PUT', body: c }); })),
    listTab('timeline', 'Hallway timeline (up to 6 frames)', LABEL.timeline, false),
    listTab('testimonials', 'Testimonials (trophy lounge)', LABEL.testimonials, false),
    listTab('certificates', 'Certificates (study drawer)', LABEL.certificates, false));
}

function blocksTab() {
  body.replaceChildren(...data.blocks.map((b) =>
    h('section', { class: 'ed-card' }, h('h3', {}, b.key === 'github' ? 'On GitHub right now' : 'Beyond code'),
      form('blocks', b, async (c) => { Object.assign(b, await api<Row>(`/api/admin/blocks/${b.key}`, { method: 'PUT', body: c })); }))));
  const acts = listTab('activities', 'Beyond code items', (r) => `${r.role} · ${r.org}`, false);
  body.append(acts);
}

const LABEL: Record<string, (r: Row) => string> = {
  chapters: (r) => String(r.title), projects: (r) => String(r.title), skills: (r) => String(r.name), activities: (r) => `${r.role} · ${r.org}`,
  timeline: (r) => `${r.year} · ${r.title}`, testimonials: (r) => `${r.who}: “${String(r.quote).slice(0, 50)}…”`, certificates: (r) => String(r.title),
};

/** A sortable list with visible toggles, edit, delete and add. */
function listTab(kind: ListKind, title: string, label = LABEL[kind], replace = true): HTMLElement {
  const rows = data[kind];
  const list = h('ol', { class: 'ed-list' });
  const saveOrder = async () => {
    try { await api(`/api/admin/${kind}/reorder`, { method: 'POST', body: { ids: rows.map((r) => r.id) } }); say('Order saved.'); }
    catch (e) { say(errText(e), true); }
  };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    draw();
    saveOrder();
  };
  let dragFrom = -1;
  const draw = () => {
    list.replaceChildren(...rows.map((r, i) => {
      const vis = h('input', { type: 'checkbox', 'aria-label': `Show ${label(r)}` }) as HTMLInputElement;
      vis.checked = r.visible === 1;
      vis.addEventListener('change', async () => {
        try { Object.assign(r, await api<Row>(`/api/admin/${kind}/${r.id}`, { method: 'PUT', body: { visible: vis.checked } })); say(vis.checked ? 'Shown.' : 'Hidden.'); }
        catch (e) { vis.checked = !vis.checked; say(errText(e), true); }
      });
      const edit = h('button', { type: 'button', class: 'btn small' }, 'Edit');
      const del = h('button', { type: 'button', class: 'btn small danger' }, 'Delete');
      const up = h('button', { type: 'button', class: 'btn small', 'aria-label': 'Move up' }, '↑');
      const down = h('button', { type: 'button', class: 'btn small', 'aria-label': 'Move down' }, '↓');
      const detail = h('div', { class: 'ed-detail', hidden: '' });
      const li = h('li', { class: 'ed-item', draggable: 'true' },
        h('div', { class: 'ed-item-row' }, h('span', { class: 'ed-grip', 'aria-hidden': 'true' }, '⋮⋮'), vis,
          h('span', { class: 'ed-item-label' }, label(r)), up, down, edit, del), detail);
      up.addEventListener('click', () => move(i, -1));
      down.addEventListener('click', () => move(i, 1));
      edit.addEventListener('click', () => {
        detail.hidden = !detail.hidden;
        if (!detail.hidden && !detail.firstChild) {
          detail.append(form(kind, r, async (c) => { Object.assign(r, await api<Row>(`/api/admin/${kind}/${r.id}`, { method: 'PUT', body: c })); draw(); }));
        }
      });
      del.addEventListener('click', async () => {
        if (!confirm(`Delete “${label(r)}”? This can't be undone (the audit log keeps a copy).`)) return;
        try { await api(`/api/admin/${kind}/${r.id}`, { method: 'DELETE' }); rows.splice(i, 1); draw(); say('Deleted.'); }
        catch (e) { say(errText(e), true); }
      });
      li.addEventListener('dragstart', () => { dragFrom = i; li.classList.add('dragging'); });
      li.addEventListener('dragend', () => li.classList.remove('dragging'));
      li.addEventListener('dragover', (e) => e.preventDefault());
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        if (dragFrom < 0 || dragFrom === i) return;
        const [m] = rows.splice(dragFrom, 1);
        rows.splice(i, 0, m);
        dragFrom = -1;
        draw();
        saveOrder();
      });
      return li;
    }));
  };
  draw();

  const add = h('button', { type: 'button', class: 'btn' }, `Add ${kind === 'activities' ? 'item' : kind.slice(0, -1)}`);
  add.addEventListener('click', async () => {
    const name = prompt(kind === 'activities' ? 'Role (e.g. Operations Lead)' : kind === 'skills' ? 'Skill name' : kind === 'timeline' ? 'Year or label (e.g. 2024)'
      : kind === 'testimonials' ? 'Quote (only with their permission)' : kind === 'certificates' ? 'Certificate name' : 'Title');
    if (!name) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || `item-${Date.now()}`;
    const init: Record<string, unknown> =
      kind === 'skills' ? { name } :
      kind === 'activities' ? { role: name, org: prompt('Organisation') || 'Organisation' } :
      kind === 'timeline' ? { year: name.slice(0, 12), title: prompt('What happened?') || 'Milestone' } :
      kind === 'testimonials' ? { quote: name.slice(0, 400), who: prompt('Who said it? (name · role)') || 'Someone', visible: false } :
      kind === 'certificates' ? { title: name.slice(0, 120) } :
      { title: name, slug, visible: false };
    try { rows.push(await api<Row>(`/api/admin/${kind}`, { method: 'POST', body: init })); draw(); say(['skills', 'activities', 'timeline', 'certificates'].includes(kind) ? 'Added.' : 'Added as hidden. Fill it in, then tick it to show.'); }
    catch (e) { say(errText(e), true); }
  });
  const section = h('section', {}, h('div', { class: 'ed-head' }, h('h3', {}, title), add), list,
    h('p', { class: 'ed-hint' }, 'Drag rows (or use ↑ ↓) to reorder. The tick shows or hides a row on the site.'));
  if (replace) body.replaceChildren(section);
  return section;
}

async function filesTab() {
  const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/avif,application/pdf', 'aria-label': 'Choose a file' }) as HTMLInputElement;
  const list = h('ul', { class: 'ed-files' });
  const draw = async () => {
    const files = await api<{ key: string; url: string; type?: string; size?: number }[]>('/api/admin/files');
    list.replaceChildren(...files.map((f) => {
      const copy = h('button', { type: 'button', class: 'btn small' }, 'Copy link');
      const del = h('button', { type: 'button', class: 'btn small danger' }, 'Delete');
      copy.addEventListener('click', () => navigator.clipboard?.writeText(f.url).then(() => say(`Copied ${f.url}`)));
      del.addEventListener('click', async () => {
        if (!confirm(`Delete ${f.key}? Pages using it will show nothing.`)) return;
        await api(`/api/admin/files/${f.key}`, { method: 'DELETE' }); draw();
      });
      const actions: HTMLElement[] = [copy];
      const use = (field: 'photo' | 'resume', text: string) => {
        const b = h('button', { type: 'button', class: 'btn small' }, text);
        b.addEventListener('click', async () => {
          try { data.profile = await api<Row>('/api/admin/profile', { method: 'PUT', body: { [field]: f.url } }); say(`Now using it as your ${field}.`); }
          catch (e) { say(errText(e), true); }
        });
        actions.push(b);
      };
      if (f.type?.startsWith('image/')) use('photo', 'Use as photo');
      if (f.type === 'application/pdf') use('resume', 'Use as resume');
      return h('li', {}, h('span', {}, `${f.key}${f.size ? ` · ${Math.round(f.size / 1024)} KB` : ''}`), ...actions, del);
    }));
    if (!files.length) list.append(h('li', { class: 'ed-hint' }, 'No uploads yet.'));
  };
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    say('Uploading…');
    try { await api('/api/admin/files', { method: 'POST', form: fd }); say('Uploaded.'); input.value = ''; draw(); }
    catch (e) { say(errText(e), true); }
  });
  body.replaceChildren(h('section', {}, h('h3', {}, 'Files'), h('p', { class: 'ed-hint' }, 'PNG, JPEG, WebP, AVIF or PDF, up to 5 MB.'), input, list));
  await draw();
}

async function securityTab() {
  const list = h('ul', { class: 'ed-files' });
  const draw = async () => {
    const keys = await api<{ id: string; label: string; created_at: string; last_used_at: string | null }[]>('/api/admin/passkeys');
    list.replaceChildren(...keys.map((k) => {
      const del = h('button', { type: 'button', class: 'btn small danger' }, 'Remove');
      del.addEventListener('click', async () => {
        if (!confirm(`Remove passkey “${k.label}”? That device can no longer sign in.`)) return;
        await api(`/api/admin/passkeys/${encodeURIComponent(k.id)}`, { method: 'DELETE' }); draw();
      });
      return h('li', {}, h('span', {}, `${k.label} · added ${k.created_at.slice(0, 10)}${k.last_used_at ? ` · last used ${k.last_used_at.slice(0, 10)}` : ''}`), del);
    }));
    if (!keys.length) list.append(h('li', { class: 'ed-hint' }, 'No passkeys yet. Add one so you can sign in with your fingerprint or face.'));
  };
  const add = h('button', { type: 'button', class: 'btn primary' }, 'Add a passkey on this device');
  add.addEventListener('click', async () => {
    const label = prompt('Name this device (e.g. "Laptop" or "Phone")', 'Laptop');
    if (label === null) return;
    try {
      const options = await api<Parameters<typeof startRegistration>[0]['optionsJSON']>('/api/admin/passkeys/options', { method: 'POST', body: {} });
      const response = await startRegistration({ optionsJSON: options });
      await api('/api/admin/passkeys/verify', { method: 'POST', body: { response, label } });
      say('Passkey added.');
      draw();
    } catch (e) { say(e instanceof ApiError ? e.message : 'Passkey setup was cancelled.', true); }
  });
  body.replaceChildren(h('section', {}, h('h3', {}, 'Passkeys'), add, list,
    h('p', { class: 'ed-hint' }, 'Backup sign-in (setup code + authenticator app) always works if you lose your devices.')));
  await draw();
}

const UNDO_TABLES = new Set(['profile', 'settings', 'blocks', 'chapters', 'projects', 'skills', 'activities', 'timeline', 'testimonials', 'certificates', 'story']);

async function logTab() {
  const rows = await api<{ id: number; at: string; table_name: string; action: string; row_id: string | null }[]>('/api/admin/audit');
  body.replaceChildren(h('section', {}, h('h3', {}, 'Change log'),
    h('p', { class: 'ed-hint' }, 'Undo puts things back the way they were before that change.'),
    h('ol', { class: 'ed-log' }, rows.map((r) => {
      const canUndo = UNDO_TABLES.has(r.table_name) && r.row_id && r.row_id !== 'reorder' && ['insert', 'update', 'delete'].includes(r.action);
      const btn = canUndo ? h('button', { type: 'button', class: 'btn small' }, 'Undo') : null;
      btn?.addEventListener('click', async () => {
        if (!confirm(`Undo this ${r.action} on ${r.table_name}?`)) return;
        try { await api(`/api/admin/audit/${r.id}/undo`, { method: 'POST', body: {} }); await reload(); say('Undone. Press “View changes” to see it on the site.'); logTab(); }
        catch (e) { say(errText(e), true); }
      });
      return h('li', {}, h('time', {}, r.at), ` ${r.action} · ${r.table_name}${r.row_id ? ` · ${r.row_id}` : ''} `, btn);
    }))));
}

async function inboxTab() {
  const rows = await api<{ id: number; at: string; name: string; email: string; body: string; handled: number }[]>('/api/admin/messages');
  const list = h('ul', { class: 'ed-inbox' }, rows.map((m) => {
    const done = h('input', { type: 'checkbox', 'aria-label': `Mark message from ${m.name} as handled` }) as HTMLInputElement;
    done.checked = m.handled === 1;
    done.addEventListener('change', async () => {
      try { await api(`/api/admin/messages/${m.id}`, { method: 'PUT', body: { handled: done.checked } }); } catch (e) { done.checked = !done.checked; say(errText(e), true); }
    });
    const del = h('button', { type: 'button', class: 'btn small danger' }, 'Delete');
    del.addEventListener('click', async () => {
      if (!confirm(`Delete the message from ${m.name}? This can't be undone.`)) return;
      try { await api(`/api/admin/messages/${m.id}`, { method: 'DELETE' }); inboxTab(); } catch (e) { say(errText(e), true); }
    });
    const reply = h('a', { class: 'btn small', href: `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message on my portfolio')}` }, 'Reply');
    return h('li', { class: m.handled ? 'handled' : null },
      h('div', { class: 'ed-msg-head' }, h('label', {}, done, h('strong', {}, m.name)), h('span', { class: 'ed-hint' }, `${m.email} · ${m.at.slice(0, 16)}`)),
      h('p', { class: 'ed-msg' }, m.body), h('div', { class: 'ed-row-actions' }, reply, del));
  }));
  if (!rows.length) list.append(h('li', { class: 'ed-hint' }, 'No messages yet.'));
  body.replaceChildren(h('section', {}, h('h3', {}, 'Messages'), h('p', { class: 'ed-hint' }, 'From the contact form. Tick when you have replied.'), list));
}

async function statsTab() {
  const s = await api<{ days: { day: string; views: number; visitors: number }[]; top: { name: string; count: number }[] }>('/api/admin/stats');
  const views = s.days.reduce((a, d) => a + d.views, 0), visitors = s.days.reduce((a, d) => a + d.visitors, 0);
  const max = Math.max(1, ...s.days.map((d) => d.views));
  const bars = h('div', { class: 'ed-bars', role: 'img', 'aria-label': `Daily page views, last 30 days. Total ${views}.` },
    s.days.map((d) => { const b = h('span', { title: `${d.day}: ${d.views} views, ${d.visitors} visitors` }); b.style.setProperty('--v', String(d.views / max)); return b; }));
  const nice = (n: string) => n.replace(/^view:/, 'Page ').replace(/^event:/, '').replace(/:/g, ' · ');
  body.replaceChildren(h('section', {}, h('h3', {}, 'Last 30 days'),
    h('div', { class: 'ed-kpis' }, h('div', {}, h('strong', {}, String(visitors)), h('span', {}, 'visitors')), h('div', {}, h('strong', {}, String(views)), h('span', {}, 'page views'))),
    bars,
    h('h3', {}, 'What people do'),
    h('ol', { class: 'ed-log' }, s.top.map((t) => h('li', {}, `${nice(t.name)} `, h('strong', {}, String(t.count))))),
    h('p', { class: 'ed-hint' }, 'Counted without cookies or stored IP addresses. Visitors with Do-Not-Track are not counted.')));
}

async function healthTab() {
  const d = await api<{ ok: boolean; db: boolean; ms: number; lastBackup: string | null; errors: { id: number; at: string; message: string; source: string; stack: string; browser: string; count: number }[] }>('/api/admin/health');
  const backups = await api<{ date: string; reason?: string }[]>('/api/admin/backups');
  const now = h('button', { type: 'button', class: 'btn primary' }, 'Back up now');
  now.addEventListener('click', async () => {
    try { const r = await api<{ date: string }>('/api/admin/backups', { method: 'POST', body: {} }); say(`Backup saved (${r.date}).`); healthTab(); } catch (e) { say(errText(e), true); }
  });
  const clear = h('button', { type: 'button', class: 'btn small' }, 'Clear errors');
  clear.addEventListener('click', async () => { try { await api('/api/admin/health/errors', { method: 'DELETE' }); healthTab(); } catch (e) { say(errText(e), true); } });
  body.replaceChildren(h('section', {},
    h('h3', {}, 'Site health'),
    h('div', { class: 'ed-kpis' },
      h('div', {}, h('strong', {}, d.db ? 'OK' : 'Down'), h('span', {}, `database · ${d.ms} ms`)),
      h('div', {}, h('strong', {}, String(d.errors.reduce((a, e) => a + e.count, 0))), h('span', {}, 'browser errors')),
      h('div', {}, h('strong', {}, d.lastBackup ?? 'none'), h('span', {}, 'last backup'))),
    h('h3', {}, 'Backups'),
    h('p', { class: 'ed-hint' }, 'A copy of all content is saved every Monday and kept for 12 weeks. Messages are not included.'),
    now,
    h('ul', { class: 'ed-files' }, backups.length ? backups.map((b) => h('li', {}, h('span', {}, `${b.date}${b.reason ? ` · ${b.reason}` : ''}`),
      h('a', { class: 'btn small', href: `/api/admin/backups/${b.date}`, download: `portfolio-backup-${b.date}.json` }, 'Download'))) : [h('li', { class: 'ed-hint' }, 'No backups yet.')]),
    h('h3', {}, 'Browser errors'),
    d.errors.length ? clear : null,
    h('ol', { class: 'ed-log' }, d.errors.length ? d.errors.map((e) => h('li', {},
      h('strong', {}, e.message), ` ×${e.count} · ${e.source || '?'} · ${e.browser} · ${e.at.slice(0, 16)}`,
      e.stack ? h('details', {}, h('summary', {}, 'stack'), h('pre', { class: 'ed-stack' }, e.stack)) : null)) : [h('li', { class: 'ed-hint' }, 'No errors reported. 🎉')])));
}

async function importTab() {
  body.replaceChildren(h('section', {}, h('h3', {}, 'Import from GitHub'), h('p', { class: 'ed-hint' }, 'Loading your repositories…')));
  const repos = await api<{ name: string; description: string; language: string; topics: string[]; homepage: string; url: string; stars: number; added: boolean }[]>('/api/admin/github/repos');
  const slugify = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';
  const list = h('ul', { class: 'ed-files' }, repos.map((r) => {
    const add = h('button', { type: 'button', class: 'btn small' }, r.added ? 'On the site' : 'Add as draft') as HTMLButtonElement;
    add.disabled = r.added;
    add.addEventListener('click', async () => {
      const tech = [r.language, ...r.topics].filter(Boolean).slice(0, 10);
      try {
        await api('/api/admin/projects', { method: 'POST', body: {
          title: r.name.slice(0, 60), slug: slugify(r.name), subtitle: (r.description || r.name).slice(0, 120), hook: '', body: r.description.slice(0, 2000),
          tech, github: r.url, live: /^https:\/\//.test(r.homepage) ? r.homepage : '', shape: 'network', visible: false,
        } });
        add.textContent = 'Added (hidden)'; add.disabled = true;
        await reload();
        say(`${r.name} added as a hidden draft. Edit it in Projects, then tick it to publish.`);
      } catch (e) { say(errText(e), true); }
    });
    return h('li', {}, h('span', {}, h('strong', {}, r.name), ` ${r.language ? `· ${r.language} ` : ''}${r.stars ? `· ★${r.stars}` : ''}`, h('br', {}), h('span', { class: 'ed-hint' }, r.description)), add);
  }));
  if (!repos.length) list.append(h('li', { class: 'ed-hint' }, 'No public repositories found.'));
  body.replaceChildren(h('section', {}, h('h3', {}, 'Import from GitHub'),
    h('p', { class: 'ed-hint' }, 'New projects start hidden (draft). Write the story, then tick to publish.'), list));
}

const TABS: [string, string, () => void | Promise<void>][] = [
  ['profile', 'Profile', () => singleTab('profile')],
  ['chapters', 'Chapters', () => { listTab('chapters', 'Chapters'); }],
  ['projects', 'Projects', () => { listTab('projects', 'Projects'); }],
  ['skills', 'Skills', () => { listTab('skills', 'Skills'); }],
  ['beyond', 'Sections', blocksTab],
  ['story', 'Story', storyTab],
  ['settings', 'Settings', () => singleTab('settings')],
  ['import', 'GitHub', importTab],
  ['files', 'Files', filesTab],
  ['inbox', 'Inbox', inboxTab],
  ['stats', 'Stats', statsTab],
  ['health', 'Health', healthTab],
  ['security', 'Security', securityTab],
  ['log', 'Log', logTab],
];

async function show(id: string) {
  current = id;
  root.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t.id === `ed-tab-${id}`)));
  say('');
  try { await TABS.find((t) => t[0] === id)![2](); } catch (e) { say(errText(e), true); }
}

export async function openEditor() {
  if (document.querySelector('.ed-panel')) return;
  await reload();
  document.querySelector('meta[name=robots]') ?? document.head.append(h('meta', { name: 'robots', content: 'noindex' }));
  const tabs = h('div', { class: 'ed-tabs', role: 'tablist' }, TABS.map(([id, name]) => {
    const b = h('button', { type: 'button', role: 'tab', id: `ed-tab-${id}`, 'aria-controls': 'ed-body' }, name);
    b.addEventListener('click', () => show(id));
    return b;
  }));
  body = h('div', { class: 'ed-body', id: 'ed-body', role: 'tabpanel' });
  status = h('p', { class: 'ed-status', role: 'status' });
  const viewBtn = h('button', { type: 'button', class: 'btn' }, 'View changes');
  const exportBtn = h('a', { class: 'btn', href: '/api/admin/export', download: 'content.json' }, 'Export backup');
  const outBtn = h('button', { type: 'button', class: 'btn' }, 'Sign out');
  const closeBtn = h('button', { type: 'button', class: 'ed-x', 'aria-label': 'Close editor' }, '×');
  root = h('aside', { class: 'ed-panel', 'aria-label': 'Content editor' },
    h('header', { class: 'ed-top' }, h('strong', {}, 'Editor'), closeBtn), tabs, body, status,
    h('footer', { class: 'ed-foot' }, viewBtn, exportBtn, outBtn));
  document.body.append(root);
  document.documentElement.classList.add('editing');

  viewBtn.addEventListener('click', () => location.reload());
  closeBtn.addEventListener('click', () => { bridge.release(); root.remove(); document.documentElement.classList.remove('editing'); });
  outBtn.addEventListener('click', async () => { await api('/api/auth/logout', { method: 'POST', body: {} }); location.reload(); });
  await show(current);
}
