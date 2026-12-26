import { startRegistration } from '@simplewebauthn/browser';
import { encode } from 'uqr';
import { h } from '../story/render';
import { api, ApiError } from './api';
import { ownerField, passwordField } from './password';
import { newSalt, stretch, weakness } from './stretch';
import { bridge } from './bridge';
import { slugOf } from './slug';
import { iconOf } from '../data/icons';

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
    { key: 'photo', label: 'Photo', kind: 'path', hint: 'Your picture on the classic site' },
    { key: 'open_to', label: 'Open to', kind: 'text', max: 200 },
  ],
  links: [
    { key: 'email', label: 'Email', kind: 'email' }, { key: 'github', label: 'GitHub', kind: 'url' }, { key: 'linkedin', label: 'LinkedIn', kind: 'url' },
    { key: 'leetcode', label: 'LeetCode', kind: 'url', hint: 'Leave a link empty to take its plaque off the wall.' },
    { key: 'open_to', label: 'What you are looking for', kind: 'text', max: 200, hint: 'Shown at the start and in the contact room.' },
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
    { key: 'title', label: 'Title', kind: 'text', max: 60 },
    { key: 'subtitle', label: 'Subtitle', kind: 'text', max: 120 },
    { key: 'hook', label: 'The problem (why)', kind: 'area', max: 300 },
    { key: 'body', label: 'What it does', kind: 'area', max: 2000 },
    { key: 'details', label: 'Case study', kind: 'area', max: 6000, hint: 'Shown at the project’s stop in the tour. Start each part with “## Heading” (the first four become the steps, the rest go in the full case study). “1. Name: what it does” makes a flow step, “- 35 | tests” a big number, “- text” a bullet, “![what it shows](/files/…)” a picture. Blank line between paragraphs.' },
    { key: 'image', label: 'Screenshot (wall screen)', kind: 'path', hint: 'A picture of the real app. Leave empty for drawn cover art.' },
    { key: 'live', label: 'Live URL', kind: 'url' },
    { key: 'github', label: 'GitHub URL', kind: 'url' },
    { key: 'tech', label: 'Tech (one per line)', kind: 'list', hint: 'Known tools get their logo by themselves.' },
    { key: 'color', label: 'Colour', kind: 'color' },
    { key: 'experience', label: 'Work experience (not a project)', kind: 'bool', hint: 'The first one gets the big screen at the entrance of the project room. All of them show on the one-page summary.' },
    { key: 'slug', label: 'Slug (in links)', kind: 'slug' },
    { key: 'shape', label: 'Particle shape (classic site only)', kind: 'shape' },
    { key: 'featured', label: 'Featured (classic site only)', kind: 'bool' },
  ],
  skills: [{ key: 'name', label: 'Skill', kind: 'text', max: 30 }],
  activities: [{ key: 'role', label: 'Role', kind: 'text', max: 80 }, { key: 'org', label: 'Organisation', kind: 'text', max: 120 }],
  timeline: [{ key: 'year', label: 'Year or label (e.g. 2024, NOW)', kind: 'text', max: 12 }, { key: 'title', label: 'What happened', kind: 'text', max: 120 }],
  testimonials: [{ key: 'quote', label: 'Quote (only with their permission)', kind: 'area', max: 400 }, { key: 'who', label: 'Who said it (name · role)', kind: 'text', max: 80 }],
  certificates: [{ key: 'title', label: 'Certificate', kind: 'text', max: 120 }, { key: 'issuer', label: 'Issued by', kind: 'text', max: 80 },
    { key: 'url', label: 'Link or uploaded PDF', kind: 'path', hint: 'A https:// link, or upload the certificate' }],
  story: [{ key: 'gameover_title', label: 'Title', kind: 'text', max: 120 }, { key: 'gameover_body', label: 'Something that failed, and what it taught you', kind: 'area', max: 800 },
    { key: 'gameover_visible', label: 'Show the Game Over interlude in the tour', kind: 'bool' },
    { key: 'currently', label: 'Currently building / learning', kind: 'text', max: 160, hint: 'Shown in the GitHub room. Leave empty to hide.' },
    { key: 'education', label: 'Education line (Essentials page)', kind: 'text', max: 300, hint: 'e.g. University · Degree · years · CGPA' },
    { key: 'meeting_url', label: 'Calendar link for meetings', kind: 'url', hint: 'e.g. your Cal.com or Google booking page. Empty: the button is an email.' },
    { key: 'github_note', label: 'Note under the GitHub graph', kind: 'text', max: 200, hint: 'e.g. why some months are quiet. Shown only while the box below is ticked.' },
    { key: 'github_note_visible', label: 'Show the GitHub note', kind: 'bool' }],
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
let current = 'update';

