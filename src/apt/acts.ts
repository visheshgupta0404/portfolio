import type { Content, GithubStats } from '../data/types';
import type { Act } from '../game/acts';
import { parseDetails, type Block, type Section } from '../data/casestudy';
import type { RoomId } from './layout';
import type { V3 } from './rail';

/** What one explanation step can hold, on top of the case-study blocks. */
export type StepBlock = Block
  | { t: 'groups'; items: { name: string; tags: string[] }[] }
  | { t: 'pairs'; items: { name: string; text: string; url?: string }[] }
  | { t: 'links'; items: { label: string; url: string; primary?: boolean }[] };
export interface Step { label: string; blocks: StepBlock[] }

/** An apartment stop: a game act, plus the camera's framing and the full explanation shown there. */
export interface AptAct extends Act {
  room: RoomId;
  /** Which room screen shows this act's screen style. */
  screenId: 'gaming' | 'study' | 'lab' | 'trophy' | 'server' | 'living';
  /** Short name for the chapter bar. */
  stop: string;
  /** Said while walking in: what this room is for. */
  roomLine: string;
  cam: V3;
  lookAt: V3;
  /** Upright screens see less to the sides: aim here instead. */
  lookPhone?: V3;
  steps: Step[];
  links: { label: string; url: string; primary?: boolean }[];
  /** Project stops only: everything, for the full case study. */
  project?: { index: number; image: string; sections: Section[]; tech: string[]; subtitle: string };
}

/** Short room-sign line shown over each door in the hallway. */
export const SIGN: Record<Exclude<RoomId, 'hall'>, string> = {
  gaming: 'HELLO', study: 'HOW I STARTED', lab: 'MY PROJECTS', trophy: 'TEAMS', server: 'LIVE NOW', living: 'CONTACT',
};

const SKILL_GROUPS: [string, string[]][] = [
  ['Languages', ['java', 'python', 'javascript', 'typescript', 'sql', 'c', 'c++', 'go', 'kotlin', 'bash']],
  ['Web and APIs', ['react', 'next.js', 'node.js', 'fastapi', 'express', 'html', 'css', 'tailwind', 'rest']],
  ['Data and AI', ['postgresql', 'supabase', 'sqlite', 'mysql', 'mongodb', 'duckdb', 'pandas', 'gemini', 'pytorch']],
  ['Tools', ['docker', 'git', 'github actions', 'cloudflare', 'linux', 'aws', 'vite']],
];
export function groupSkills(skills: string[]): { name: string; tags: string[] }[] {
  const left = new Set(skills);
  const out = SKILL_GROUPS.map(([name, keys]) => { const tags = skills.filter((s) => keys.includes(s.toLowerCase())); tags.forEach((t) => left.delete(t)); return { name, tags }; });
  if (left.size) out.push({ name: 'Also', tags: [...left] });
  return out.filter((g) => g.tags.length);
}

/** Live GitHub numbers for the server closet. */
export function githubBlocks(d: GithubStats): StepBlock[] {
  return [
    { t: 'stats', items: [{ value: String(d.repos), label: 'public repositories' }, { value: String(d.languages.length), label: `languages, mostly ${d.languages.slice(0, 2).map((l) => l.name).join(' and ')}` }] },
    { t: 'pairs', items: d.recent.filter((r) => r.name !== d.user).slice(0, 2).map((r) => ({ name: r.name, text: r.description || r.language, url: r.url })) },
  ];
}

