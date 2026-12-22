import type { Content } from '../data/types';
import type { ScreenStyle } from './screens';

/** Time of day shown through the window; each act sits at one of these. */
export type Sky = 'sunset' | 'dusk' | 'night' | 'late' | 'midnight' | 'deep' | 'sunrise';

/**
 * One act of the room tour. Everything that makes an act feel separate lives here:
 * cartridge label, colour, sky, which zone the spotlight lights, and the monitor's screen style.
 */
export interface Act {
  key: string;
  /** Short act label on the title card, e.g. "ACT II". */
  act: string;
  /** Text on the cartridge. */
  cart: string;
  heading: string;
  sub: string;
  color: string;
  sky: Sky;
  /** Room anchor the spotlight points at. */
  spot: string;
  screen: ScreenStyle;
  level: number;
  achievement: string;
  /** Where the guide stands (x, z), what it faces, and what it does. */
  at: [number, number];
  look: string;
  pose: 'wave' | 'point' | 'talk';
  bubble: string;
  eyebrow: string;
  title: string;
  body: string;
  tags?: string[];
}

export function buildActs(c: Content): Act[] {
  const ch = (slug: string) => c.chapters.find((x) => x.slug === slug);
  const first = (s?: string[]) => (s ?? []).slice(0, 2).join(' ');
  const name = c.profile.name.split(' ')[0];
  const acts: Act[] = [];

  acts.push({
    key: 'prologue', act: 'PROLOGUE', cart: 'Vishesh Gupta Start', heading: 'PLAYER ONE HAS ENTERED THE ROOM', sub: 'Who I am, and what this journey will show you',
    color: '#8b5cf6', sky: 'sunset', spot: 'desk', screen: 'menu', level: 1, achievement: 'Press Start',
    at: [-3.0, -2.5], look: 'camera', pose: 'wave', bubble: `Oh hey! I'm ${name}. Want the tour? It's kind of my whole story.`,
    eyebrow: c.profile.headline, title: c.profile.name, body: c.profile.tagline,
  });
  const cur = ch('curious');
  acts.push({
    key: 'origin', act: 'ACT I', cart: 'Level 1 The Curious Kid', heading: 'LEVEL 1: THE CURIOUS KID', sub: 'Where my curiosity about how things work began',
    color: '#f59e0b', sky: 'dusk', spot: 'origins', screen: 'pixel', level: 1, achievement: 'First Build',
    at: [-5.3, -1.5], look: 'origins', pose: 'point', bubble: 'This is where it started…',
    eyebrow: cur?.eyebrow ?? 'Chapter 01', title: cur?.title ?? 'How does this actually work?', body: first(cur?.body),
  });
  const fun = ch('fundamentals');
  acts.push({
    key: 'skills', act: 'ACT II', cart: 'Level 2 Training Arc', heading: 'LEVEL 2: GRINDING THE FUNDAMENTALS', sub: 'The skills I trained, one unlock at a time',
    color: '#22d3ee', sky: 'night', spot: 'skills', screen: 'rpg', level: 3, achievement: 'Skill Tree Unlocked',
    at: [-5.2, 1.7], look: 'skills', pose: 'talk', bubble: 'Every good character needs a training arc. This was mine.',
    eyebrow: fun?.eyebrow ?? 'Chapter 02', title: fun?.title ?? 'The fundamentals', body: first(fun?.body), tags: c.skills.slice(0, 10),
  });
  const projects = c.projects.filter((p) => p.visible !== false).slice(0, 4);
  projects.forEach((p, i) => acts.push({
    key: `project:${i}`, act: 'ACT III', cart: `Boss Fight ${p.title}`, heading: `BOSS FIGHT ${i + 1}: ${p.title.toUpperCase()}`, sub: 'A real problem I faced, and how I beat it',
    color: p.color || '#ef4444', sky: i < 2 ? 'late' : 'midnight', spot: `poster:${i}`, screen: 'boss', level: 4 + i, achievement: `Boss Defeated: ${p.title}`,
    at: [0.6 + i * 1.15, -3.3], look: `poster:${i}`, pose: i === 0 ? 'point' : 'talk', bubble: i === 0 ? 'These are my boss fights: real problems I took on.' : p.subtitle,
    eyebrow: `Boss ${i + 1} / ${projects.length}`, title: p.title, body: p.hook, tags: p.tech.slice(0, 5),
  }));
  acts.push({
    key: 'gameover', act: 'INTERLUDE', cart: 'Glitched', heading: 'GAME OVER… CONTINUE?', sub: 'Something that failed, and what it taught me',
    color: '#ff2d55', sky: 'midnight', spot: 'center', screen: 'glitch', level: 7, achievement: 'Respawned',
    at: [2.3, -1.3], look: 'desk', pose: 'talk', bubble: 'Not every run is a win. This one taught me the most.',
    eyebrow: 'Interlude', title: 'Game Over… Continue?', body: 'Your story of something that failed, and what it taught you, goes here. You write this one in Phase 2.',
  });
  if (c.beyond?.visible !== false) acts.push({
    key: 'coop', act: 'ACT IV', cart: 'Level 8 Co-op', heading: 'LEVEL 8: CO-OP, LEADING TEAMS', sub: 'What I do beyond code: leadership, events, campus life',
    color: '#facc15', sky: 'midnight', spot: 'trophies', screen: 'lobby', level: 8, achievement: 'Team Player',
    at: [5.0, -2.9], look: 'trophies', pose: 'talk', bubble: 'Solo is fun. Teams are where real things ship.',
    eyebrow: 'Multiplayer', title: c.beyond.title, body: c.beyond.body, tags: c.beyond.items.slice(0, 5).map((x) => x.org),
  });
  if (c.github?.visible !== false) acts.push({
    key: 'live', act: 'ACT V', cart: 'Level 9 Live Server', heading: 'LEVEL 9: LIVE SERVER', sub: "What I'm building right now, live from GitHub",
    color: '#22c55e', sky: 'deep', spot: 'tv', screen: 'dashboard', level: 9, achievement: 'Live Server',
    at: [4.5, -1.4], look: 'tv', pose: 'point', bubble: "This part updates itself. I'm still playing.",
    eyebrow: 'Live', title: c.github.title, body: c.github.body,
  });
  const end = c.chapters.find((x) => x.place === 'end');
  acts.push({
    key: 'player2', act: 'EPILOGUE', cart: 'Player 2 Insert Coin', heading: 'NEXT LEVEL: YOUR TEAM?', sub: "I'm open to SDE roles. Here's how to reach me.",
    color: '#ffd28a', sky: 'sunrise', spot: 'window', screen: 'player2', level: 9, achievement: 'Tour Complete 100%',
    at: [5.4, 2.4], look: 'camera', pose: 'wave', bubble: "That's my story so far. Want to play the next level together?",
    eyebrow: end?.eyebrow ?? 'Player 2 wanted', title: end?.title ?? "Let's build something.", body: c.profile.openTo,
  });
  return acts;
}