const say = (text: string, bad = false) => {
  status.textContent = text;
  status.classList.toggle('bad', bad);
};
const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong');
const parseList = (v: unknown): string[] => {
  if (Array.isArray(v)) return v as string[];
  try { const x = JSON.parse(String(v ?? '[]')); return Array.isArray(x) ? x : []; } catch { return []; }
};

const IMAGES = 'image/png,image/jpeg,image/webp,image/avif';
/** Uploads one file and returns its address on this site. */
function sendFile(file: Blob, name = file instanceof File ? file.name : 'file', pageOf = ''): Promise<{ url: string; key: string }> {
  const fd = new FormData();
  fd.append('file', file, name); fd.append('name', name); if (pageOf) fd.append('pageOf', pageOf);
  return api('/api/admin/files', { method: 'POST', form: fd });
}
/** Big photos and screenshots become a 1600 px WebP, so the site stays fast. Anything else goes up as it is. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  try {
    const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height));
    const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
    return out?.type === 'image/webp' && out.size < file.size ? new File([out], file.name.replace(/\.\w+$/, '.webp'), { type: 'image/webp' }) : file;
  } catch { return file; }
}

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
    case 'path': {
      const i = h('input', { id, type: 'text', maxlength: '300', placeholder: 'No file yet' }) as HTMLInputElement;
      i.value = String(value ?? '');
      const pickFile = h('input', { type: 'file', accept: f.key === 'url' ? `${IMAGES},application/pdf` : IMAGES, 'aria-label': `Upload: ${f.label}`, hidden: '' }) as HTMLInputElement;
      const up = h('button', { type: 'button', class: 'btn small' }, 'Upload') as HTMLButtonElement;
      const show = h('img', { class: 'ed-thumb', alt: '' }) as HTMLImageElement;
      const draw = () => { const ok = /^\/[^/].*\.(webp|png|jpe?g|avif)$/i.test(i.value); show.hidden = !ok; if (ok) show.src = i.value; };
      draw(); i.addEventListener('input', draw);
      up.addEventListener('click', () => pickFile.click());
      pickFile.addEventListener('change', async () => {
        const file = pickFile.files?.[0]; if (!file) return;
        up.disabled = true; say('Uploading…');
        try { i.value = (await sendFile(await shrink(file))).url; draw(); say('Uploaded. Press Save to use it.'); } catch (e) { say(errText(e), true); } finally { up.disabled = false; pickFile.value = ''; }
      });
      return { el: wrap(h('div', { class: 'ed-row' }, i, up, pickFile), show), get: () => i.value.trim() };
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
    try { await save(changes); say('Saved. Press “See it on the site” to look.'); } catch (err) { say(errText(err), true); } finally { btn.disabled = false; }
  });
  return el;
}

/* ---------- tabs ---------- */
const CASE = `## The problem
[confirm: what was going wrong, and for whom?]

## What I built
[confirm: what is it, in two sentences?]

## How it works
1. First: [confirm: what happens first?]
2. Then: [confirm: what happens next?]

## The result
- Live | anyone can try it

## Under the hood
- [confirm: one technical choice you are proud of]`;

