import { rolesOf } from '../data/roles';
import type { Calendar, Content, GithubStats, Project } from '../data/types';
import type { Act } from '../game/acts';
import { parseDetails, type Block, type Section } from '../data/casestudy';
import type { RoomId } from './layout';
import { roomName, type V3 } from './rail';
import { calendarStats } from '../data/calendar';
import { thousands } from '../data/words';
import { groupSkills, shownExperience, shownProjects, shownWork, station, techOf } from './stack';

/** What one explanation step can hold, on top of the case-study blocks. */
export type StepBlock = Block
  | { t: 'groups'; items: { name: string; tags: string[] }[] }
  /** `to`: the stop its name leads to (its key). */
  | { t: 'pairs'; items: { name: string; text: string; url?: string; to?: string }[] }
  | { t: 'heat'; cal: Calendar }
  /** One quiet line under everything else. */
  | { t: 'note'; text: string }
  | { t: 'links'; items: { label: string; url: string; primary?: boolean; view?: string }[] };
export interface Step { label: string; blocks: StepBlock[] }

/** An apartment stop: a game act, plus the camera's framing and the full explanation shown there. */
export interface AptAct extends Act {
  room: RoomId;
  /** Speech bubble on the host's left instead of his right. */
  bubbleLeft?: boolean;
  /** Little room beside what he shows: he keeps his arm this short (m), so his hand covers nothing. */
  reach?: number;
  /** On a phone: above the picture, where it would otherwise cover the first lines of the wall. */
  bubbleHigh?: boolean;
  /** Which room screen shows this act's screen style, if the room has one. */
  screenId?: 'gaming' | 'lab' | 'trophy';
  /** Short name for the chapter bar. */
  stop: string;
  /** Said while walking in: what this room is for. */
  roomLine: string;
  cam: V3;
  lookAt: V3;
  /** Upright screens see less to the sides: aim here instead. */
  lookPhone?: V3;
  /** Standing further back on tall phone screens, so wide walls still fit. */
  camPhone?: V3;
  /** Further back when little room is left beside the panel (a phone held sideways). */
  camTight?: V3;
  /** Metres across that have to fit beside the panel: in a narrow window the camera steps back until they do. */
  wide?: number;
  /** A wall picture to show as large as the window allows: its size and centre, and which way it faces. Overrides cam and lookAt. */
  frame?: { w: number; h: number; at: V3; faces: 's' | 'w'; keep?: number; /** `keep` is for a window 768 high and grows with it, because he does too. */ grows?: boolean };
  /** Something to look at on the way in (x, z): the big window. */
  glance?: [number, number];
  /** The same on upright screens, which see less to the sides. */
  glancePhone?: [number, number];
  /** From this step on he stands somewhere else: beside what he shows then. */
  moves?: { step: number; at: [number, number] };
  /** On upright screens, from this step on the camera looks at another part of the room, which they would never see otherwise. */
  turnPhone?: { step: number; look: V3 };
  steps: Step[];
  /** What can only be seen on the wall: said in the text version of the page. */
  spoken?: string;
  links: { label: string; url: string; primary?: boolean }[];
  /** Project and experience stops: everything, for the full case study. `index` is the wall screen (-1: the experience screen). */
  project?: { index: number; slug: string; image: string; sections: Section[]; tech: string[]; subtitle: string };
}

/** Fills the GitHub room's two steps with live data. */
export function githubSteps(d: GithubStats, note = ''): Step[] {
  const cal = d.calendar, s = cal && calendarStats(cal);
  const recent = d.recent.filter((r) => r.name !== d.user).slice(0, 3);
  return [
    { label: 'Contributions', blocks: [
      ...(cal && s ? [{ t: 'heat' as const, cal }, { t: 'stats' as const, items: [
        { value: thousands(s.total), label: 'contributions in the last year' },
        { value: String(s.active), label: `active days, longest streak ${s.longest} days` },
      ] }] : [{ t: 'p' as const, text: 'The live graph is unavailable right now. You can see it on my GitHub profile.' }]),
      ...(note ? [{ t: 'p' as const, text: note }] : []),
    ] },
    { label: 'Latest work', blocks: [
      { t: 'pairs', items: recent.map((r) => ({ name: r.name, text: r.description || r.language, url: r.url })) },
      { t: 'p', text: `${d.repos} public repositories, mostly ${d.languages.slice(0, 2).map((l) => l.name).join(' and ')}.` },
    ] },
  ];
}