export function buildAptActs(c: Content): AptAct[] {
  const ch = (slug: string) => c.chapters.find((x) => x.slug === slug);
  const p = (s: string): StepBlock => ({ t: 'p', text: s });
  const name = c.profile.name.split(' ')[0];
  const acts: AptAct[] = [];
  const projects = c.projects.filter((x) => x.visible !== false).slice(0, 4);
  const count = ['no', 'one', 'two', 'three', 'four'][projects.length];

  acts.push({
    key: 'prologue', room: 'gaming', screenId: 'gaming', act: 'START', cart: 'VISHESH.exe Start', heading: 'Gaming room', sub: 'Meet your host', roomLine: 'Come in and say hi',
    color: '#8b5cf6', sky: 'sunset', spot: 'desk', screen: 'menu', level: 1, achievement: 'Press Start', stop: 'Hello',
    at: [-5.75, -5.25], look: 'camera', pose: 'wave', bubble: `Hey, I'm ${name}. Come on in, I'll show you around.`,
    cam: [-6.35, 1.62, -1.95], lookAt: [-6.7, 1.3, -5.6], lookPhone: [-6.0, 1.25, -5.4],
    eyebrow: c.profile.headline, title: `Hi, I'm ${c.profile.name}`, body: c.profile.tagline, links: [],
    steps: [
      { label: 'About me', blocks: [p(c.profile.tagline), p(c.profile.openTo)] },
      { label: 'The tour', blocks: [{ t: 'pairs', items: [
        { name: 'Study', text: 'how I started, and what I know now' },
        { name: 'Project lab', text: `${count} projects, each explained step by step` },
        ...(c.beyond?.visible !== false ? [{ name: 'Trophy lounge', text: 'teams and events I help run' }] : []),
        ...(c.github?.visible !== false ? [{ name: 'Server closet', text: 'what I am building right now' }] : []),
        { name: 'Living room', text: 'how to reach me' },
      ] }] },
    ],
  });
  const cur = ch('curious');
  const curBody = cur?.body ?? [];
  acts.push({
    key: 'origin', room: 'study', screenId: 'study', act: 'STUDY', cart: 'Level 1 The Curious Kid', heading: 'Study', sub: 'How I started', roomLine: 'How I started, and what I know now',
    color: '#f59e0b', sky: 'dusk', spot: 'origins', screen: 'pixel', level: 2, achievement: 'First Build', stop: 'How I started',
    at: [-0.75, -6.15], look: 'camera', pose: 'talk', bubble: 'This shelf is where it started.',
    cam: [0.6, 1.62, -3.15], lookAt: [-2.15, 1.25, -6.2], lookPhone: [-2.3, 1.25, -5.6],
    eyebrow: 'How I started', title: cur?.title ?? 'How does this actually work?', body: curBody.slice(0, 2).join(' '), links: [],
    steps: curBody.length > 1 ? [{ label: 'The question', blocks: [p(curBody[0])] }, { label: 'First builds', blocks: curBody.slice(1).map(p) }] : [{ label: 'The question', blocks: curBody.map(p) }],
  });
  const fun = ch('fundamentals');
  acts.push({
    key: 'skills', room: 'study', screenId: 'study', act: 'STUDY', cart: 'Level 2 Training Arc', heading: 'Skill wall', sub: 'What I know', roomLine: 'What I know, and how I learned it',
    color: '#22d3ee', sky: 'night', spot: 'skills', screen: 'rpg', level: 3, achievement: 'Skill Tree Unlocked', stop: 'Skills',
    at: [2.7, -6.15], look: 'camera', pose: 'talk', bubble: 'Every light on this board is something I use.',
    cam: [-0.3, 1.62, -4.75], lookAt: [3.35, 1.7, -5.1], lookPhone: [3.35, 1.7, -4.75],
    eyebrow: 'What I know', title: fun?.title ?? 'The fundamentals', body: (fun?.body ?? []).slice(0, 2).join(' '), tags: c.skills.slice(0, 10), links: [],
    steps: [
      { label: 'Education', blocks: [...(fun?.meta ? [p(fun.meta)] : []), ...(fun?.body ?? []).map(p)] },
      { label: 'What I use', blocks: [{ t: 'groups', items: groupSkills(c.skills) }] },
    ],
  });
  projects.forEach((x, i) => {
    const sections = parseDetails(x.details);
    const X = 4.75 + i * 1.65;
    const links = [...(x.live ? [{ label: 'Open the live app', url: x.live, primary: true }] : []), ...(x.github ? [{ label: 'Code on GitHub', url: x.github }] : [])];
    acts.push({
      key: `project:${i}`, room: 'lab', screenId: 'lab', act: 'PROJECT LAB', cart: `Boss Fight ${x.title}`, heading: i === 0 ? 'Project lab' : x.title, sub: `Project ${i + 1} of ${projects.length}`,
      roomLine: `${count[0].toUpperCase()}${count.slice(1)} projects, explained one by one`,
      color: x.color || '#ef4444', sky: i < 2 ? 'late' : 'midnight', spot: `poster:${i}`, screen: 'boss', level: 4 + Math.min(i, 2), achievement: `Boss Defeated: ${x.title}`, stop: x.title,
      at: i === 3 ? [X - 0.72, -6.15] : [X + 0.95, -6.1], look: `poster:${i}`, pose: i % 2 ? 'talk' : 'point', bubble: i === 0 ? 'My projects live here. Each one fixes a real problem.' : x.subtitle,
      cam: [X, 1.72, -3.95], lookAt: [X, 1.82, -7.1],
      eyebrow: `Project ${i + 1} of ${projects.length}`, title: x.title, body: x.hook, tags: x.tech.slice(0, 6), links,
      steps: sections.length ? sections.slice(0, 4).map((s) => ({ label: s.title, blocks: s.blocks })) : [{ label: 'The problem', blocks: [p(x.hook)] }, { label: 'What I built', blocks: [p(x.body)] }],
      project: { index: i, image: x.image ?? '', sections, tech: x.tech, subtitle: x.subtitle },
    });
  });
  if (c.gameOver?.body) acts.push({
    key: 'gameover', room: 'lab', screenId: 'lab', act: 'PROJECT LAB', cart: 'Glitched', heading: 'Game over', sub: 'What failed, and what it taught me', roomLine: 'What failed, and what it taught me',
    color: '#ff2d55', sky: 'midnight', spot: 'labscreen', screen: 'glitch', level: 7, achievement: 'Respawned', stop: 'Game over',
    at: [9.3, -2.55], look: 'camera', pose: 'talk', bubble: 'Not every run is a win. This one taught me the most.',
    cam: [7.3, 1.62, -4.0], lookAt: [10.3, 1.65, -4.0],
    eyebrow: 'What failed', title: c.gameOver.title || 'Game over. Continue?', body: c.gameOver.body, links: [],
    steps: [{ label: 'The story', blocks: c.gameOver.body.split(/\n{2,}/).map(p) }],
  });
  if (c.beyond?.visible !== false) acts.push({
    key: 'coop', room: 'trophy', screenId: 'trophy', act: 'TROPHY LOUNGE', cart: 'Level 8 Co-op', heading: 'Trophy lounge', sub: 'Leading teams', roomLine: 'What I do away from the keyboard',
    color: '#facc15', sky: 'midnight', spot: 'trophies', screen: 'lobby', level: 8, achievement: 'Team Player', stop: 'Teams',
    at: [5.95, 5.85], look: 'camera', pose: 'talk', bubble: 'Building alone is fun. Teams ship bigger things.',
    cam: [7.25, 1.62, 3.3], lookAt: [7.1, 1.5, 6.95],
    eyebrow: 'Leading teams', title: c.beyond.title, body: c.beyond.body, tags: c.beyond.items.slice(0, 5).map((x) => x.org), links: [],
    steps: [{ label: 'Why', blocks: [p(c.beyond.body)] }, ...(c.beyond.items.length ? [{ label: 'What I run', blocks: [{ t: 'pairs' as const, items: c.beyond.items.slice(0, 6).map((x) => ({ name: x.role, text: x.org })) }] }] : [])],
  });
  if (c.github?.visible !== false) acts.push({
    key: 'live', room: 'server', screenId: 'server', act: 'SERVER CLOSET', cart: 'Level 9 Live Server', heading: 'Server closet', sub: 'Live from GitHub', roomLine: 'What I am building right now',
    color: '#22c55e', sky: 'deep', spot: 'monitorwall', screen: 'dashboard', level: 9, achievement: 'Live Server', stop: 'Live now',
    at: [-1.25, 6.35], look: 'camera', pose: 'talk', bubble: 'This wall updates itself from GitHub.',
    cam: [0.1, 1.64, 3.0], lookAt: [0, 1.66, 7.1],
    eyebrow: 'Live from GitHub', title: c.github.title, body: c.github.body, links: c.profile.github ? [{ label: 'My GitHub', url: c.profile.github }] : [],
    steps: [{ label: 'Right now', blocks: [...(c.currently ? [p(`Currently: ${c.currently}`)] : []), p(c.github.body)] }],
  });
  const end = c.chapters.find((x) => x.place === 'end');
  acts.push({
    key: 'player2', room: 'living', screenId: 'living', act: 'LIVING ROOM', cart: 'Player 2 Insert Coin', heading: 'Living room', sub: 'How to reach me', roomLine: "That's the tour. Let's talk",
    color: '#ffd28a', sky: 'sunrise', spot: 'window', screen: 'player2', level: 9, achievement: 'Tour Complete 100%', stop: 'Contact',
    at: [-9.25, 3.75], look: 'camera', pose: 'wave', bubble: 'Thanks for walking through. Want to build something together?',
    cam: [-6.3, 1.62, 2.75], lookAt: [-9.8, 1.35, 4.25], lookPhone: [-9.4, 1.35, 3.8],
    eyebrow: 'How to reach me', title: end?.title ?? "Let's build something.", body: c.profile.openTo, links: [],
    steps: [{ label: 'Contact', blocks: [...(end?.body ?? []).slice(0, 1).map(p), p(c.profile.openTo), { t: 'links', items: [
      { label: 'Email me', url: `mailto:${c.profile.email}`, primary: true },
      ...(c.profile.linkedin ? [{ label: 'LinkedIn', url: c.profile.linkedin }] : []),
      ...(c.profile.github ? [{ label: 'GitHub', url: c.profile.github }] : []),
      { label: c.profile.resume ? 'Résumé (PDF)' : 'One-page summary', url: c.profile.resume || '/resume' },
    ] }] }],
  });
  return acts;
}