/** The things that change most often, on one screen. */
function updateTab() {
  // ---- resume ----
  const now = h('p', { class: 'ed-now' });
  const drawNow = () => {
    const u = String(data.profile.resume ?? ''), pic = /^\/files\/.+\.pdf$/.test(u) ? u.replace(/pdf$/, 'webp') : '';
    const img = pic ? h('img', { class: 'ed-page', src: pic, alt: 'First page of your current resume' }) as HTMLImageElement : null;
    img?.addEventListener('error', () => img.remove());
    now.replaceChildren(...[img, u ? h('a', { href: u, target: '_blank', rel: 'noopener' }, 'Open the current resume') : 'No resume yet.'].filter((x): x is HTMLElement | string => !!x));
  };
  const input = h('input', { type: 'file', accept: 'application/pdf', hidden: '', 'aria-label': 'Choose your new resume' }) as HTMLInputElement;
  const drop = h('button', { type: 'button', class: 'ed-drop' }, h('strong', {}, 'Choose a new resume (PDF)'), h('span', {}, 'or drop the file here')) as HTMLButtonElement;
  const use = async (file?: File) => {
    if (!file) return;
    if (file.type !== 'application/pdf') return say('That is not a PDF.', true);
    if (file.size > 5 * 1024 * 1024) return say('That PDF is over 5 MB. Export a smaller one.', true);
    drop.disabled = true; say('Reading your resume…');
    try {
      let page: Blob | null = null;
      try {
        const r = await (await import('./pdf')).readResume(file);
        page = r.page;
        if (r.phone && !confirm(`This resume shows a phone number ending in ${r.phone.slice(-2)}. Anyone on the internet will be able to download it.\n\nPublish it with the phone number?`)) return say('Nothing changed. Save a copy without the phone number, then choose that one.');
      } catch { if (!confirm('This PDF could not be read here, so it was not checked for a phone number. Publish it anyway?')) return say('Nothing changed.'); }
      say('Uploading…');
      const name = `${String(data.profile.name ?? 'my').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-resume`;
      const up = await sendFile(file, `${name}.pdf`);
      if (page) await sendFile(page, `${name}.webp`, up.key).catch(() => { /* the wall then shows a drawn page */ });
      data.profile = await api<Row>('/api/admin/profile', { method: 'PUT', body: { resume: up.url } });
      drawNow(); say('Your new resume is live: on the contact wall and behind every download button.');
    } catch (e) { say(errText(e), true); } finally { drop.disabled = false; input.value = ''; }
  };
  drawNow();
  drop.addEventListener('click', () => input.click());
  input.addEventListener('change', () => use(input.files?.[0]));
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); use(e.dataTransfer?.files[0]); });

  const goTo = (id: string, text: string) => { const b = h('button', { type: 'button', class: 'btn' }, text); b.addEventListener('click', () => show(id)); return b; };
  const names = data.projects.filter((p) => p.visible === 1).map((p) => String(p.title));
  body.replaceChildren(
    h('section', { class: 'ed-card' }, h('h3', {}, 'Resume'), now, drop, input),
    h('section', { class: 'ed-card' }, h('h3', {}, 'Links'), form('links', data.profile, async (c) => { data.profile = await api<Row>('/api/admin/profile', { method: 'PUT', body: c }); })),
    h('section', { class: 'ed-card' }, h('h3', {}, 'Projects'), h('p', { class: 'ed-hint' }, names.length ? `On the site now: ${names.join(', ')}.` : 'No project is showing yet.'),
      h('div', { class: 'ed-row-actions' }, goTo('projects', 'Change or add a project'), goTo('import', 'Add one from GitHub'), goTo('skills', 'Tech stack'))));
}

async function reload() { data = await api<Data>('/api/admin/data'); }

function singleTab(kind: 'profile' | 'settings') {
  body.replaceChildren(form(kind, data[kind], async (c) => { data[kind] = await api<Row>(`/api/admin/${kind}`, { method: 'PUT', body: c }); }));
}

function storyTab() {
  body.replaceChildren(
    h('section', { class: 'ed-card' }, h('h3', {}, 'Game Over… Continue? (the interlude in the project room)'),
      h('p', { class: 'ed-hint' }, 'Hidden from the tour until you write it and tick “Show”.'),
      form('story', data.story, async (c) => { data.story = await api<Row>('/api/admin/story', { method: 'PUT', body: c }); })),
    listTab('timeline', 'Hallway timeline (up to 6 frames)', LABEL.timeline, false),
    listTab('testimonials', 'Testimonials (leadership room)', LABEL.testimonials, false),
    listTab('certificates', 'Certificates (study room)', LABEL.certificates, false));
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
  const pic = (r: Row) => { const src = kind === 'skills' ? iconOf(String(r.name)) : null; return src ? h('img', { class: 'ed-ico', src, alt: '' }) : null; };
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
        h('div', { class: 'ed-item-row' }, h('span', { class: 'ed-grip', 'aria-hidden': 'true' }, '⋮⋮'), vis, pic(r),
          h('span', { class: 'ed-item-label' }, label(r), r.experience === 1 ? h('em', {}, ' work experience') : null), up, down, edit, del), detail);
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
    const slug = slugOf(name, `item-${Date.now()}`);
    const init: Record<string, unknown> =
      kind === 'skills' ? { name } :
      kind === 'activities' ? { role: name, org: prompt('Organisation') || 'Organisation' } :
      kind === 'timeline' ? { year: name.slice(0, 12), title: prompt('What happened?') || 'Milestone' } :
      kind === 'testimonials' ? { quote: name.slice(0, 400), who: prompt('Who said it? (name · role)') || 'Someone', visible: false } :
      kind === 'certificates' ? { title: name.slice(0, 120) } :
      { title: name.slice(0, kind === 'projects' ? 60 : 120), slug, visible: false, ...(kind === 'projects' ? { details: CASE } : {}) };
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
        try { await api(`/api/admin/files/${f.key}`, { method: 'DELETE' }); await draw(); say('Deleted.'); } catch (e) { say(errText(e), true); }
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

