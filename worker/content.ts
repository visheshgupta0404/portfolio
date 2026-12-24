import type { Content } from '../src/data/types';

interface ProfileRow { name: string; headline: string; tagline: string; location: string; email: string; github: string; linkedin: string; leetcode: string; photo: string; resume: string; open_to: string }
interface ChapterRow { slug: string; place: 'before' | 'end'; eyebrow: string; title: string; meta: string | null; body: string; shape: string; color: string; show_skills: number; visible: number }
interface ProjectRow { slug: string; title: string; subtitle: string; hook: string; body: string; tech: string; github: string; live: string; shape: string; color: string; visible: number; details: string; image: string; experience: number }
interface BlockRow { key: 'github' | 'beyond'; title: string; body: string; shape: string; color: string; visible: number }
interface SettingsRow { accent: string; particles: number; particle_size: number }

const list = (s: string): string[] => {
  try { const v = JSON.parse(s); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
};

/**
 * Builds the public site content. Selects named columns of visible rows only,
 * so private columns/tables can never leak through this endpoint.
 */
export async function readContent(db: D1Database, includeHidden = false): Promise<Content> {
  // columns of migration 0014, read on their own: the site keeps working if the code is live before the migration
  const extras = db.prepare('SELECT meeting_url, github_note, github_note_visible FROM story WHERE id = 1').first<{ meeting_url: string; github_note: string; github_note_visible: number }>().catch(() => null);
  const vis = includeHidden ? '1 = 1' : 'visible = 1';
  const [profile, chapters, projects, skills, blocks, activities, settings, timeline, testimonials, certificates, story] = await db.batch([
    db.prepare('SELECT name, headline, tagline, location, email, github, linkedin, leetcode, photo, resume, open_to FROM profile WHERE id = 1'),
    db.prepare(`SELECT slug, place, eyebrow, title, meta, body, shape, color, show_skills, visible FROM chapters WHERE ${vis} ORDER BY sort, id`),
    db.prepare(`SELECT slug, title, subtitle, hook, body, tech, github, live, shape, color, visible, details, image, experience FROM projects WHERE ${vis} ORDER BY sort, id`),
    db.prepare(`SELECT name FROM skills WHERE ${vis} ORDER BY sort, id`),
    db.prepare("SELECT key, title, body, shape, color, visible FROM blocks WHERE key IN ('github', 'beyond')"),
    db.prepare(`SELECT role, org FROM activities WHERE ${vis} ORDER BY sort, id`),
    db.prepare('SELECT accent, particles, particle_size FROM settings WHERE id = 1'),
    db.prepare(`SELECT year, title FROM timeline WHERE ${vis} ORDER BY sort, id`),
    db.prepare(`SELECT quote, who FROM testimonials WHERE ${vis} ORDER BY sort, id`),
    db.prepare(`SELECT title, issuer, url FROM certificates WHERE ${vis} ORDER BY sort, id`),
    db.prepare('SELECT gameover_title, gameover_body, gameover_visible, education, currently FROM story WHERE id = 1'),
  ]);
  const E = await extras;
  const G = (story.results as unknown as { gameover_title: string; gameover_body: string; gameover_visible: number; education: string; currently: string }[])[0];
  const P = (profile.results as unknown as ProfileRow[])[0];
  const S = (settings.results as unknown as SettingsRow[])[0];
  if (!P || !S) throw new Error('content not seeded');
  const B = blocks.results as unknown as BlockRow[];
  const block = (k: BlockRow['key']) => {
    const b = B.find((x) => x.key === k);
    return b ? { title: b.title, body: b.body, shape: b.shape, color: b.color, visible: b.visible === 1 }
      : { title: '', body: '', shape: 'sphere', color: S.accent, visible: false };
  };
  return {
    profile: {
      name: P.name, headline: P.headline, tagline: P.tagline, location: P.location, email: P.email,
      github: P.github, linkedin: P.linkedin, leetcode: P.leetcode || undefined, photo: P.photo, resume: P.resume, openTo: P.open_to,
    },
    chapters: (chapters.results as unknown as ChapterRow[]).map((c) => ({
      slug: c.slug, place: c.place, eyebrow: c.eyebrow, title: c.title, meta: c.meta ?? undefined, body: list(c.body),
      shape: c.shape, color: c.color, showSkills: c.show_skills === 1, visible: c.visible === 1,
    })),
    projects: (projects.results as unknown as ProjectRow[]).map((p) => ({
      slug: p.slug, title: p.title, subtitle: p.subtitle, hook: p.hook, body: p.body, tech: list(p.tech),
      github: p.github, live: p.live, shape: p.shape, color: p.color, visible: p.visible === 1, details: p.details, image: p.image, experience: p.experience === 1,
    })),
    skills: (skills.results as unknown as { name: string }[]).map((s) => s.name),
    github: block('github'),
    beyond: { ...block('beyond'), items: activities.results as unknown as { role: string; org: string }[] },
    settings: { accent: S.accent, particles: S.particles, particleSize: S.particle_size },
    timeline: timeline.results as unknown as { year: string; title: string }[],
    testimonials: testimonials.results as unknown as { quote: string; who: string }[],
    certificates: certificates.results as unknown as { title: string; issuer: string; url: string }[],
    education: G?.education ?? '',
    currently: G?.currently ?? '',
    meeting: E?.meeting_url ?? '',
    githubNote: E && (includeHidden || E.github_note_visible === 1) ? E.github_note : '',
    gameOver: G && G.gameover_body && (includeHidden || G.gameover_visible === 1) ? { title: G.gameover_title, body: G.gameover_body } : null,
  };
}
