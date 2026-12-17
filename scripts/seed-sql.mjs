// Turns public/content.json into SQL that fills the D1 tables.
// Usage: node scripts/seed-sql.mjs > scripts/seed.sql
import { readFileSync } from 'node:fs';

const c = JSON.parse(readFileSync(new URL('../public/content.json', import.meta.url), 'utf8'));
const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => q(JSON.stringify(a ?? []));
const b = (v) => (v ? 1 : 0);
const out = [];

const p = c.profile;
out.push(`insert into profile (id, name, headline, tagline, location, email, github, linkedin, leetcode, photo, resume, open_to) values (1, ${[p.name, p.headline, p.tagline, p.location, p.email, p.github, p.linkedin, p.leetcode ?? '', p.photo, p.resume, p.openTo].map(q).join(', ')})
  on conflict (id) do update set name = excluded.name, headline = excluded.headline, tagline = excluded.tagline, location = excluded.location, email = excluded.email, github = excluded.github, linkedin = excluded.linkedin, leetcode = excluded.leetcode, photo = excluded.photo, resume = excluded.resume, open_to = excluded.open_to;`);

c.chapters.forEach((ch, i) => out.push(`insert into chapters (slug, place, eyebrow, title, meta, body, shape, color, show_skills, sort, visible) values (${q(ch.slug)}, ${q(ch.place)}, ${q(ch.eyebrow)}, ${q(ch.title)}, ${q(ch.meta)}, ${arr(ch.body)}, ${q(ch.shape)}, ${q(ch.color)}, ${b(ch.showSkills)}, ${i}, ${b(ch.visible)})
  on conflict (slug) do update set place = excluded.place, eyebrow = excluded.eyebrow, title = excluded.title, meta = excluded.meta, body = excluded.body, shape = excluded.shape, color = excluded.color, show_skills = excluded.show_skills, sort = excluded.sort, visible = excluded.visible;`));

c.projects.forEach((pr, i) => out.push(`insert into projects (slug, title, subtitle, hook, body, tech, github, live, shape, color, sort, visible) values (${q(pr.slug)}, ${q(pr.title)}, ${q(pr.subtitle)}, ${q(pr.hook)}, ${q(pr.body)}, ${arr(pr.tech)}, ${q(pr.github)}, ${q(pr.live)}, ${q(pr.shape)}, ${q(pr.color)}, ${i}, ${b(pr.visible)})
  on conflict (slug) do update set title = excluded.title, subtitle = excluded.subtitle, hook = excluded.hook, body = excluded.body, tech = excluded.tech, github = excluded.github, live = excluded.live, shape = excluded.shape, color = excluded.color, sort = excluded.sort, visible = excluded.visible;`));

c.skills.forEach((s, i) => out.push(`insert into skills (name, sort) values (${q(s)}, ${i}) on conflict (name) do update set sort = excluded.sort;`));

for (const key of ['github', 'beyond']) {
  const bl = c[key];
  out.push(`insert into blocks (key, title, body, shape, color, visible) values (${q(key)}, ${q(bl.title)}, ${q(bl.body)}, ${q(bl.shape)}, ${q(bl.color)}, ${b(bl.visible)})
  on conflict (key) do update set title = excluded.title, body = excluded.body, shape = excluded.shape, color = excluded.color, visible = excluded.visible;`);
}

out.push('delete from activities;');
c.beyond.items.forEach((a, i) => out.push(`insert into activities (role, org, sort) values (${q(a.role)}, ${q(a.org)}, ${i});`));

const s = c.settings;
out.push(`insert into settings (id, accent, particles, particle_size) values (1, ${q(s.accent)}, ${Number(s.particles)}, ${Number(s.particleSize)})
  on conflict (id) do update set accent = excluded.accent, particles = excluded.particles, particle_size = excluded.particle_size;`);

console.log(`-- Generated from public/content.json by scripts/seed-sql.mjs\n${out.join('\n')}`);