const mailToMeet = (c: Content) => `mailto:${c.profile.email}?subject=${encodeURIComponent(`Meeting with ${c.profile.name}`)}&body=${encodeURIComponent('Hi! I saw your portfolio and would like to talk. These times work for me:\n\n')}`;
/** A calendar page once there is one (set in the editor), else a plain email. */
export const meeting = (c: Content) => (c.meeting ? { label: 'Book a meeting', plaque: 'Book a meeting', detail: 'Pick a time in my calendar', url: c.meeting } : { label: 'Email me to set up a time', plaque: 'Set up a time', detail: 'Email me to set up a time', url: mailToMeet(c) });

/** The sharp picture of an uploaded resume's first page, stored beside the PDF. */
export const resumePicture = (pdf: string) => (/^\/files\/[a-z0-9._-]+\.pdf$/.test(pdf) ? `${pdf.replace(/pdf$/, 'webp')}?hd` : undefined);

/** The key of the stop where a project, or the work experience, is explained. */
export const keyOf = (c: Content, x: Project) => (x === shownExperience(c) ? 'experience' : `project:${shownProjects(c).indexOf(x)}`);

/** The stop for a project's short name (-1: it is not on the tour). */
export const projectStop = (acts: Pick<AptAct, 'project'>[], slug: string) => acts.findIndex((a) => a.project?.slug === slug);

