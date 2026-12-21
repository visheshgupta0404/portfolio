import type { Content } from '../data/types';
import type { Act } from '../game/acts';
import type { RoomId } from './layout';

/** An apartment act: a game act plus the room it happens in and the screen that shows it. */
export interface AptAct extends Act {
  room: RoomId;
  /** Which room screen shows this act's screen style. */
  screenId: 'gaming' | 'study' | 'lab' | 'trophy' | 'server' | 'living';
}

/** Short room-sign line shown over each door in the hallway. */
export const SIGN: Record<Exclude<RoomId, 'hall'>, string> = {
  gaming: 'PROLOGUE', study: 'ACT I · II', lab: 'ACT III · BOSSES', trophy: 'ACT IV · CO-OP', server: 'ACT V · LIVE', living: 'START · EPILOGUE',
};

export function buildAptActs(c: Content): AptAct[] {
  const ch = (slug: string) => c.chapters.find((x) => x.slug === slug);
  const first = (s?: string[]) => (s ?? []).slice(0, 2).join(' ');
  const name = c.profile.name.split(' ')[0];
  const acts: AptAct[] = [];

  acts.push({
    key: 'prologue', room: 'gaming', screenId: 'gaming', act: 'PROLOGUE', cart: 'VISHESH.exe Start', heading: 'PLAYER ONE HAS ENTERED THE ROOM', sub: 'Who I am, and what this tour will show you',
    color: '#8b5cf6', sky: 'sunset', spot: 'desk', screen: 'menu', level: 1, achievement: 'Press Start',
    at: [-7.2, -4.4], look: 'camera', pose: 'wave', bubble: `Oh hey! I'm ${name}. Want the tour? It's kind of my whole story.`,
    eyebrow: c.profile.headline, title: c.profile.name, body: c.profile.tagline,
  });
  const cur = ch('curious');
  acts.push({
    key: 'origin', room: 'study', screenId: 'study', act: 'ACT I', cart: 'Level 1 The Curious Kid', heading: 'LEVEL 1: THE CURIOUS KID', sub: 'Where my curiosity about how things work began',
    color: '#f59e0b', sky: 'dusk', spot: 'origins', screen: 'pixel', level: 2, achievement: 'First Build',
    at: [-1.9, -5.3], look: 'origins', pose: 'point', bubble: 'This is where it started…',
    eyebrow: cur?.eyebrow ?? 'Chapter 01', title: cur?.title ?? 'How does this actually work?', body: first(cur?.body),
  });
  const fun = ch('fundamentals');
  acts.push({
    key: 'skills', room: 'study', screenId: 'study', act: 'ACT II', cart: 'Level 2 Training Arc', heading: 'LEVEL 2: GRINDING THE FUNDAMENTALS', sub: 'The skills I trained, one unlock at a time',
    color: '#22d3ee', sky: 'night', spot: 'skills', screen: 'rpg', level: 3, achievement: 'Skill Tree Unlocked',
    at: [1.6, -4.4], look: 'skills', pose: 'talk', bubble: 'Every good character needs a training arc. This was mine.',
    eyebrow: fun?.eyebrow ?? 'Chapter 02', title: fun?.title ?? 'The fundamentals', body: first(fun?.body), tags: c.skills.slice(0, 10),
  });
  const projects = c.projects.filter((p) => p.visible !== false).slice(0, 4);
  projects.forEach((p, i) => acts.push({
    key: `project:${i}`, room: 'lab', screenId: 'lab', act: 'ACT III', cart: `Boss Fight ${p.title}`, heading: `BOSS FIGHT ${i + 1}: ${p.title.toUpperCase()}`, sub: 'A real problem I faced, and how I beat it',
    color: p.color || '#ef4444', sky: i < 2 ? 'late' : 'midnight', spot: `poster:${i}`, screen: 'boss', level: 4 + Math.min(i, 2), achievement: `Boss Defeated: ${p.title}`,
    at: [4.75 + i * 1.65, -5.2], look: `poster:${i}`, pose: i === 0 ? 'point' : 'talk', bubble: i === 0 ? 'Welcome to the lab. These are my boss fights: real problems I took on.' : p.subtitle,
    eyebrow: `Boss ${i + 1} / ${projects.length}`, title: p.title, body: p.hook, tags: p.tech.slice(0, 5),
  }));
  if (c.gameOver?.body) acts.push({
    key: 'gameover', room: 'lab', screenId: 'lab', act: 'INTERLUDE', cart: 'Glitched', heading: 'GAME OVER… CONTINUE?', sub: 'Something that failed, and what it taught me',
    color: '#ff2d55', sky: 'midnight', spot: 'labscreen', screen: 'glitch', level: 7, achievement: 'Respawned',
    at: [8.2, -3.0], look: 'labscreen', pose: 'talk', bubble: 'Not every run is a win. This one taught me the most.',
    eyebrow: 'Interlude', title: c.gameOver.title || 'Game Over… Continue?', body: c.gameOver.body,
  });
  if (c.beyond?.visible !== false) acts.push({
    key: 'coop', room: 'trophy', screenId: 'trophy', act: 'ACT IV', cart: 'Level 8 Co-op', heading: 'LEVEL 8: CO-OP, LEADING TEAMS', sub: 'What I do beyond code: leadership, events, campus life',
    color: '#facc15', sky: 'midnight', spot: 'trophies', screen: 'lobby', level: 8, achievement: 'Team Player',
    at: [7.0, 5.0], look: 'trophies', pose: 'talk', bubble: 'Solo is fun. Teams are where real things ship.',
    eyebrow: 'Multiplayer', title: c.beyond.title, body: c.beyond.body, tags: c.beyond.items.slice(0, 5).map((x) => x.org),
  });
  if (c.github?.visible !== false) acts.push({
    key: 'live', room: 'server', screenId: 'server', act: 'ACT V', cart: 'Level 9 Live Server', heading: 'LEVEL 9: LIVE SERVER', sub: "What I'm building right now, live from GitHub",
    color: '#22c55e', sky: 'deep', spot: 'monitorwall', screen: 'dashboard', level: 9, achievement: 'Live Server',
    at: [0, 4.6], look: 'monitorwall', pose: 'point', bubble: "The server closet. This part updates itself. I'm still playing.",
    eyebrow: 'Live', title: c.github.title, body: c.github.body, tags: c.currently ? [`Currently: ${c.currently}`] : undefined,
  });
  const end = c.chapters.find((x) => x.place === 'end');
  acts.push({
    key: 'player2', room: 'living', screenId: 'living', act: 'EPILOGUE', cart: 'Player 2 Insert Coin', heading: 'NEXT LEVEL: YOUR TEAM?', sub: "I'm open to SDE roles. Here's how to reach me.",
    color: '#ffd28a', sky: 'sunrise', spot: 'window', screen: 'player2', level: 9, achievement: 'Tour Complete 100%',
    at: [-9.2, 4.3], look: 'camera', pose: 'wave', bubble: "That's my story so far. Want to play the next level together?",
    eyebrow: end?.eyebrow ?? 'Player 2 wanted', title: end?.title ?? "Let's build something.", body: c.profile.openTo,
  });
  return acts;
}