/** Registers this device's fingerprint, face or PIN. */
function addPasskey(done: () => void): HTMLElement {
  const add = h('button', { type: 'button', class: 'btn primary' }, 'Add a fingerprint or PIN');
  add.addEventListener('click', async () => {
    const label = matchMedia('(pointer: coarse)').matches ? 'Phone' : 'Laptop';
    try {
      const options = await api<Parameters<typeof startRegistration>[0]['optionsJSON']>('/api/admin/passkeys/options', { method: 'POST', body: {} });
      const response = await startRegistration({ optionsJSON: options });
      await api('/api/admin/passkeys/verify', { method: 'POST', body: { response, label } });
      done(); say('Added. It works in any browser on this device, followed by your password.');
    } catch (e) { say(e instanceof ApiError ? e.message : 'Setup was cancelled.', true); }
  });
  return add;
}

/** Shows a one-time QR code: scan it with the phone's camera and the editor opens there. */
function phoneLink(): HTMLElement {
  const spot = h('div', {});
  const b = h('button', { type: 'button', class: 'btn' }, 'Use another browser or phone');
  b.addEventListener('click', async () => {
    try {
      const { token } = await api<{ token: string }>('/api/admin/link', { method: 'POST', body: {} });
      const qr = encode(`${location.origin}/#editor=${token}`, { border: 3 }), px = 5;
      const c = h('canvas', { class: 'ed-qr', role: 'img', 'aria-label': 'QR code to sign in on your phone' }) as HTMLCanvasElement;
      c.width = c.height = qr.size * px;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
      qr.data.forEach((row, y) => row.forEach((on, x) => { if (on) g.fillRect(x * px, y * px, px, px); }));
      const copy = h('button', { type: 'button', class: 'btn' }, 'Copy the link');
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(`${location.origin}/#editor=${token}`); say('Copied. Paste it in the other browser’s address bar.'); } catch { say('Could not copy. Scan the code instead.', true); }
      });
      spot.replaceChildren(c, h('div', { class: 'ed-row-actions' }, copy), h('p', { class: 'ed-hint' }, 'Phone: scan it with the camera. Another browser: copy the link and paste it there. Then type your password. It works once, for 10 minutes. Don’t share it.'));
    } catch (e) { say(errText(e), true); }
  });
  return h('div', { class: 'ed-phone' }, b, spot);
}

/** Change the password: needs the current one, and signs out every other device. */
function changePassword(): HTMLElement {
  const now = passwordField('Current password', 'current-password'), next = passwordField('New password', 'new-password');
  const go = h('button', { type: 'submit', class: 'btn' }, 'Change password') as HTMLButtonElement;
  const f = h('form', { class: 'ed-form' }, ownerField(), now.el, next.el, h('div', { class: 'ed-actions' }, go)) as HTMLFormElement;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const weak = weakness(next.input.value);
    if (weak) return say(weak, true);
    go.disabled = true; say('Checking…');
    try {
      const { salt: old } = await api<{ salt: string }>('/api/admin/password'), salt = newSalt();
      const [current, proof] = [await stretch(now.input.value, old), await stretch(next.input.value, salt)];
      await api('/api/admin/password', { method: 'POST', body: { current, salt, proof } });
      f.reset(); say('Password changed. Every other device was signed out.');
    } catch (err) { say(errText(err), true); } finally { go.disabled = false; }
  });
  return f;
}

/** Browsers where the password alone is enough. */
async function browserList(): Promise<HTMLElement> {
  const rows = await api<{ id: number; label: string; last_used_at: string; here: boolean }[]>('/api/admin/browsers');
  return h('ul', { class: 'ed-files' }, rows.map((b) => {
    const del = h('button', { type: 'button', class: 'btn small danger' }, 'Remove');
    del.addEventListener('click', async () => {
      if (!confirm(`Remove ${b.label}${b.here ? ' (this browser)' : ''}? It will have to be set up again.`)) return;
      try { await api(`/api/admin/browsers/${b.id}`, { method: 'DELETE' }); await securityTab(); say('Removed.'); } catch (e) { say(errText(e), true); }
    });
    return h('li', {}, h('span', {}, `${b.label}${b.here ? ' (this one)' : ''} · last used ${b.last_used_at.slice(0, 10)}`), del);
  }));
}