export function buildAptActs(c: Content): AptAct[] {
  const ch = (slug: string) => c.chapters.find((x) => x.slug === slug);
  const p = (s: string): StepBlock => ({ t: 'p', text: s });
  const name = c.profile.name.split(' ')[0];
  const acts: AptAct[] = [];
  const projects = shownProjects(c), work = shownExperience(c);
  const count = ['no', 'one', 'two', 'three', 'four', 'five'][projects.length];

  acts.push({
    key: 'prologue', room: 'gaming', screenId: 'gaming', act: 'START', cart: 'About me', heading: 'About me room', sub: 'Meet your host', roomLine: 'Come in and say hi',
    color: '#8b5cf6', sky: 'sunset', spot: 'desk', screen: 'menu', level: 1, achievement: 'Press Start', stop: 'About me',
    at: [-5.75, -5.25], moves: { step: ch('curious')?.body?.length ? 2 : 1, at: [-5.62, -6.28] }, look: 'camera', pose: 'wave', bubble: `Hey, I'm ${name}. Come on in, I'll show you around.`,
    cam: [-6.35, 1.62, -1.95], lookAt: [-6.7, 1.3, -5.6], camPhone: [-4.6, 1.62, -1.8], lookPhone: [-6.8, 1.35, -6.2], glance: [-10.5, -5.1], glancePhone: [-10.5, -3.3],
    ...(ch('curious')?.body?.length && { turnPhone: { step: 1, look: [-5.2, 1.12, -7] as V3 } }),   // the shelf with the games
    eyebrow: c.profile.headline, title: `Hi, I'm ${c.profile.name}`, body: c.profile.tagline, links: [],
    steps: [
      { label: 'About me', blocks: [p(c.profile.tagline), p(c.profile.openTo)] },
      ...(ch('curious')?.body?.length ? [{ label: 'How I started', blocks: ch('curious')!.body.slice(0, 2).map(p) }] : []),
      { label: 'The rooms', blocks: [{ t: 'pairs', items: [
        { name: roomName('study'), text: 'my tech stack, and where I used it' },
        { name: roomName('lab'), text: `${work ? 'my work experience, and ' : ''}${count} projects step by step` },
        ...(c.beyond?.visible !== false ? [{ name: roomName('trophy'), text: 'teams and events I help run' }] : []),
        ...(c.github?.visible !== false ? [{ name: roomName('server'), text: 'my live contribution graph' }] : []),
        { name: roomName('living'), text: 'my resume, links and email' },
      ] }] },
    ],
  });
  const fun = ch('fundamentals');
  acts.push({
    key: 'skills', room: 'study', act: 'STUDY ROOM', cart: 'Tech stack', heading: 'Study room', sub: 'My tech stack', roomLine: 'My tech stack, and where I used it',
    color: '#22d3ee', sky: 'dusk', spot: 'skills', screen: 'rpg', level: 3, achievement: 'Skill Tree Unlocked', stop: 'Tech stack',
    at: [2.8, -6.58], reach: 0.33, look: 'camera', bubbleLeft: true, pose: 'point', bubble: 'Every key is a tool I build with. Press one to see where.',
    cam: [-0.45, 1.62, -4.65], lookAt: [3.4, 1.6, -4.95], lookPhone: [3.4, 1.6, -4.72], camPhone: [-2.4, 1.62, -4.4], camTight: [-1.2, 1.62, -4.6], wide: 4.1,
    eyebrow: 'My tech stack', title: 'What I build with', body: (fun?.body ?? []).slice(0, 2).join(' '), tags: c.skills.slice(0, 10), links: [],
    steps: [
      // The wall shows the tools once and for all; the panel says where they did real work.
      ...(shownWork(c).length ? [{ label: 'Where I used it', blocks: [{ t: 'pairs' as const, items: shownWork(c).map((x) => ({ name: x.title, text: techOf(x).join(', '), to: keyOf(c, x) })) }] }] : [{ label: 'Tech stack', blocks: [{ t: 'groups' as const, items: groupSkills(c.skills) }] }]),
      ...(fun ? [{ label: 'How I learned', blocks: [...(fun.meta ? [p(fun.meta)] : []), ...fun.body.map(p)] }] : []),
    ],
    spoken: `What I build with: ${groupSkills(c.skills).map((g) => `${g.name}: ${g.tags.join(', ')}`).join('. ')}.`,
  });
  const roomLine = `${work ? 'My experience, then ' : ''}${work ? count : `${count[0].toUpperCase()}${count.slice(1)}`} projects, one by one`;
  const linksOf = (x: Project) => [...(x.live ? [{ label: 'Live app', url: x.live, primary: true }] : []), ...(x.github ? [{ label: 'Code', url: x.github }] : [])];
  if (work) {
    const sections = parseDetails(work.details);
    acts.push({
      key: 'experience', room: 'lab', act: 'PROJECT ROOM', cart: work.title, heading: 'Project room', sub: 'Experience', roomLine,
      color: work.color || '#5aa9ff', sky: 'night', spot: 'experience', screen: 'boss', level: 4, achievement: 'Real World Unlocked', stop: 'Experience',
      at: [10.14, -2.56], look: 'camera', pose: 'talk', bubble: '',
      cam: [6.8, 1.68, -3.9], lookAt: [10.3, 1.76, -3.9], camPhone: [6.2, 1.68, -3.9],
      frame: { w: 2.4, h: 1.94, at: [10.4, 1.82, -3.9], faces: 'w', keep: 150 },
      eyebrow: 'Experience', title: work.title, body: work.hook, tags: work.tech.slice(0, 6), links: linksOf(work),
      steps: sections.length ? sections.slice(0, 4).map((s) => ({ label: s.title, blocks: s.blocks })) : [{ label: 'What I did', blocks: [p(work.hook), p(work.body)] }],
      project: { index: -1, slug: work.slug, image: work.image ?? '', sections, tech: work.tech, subtitle: work.subtitle },
    });
  }
  projects.forEach((x, i) => {
    const sections = parseDetails(x.details), links = linksOf(x);
    const { x: X, k, z: Z } = station(i, projects.length);
    acts.push({
      key: `project:${i}`, room: 'lab', act: 'PROJECT ROOM', cart: x.title, heading: i === 0 && !work ? 'Project room' : x.title, sub: `Project ${i + 1} of ${projects.length}`,
      roomLine,
      color: x.color || '#ef4444', sky: i < 2 ? 'late' : 'midnight', spot: `poster:${i}`, screen: 'boss', level: 4 + Math.min(i, 2), achievement: `Boss Defeated: ${x.title}`, stop: x.title,
      at: [X + 1.0 * k, -6.45], look: `poster:${i}`, pose: i % 2 ? 'talk' : 'point', bubble: i === 0 ? 'My projects live here. Each one fixes a real problem.' : x.subtitle,
      cam: [X, 1.72, Z], lookAt: [X, 1.82, -7.1],
      frame: { w: 1.5 * k, h: 1.26 * k, at: [X, 1.95 + 0.155 * k, -7.12], faces: 's', keep: 40 },
      eyebrow: `Project ${i + 1} of ${projects.length}`, title: x.title, body: x.hook, tags: x.tech.slice(0, 6), links,
      steps: sections.length ? sections.slice(0, 4).map((s) => ({ label: s.title, blocks: s.blocks })) : [{ label: 'The problem', blocks: [p(x.hook)] }, { label: 'What I built', blocks: [p(x.body)] }],
      project: { index: i, slug: x.slug, image: x.image ?? '', sections, tech: x.tech, subtitle: x.subtitle },
    });
  });
  if (c.gameOver?.body) acts.push({
    key: 'gameover', room: 'lab', screenId: 'lab', act: 'PROJECT ROOM', cart: 'What failed', heading: 'Game over', sub: 'What failed, and what it taught me', roomLine: 'What failed, and what it taught me',
    color: '#ff2d55', sky: 'midnight', spot: 'labscreen', screen: 'glitch', level: 7, achievement: 'Respawned', stop: 'Game over',
    at: [4.4, -5.9], look: 'camera', pose: 'talk', bubble: 'Not every run is a win. This one taught me the most.',
    cam: [6.6, 1.62, -4.4], lookAt: [3.6, 1.65, -4.4],
    eyebrow: 'What failed', title: c.gameOver.title || 'Game over. Continue?', body: c.gameOver.body, links: [],
    steps: [{ label: 'The story', blocks: c.gameOver.body.split(/\n{2,}/).map(p) }],
  });
  if (c.beyond?.visible !== false) acts.push({
    key: 'coop', room: 'trophy', screenId: 'trophy', act: 'LEADERSHIP ROOM', cart: 'Leadership', heading: 'Leadership room', sub: 'Leading teams', roomLine: 'Teams and events I help run',
    color: '#facc15', sky: 'midnight', spot: 'trophies', screen: 'lobby', level: 8, achievement: 'Team Player', stop: 'Leadership',
    at: [6.08, 5.85], look: 'camera', pose: 'talk', bubbleHigh: true, bubble: 'Building alone is fun. Teams ship bigger things.',
    cam: [7.25, 1.62, 3.3], lookAt: [7.1, 1.5, 6.95], camPhone: [7.1, 1.62, 2.5], lookPhone: [7.03, 1.5, 6.95], wide: 3.3,
    eyebrow: 'Leading teams', title: c.beyond.title, body: c.beyond.body, tags: rolesOf(c.beyond.items).slice(0, 5).map((x) => x.org), links: [],
    steps: [{ label: 'Why', blocks: [p(c.beyond.body)] }, ...(c.beyond.items.length ? [{ label: 'What I run', blocks: [{ t: 'pairs' as const, items: rolesOf(c.beyond.items.slice(0, 6)).map((x) => ({ name: x.role, text: [x.org, x.dates && `${x.dates}${x.past ? ' (past)' : ''}`].filter(Boolean).join(' · ') })) }] }] : [])],
  });
  if (c.github?.visible !== false) acts.push({
    key: 'live', room: 'server', act: 'GITHUB ROOM', cart: 'GitHub', heading: 'GitHub room', sub: 'Live from GitHub', roomLine: 'My contribution graph, live from GitHub',
    color: '#22c55e', sky: 'deep', spot: 'monitorwall', screen: 'dashboard', level: 9, achievement: 'Live Server', stop: 'GitHub',
    at: [-1.4, 6.3], look: 'camera', pose: 'talk', bubble: 'This is my real GitHub graph. It updates itself.',
    cam: [0.1, 1.64, 3.0], lookAt: [0, 1.66, 7.1], camPhone: [0.05, 1.64, 1.5], lookPhone: [0.05, 1.68, 7.1], wide: 3.6,
    eyebrow: 'Live from GitHub', title: c.github.title, body: c.github.body, links: c.profile.github ? [{ label: 'My GitHub', url: c.profile.github }] : [],
    steps: [{ label: 'Contributions', blocks: [p('Loading the live graph…')] }, { label: 'Latest work', blocks: [p(c.github.body)] }],
  });
  const end = c.chapters.find((x) => x.place === 'end');
  acts.push({
    key: 'player2', room: 'living', act: 'CONTACT ROOM', cart: 'Contact me', heading: 'Contact room', sub: 'Resume and links', roomLine: 'My resume, and every way to reach me',
    color: '#ffd28a', sky: 'sunrise', spot: 'contact', screen: 'player2', level: 9, achievement: 'Tour Complete 100%', stop: 'Resume and contact',
    at: [-3.98, 6.1], reach: 0.25, look: 'camera', pose: 'talk', bubble: 'Take my resume, or click any plaque to reach me.',
    cam: [-7.05, 1.62, 4.35], lookAt: [-3.6, 1.55, 4.8], lookPhone: [-3.6, 1.55, 4.6], camPhone: [-7.95, 1.62, 4.5],
    frame: { w: 2.34, h: 1.8, at: [-3.61, 1.64, 4.58], faces: 'w', keep: 218, grows: true },
    eyebrow: 'How to reach me', title: end?.title ?? "Let's build something.", body: c.profile.openTo, links: [],
    steps: [{ label: 'Contact', blocks: [...(end?.body ?? []).slice(0, 1).map(p), p(c.profile.openTo), { t: 'links', items: [
      c.profile.resume ? { label: 'Read my resume', url: c.profile.resume, primary: true, view: resumePicture(c.profile.resume) } : { label: 'One-page resume', url: '/resume', primary: true },
      { label: 'Email', url: `mailto:${c.profile.email}` },
      { label: meeting(c).label, url: meeting(c).url },
      ...(c.profile.linkedin ? [{ label: 'LinkedIn', url: c.profile.linkedin }] : []),
      ...(c.profile.github ? [{ label: 'GitHub', url: c.profile.github }] : []),
      ...(c.profile.leetcode ? [{ label: 'LeetCode', url: c.profile.leetcode }] : []),
    ] }] }],
  });
  return acts;
}