async function securityTab() {
  const browsers = await browserList();
  const list = h('ul', { class: 'ed-files' });
  const draw = async () => {
    const keys = await api<{ id: string; label: string; created_at: string; last_used_at: string | null }[]>('/api/admin/passkeys');
    list.replaceChildren(...keys.map((k) => {
      const del = h('button', { type: 'button', class: 'btn small danger' }, 'Remove');
      del.addEventListener('click', async () => {
        if (!confirm(`Remove passkey “${k.label}”? That device can no longer sign in.`)) return;
        try { await api(`/api/admin/passkeys/${encodeURIComponent(k.id)}`, { method: 'DELETE' }); await draw(); say('Removed.'); } catch (e) { say(errText(e), true); }
      });
      return h('li', {}, h('span', {}, `${k.label} · added ${k.created_at.slice(0, 10)}${k.last_used_at ? ` · last used ${k.last_used_at.slice(0, 10)}` : ''}`), del);
    }));
    if (!keys.length) list.append(h('li', { class: 'ed-hint' }, 'None saved. You don’t need one.'));
  };
  const add = addPasskey(draw);
  body.replaceChildren(h('section', {}, h('h3', {}, 'Your browsers'), h('p', { class: 'ed-hint' }, 'In these, your password is enough. Everywhere else, even the right password is refused.'), browsers, phoneLink()),
    h('section', {}, h('h3', {}, 'Fingerprint or PIN (optional)'), add, list,
    h('p', { class: 'ed-hint' }, 'Lost a phone or laptop? Remove it in both lists.')),
    h('section', {}, h('h3', {}, 'Password'), changePassword(), h('p', { class: 'ed-hint' }, 'Forgot it? Run npm run new-password in the portfolio folder and choose a new one.')));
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
        try { await api(`/api/admin/audit/${r.id}/undo`, { method: 'POST', body: {} }); await reload(); say('Undone. Press “See it on the site” to look.'); logTab(); }
        catch (e) { say(errText(e), true); }
      });
      const row = (data as unknown as Record<string, unknown>)[r.table_name], hit = Array.isArray(row) ? (row as Row[]).find((x) => String(x.id) === r.row_id) : null;
      const what = hit ? String(hit.title ?? hit.name ?? hit.role ?? r.row_id) : r.row_id && !/^\d+$/.test(r.row_id) ? r.row_id : '';
      const verb: Record<string, string> = { insert: 'Added', update: 'Changed', delete: 'Deleted', upload: 'Uploaded', login: 'Signed in', login_failed: 'Failed sign-in' };
      return h('li', {}, h('time', {}, new Date(`${r.at.replace(' ', 'T')}Z`).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), ` ${verb[r.action] ?? r.action} ${r.table_name === 'auth' ? '' : r.table_name}${what ? `: ${what}` : ''} `, btn);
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
  const list = h('ul', { class: 'ed-files' }, repos.map((r) => {
    const add = h('button', { type: 'button', class: 'btn small' }, r.added ? 'On the site' : 'Add as draft') as HTMLButtonElement;
    add.disabled = r.added;
    add.addEventListener('click', async () => {
      const tech = [r.language, ...r.topics].filter(Boolean).slice(0, 10);
      try {
        await api('/api/admin/projects', { method: 'POST', body: {
          title: r.name.slice(0, 60), slug: slugOf(r.name, 'project'), subtitle: (r.description || r.name).slice(0, 120), hook: '', body: r.description.slice(0, 2000),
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
    h('p', { class: 'ed-hint' }, 'The tour shows the first five visible projects. New projects start hidden (draft). Write the story, then tick to publish.'), list));
}

const TABS: [string, string, () => void | Promise<void>][] = [
  ['update', 'Update', updateTab],
  ['projects', 'Projects', () => { listTab('projects', 'Projects and work experience'); }],
  ['skills', 'Tech stack', () => { listTab('skills', 'Tech stack'); }],
  ['profile', 'About me', () => singleTab('profile')],
  ['story', 'Story', storyTab],
  ['beyond', 'Leadership', blocksTab],
  ['chapters', 'Texts', () => { listTab('chapters', 'Texts'); }],
  ['import', 'GitHub', importTab],
  ['files', 'Files', filesTab],
  ['inbox', 'Inbox', inboxTab],
  ['stats', 'Stats', statsTab],
  ['health', 'Health', healthTab],
  ['security', 'Security', securityTab],
  ['settings', 'Look', () => singleTab('settings')],
  ['log', 'Undo', logTab],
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
  const viewBtn = h('button', { type: 'button', class: 'btn' }, 'See it on the site');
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
