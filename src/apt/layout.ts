/**
 * The apartment floor plan (metres). x: -10.5 (left) … +10.5 (right); z: -7.25 (back) … +7.25. The front door is at the left end of the hallway.
 *
 *   ┌──────────┬──────────┬──────────┐ z=-7.25
 *   │ about me ◄► study   ◄► project  │  ids: gaming, study, lab
 *   ├──door────┴──door────┴──door────┤ z=-1.25
 * FRONT          hallway              │
 *   ├──door────┬──door────┬──door────┤ z= 1.25
 *   │ contact  │ github   │ leaders  │  ids: living, server, trophy
 *   └──────────┴──────────┴──────────┘ z= 7.25
 */
export type RoomId = 'living' | 'hall' | 'gaming' | 'study' | 'lab' | 'server' | 'trophy';

export interface RoomDef {
  id: RoomId;
  name: string;
  /** What a visitor will find there. Shown under the name on every door plate. */
  sees: string;
  x0: number; x1: number; z0: number; z1: number;
  floor: 'wood' | 'dark' | 'oak' | 'tile' | 'carpet' | 'steel';
  paint: string;
  /** Colour of the room's ceiling light. */
  light: string;
}

export const WALL_H = 3.2;
export const WALL_T = 0.16;
export const DOOR_W = 1.0;
export const DOOR_H = 2.2;

export const ROOMS: RoomDef[] = [
  { id: 'gaming', name: 'ABOUT ME ROOM', sees: 'WHO I AM', x0: -10.5, x1: -3.5, z0: -7.25, z1: -1.25, floor: 'dark', paint: '#2f3048', light: '#cdbfff' },
  { id: 'study', name: 'STUDY ROOM', sees: 'MY TECH STACK', x0: -3.5, x1: 3.5, z0: -7.25, z1: -1.25, floor: 'oak', paint: '#5c4b38', light: '#ffd9a8' },
  { id: 'lab', name: 'PROJECT ROOM', sees: 'WHAT I HAVE BUILT', x0: 3.5, x1: 10.5, z0: -7.25, z1: -1.25, floor: 'tile', paint: '#2a3342', light: '#cfe0ff' },
  { id: 'hall', name: 'HALLWAY', sees: 'TO THE OTHER ROOMS', x0: -10.5, x1: 10.5, z0: -1.25, z1: 1.25, floor: 'wood', paint: '#4a4145', light: '#ffe3c2' },
  { id: 'living', name: 'CONTACT ROOM', sees: 'RESUME AND LINKS', x0: -10.5, x1: -3.5, z0: 1.25, z1: 7.25, floor: 'wood', paint: '#4b4048', light: '#ffd7a8' },
  { id: 'server', name: 'GITHUB ROOM', sees: 'MY LIVE CODING ACTIVITY', x0: -3.5, x1: 3.5, z0: 1.25, z1: 7.25, floor: 'steel', paint: '#1e2e30', light: '#b6ffd4' },
  { id: 'trophy', name: 'LEADERSHIP ROOM', sees: 'TEAMS AND EVENTS I RUN', x0: 3.5, x1: 10.5, z0: 1.25, z1: 7.25, floor: 'carpet', paint: '#52401f', light: '#ffe2a0' },
];
export const room = (id: RoomId) => ROOMS.find((r) => r.id === id)!;

/** A door in a wall. `axis: 'x'` = the wall runs along x (constant z); `'z'` = the wall runs along z (constant x). */
export interface DoorDef { id: string; a: RoomId; b: RoomId | 'outside'; axis: 'x' | 'z'; at: number; c: number; w: number }

export const DOORS: DoorDef[] = [
  { id: 'gaming-hall', a: 'gaming', b: 'hall', axis: 'x', at: -1.25, c: -7, w: DOOR_W },
  { id: 'study-hall', a: 'study', b: 'hall', axis: 'x', at: -1.25, c: 0, w: DOOR_W },
  { id: 'lab-hall', a: 'lab', b: 'hall', axis: 'x', at: -1.25, c: 7, w: DOOR_W },
  { id: 'living-hall', a: 'living', b: 'hall', axis: 'x', at: 1.25, c: -7, w: DOOR_W },
  { id: 'server-hall', a: 'server', b: 'hall', axis: 'x', at: 1.25, c: 0, w: DOOR_W },
  { id: 'trophy-hall', a: 'trophy', b: 'hall', axis: 'x', at: 1.25, c: 7, w: DOOR_W },
  { id: 'gaming-study', a: 'gaming', b: 'study', axis: 'z', at: -3.5, c: -2.35, w: DOOR_W },
  { id: 'study-lab', a: 'study', b: 'lab', axis: 'z', at: 3.5, c: -2.35, w: DOOR_W },
  { id: 'front', a: 'hall', b: 'outside', axis: 'z', at: -10.5, c: 0, w: 1.1 },
];

/** Window openings (same axis convention as doors), with sill and head heights. */
export interface WindowDef { room: RoomId; axis: 'x' | 'z'; at: number; from: number; to: number; y0: number; y1: number }
export const WINDOWS: WindowDef[] = [
  { room: 'living', axis: 'z', at: -10.5, from: 2.3, to: 6.3, y0: 0.35, y1: 2.85 },
  { room: 'gaming', axis: 'z', at: -10.5, from: -6.62, to: -2.78, y0: 0.1, y1: 2.92 },
  { room: 'study', axis: 'x', at: -7.25, from: -0.55, to: 1.35, y0: 0.95, y1: 2.55 },
  { room: 'trophy', axis: 'z', at: 10.5, from: 2.6, to: 5.0, y0: 1.0, y1: 2.6 },
];

export function roomAt(x: number, z: number): RoomId | null {
  for (const r of ROOMS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.id;
  return null;
}

/** Centre of a door, plus points 0.7 m in front of it on each side (keeps walking paths straight through doorways). */
export function doorPoints(d: DoorDef): { mid: [number, number]; sideA: [number, number]; sideB: [number, number] } {
  const ra = room(d.a);
  if (d.axis === 'x') {
    const aSide = (ra.z0 + ra.z1) / 2 < d.at ? -1 : 1;
    return { mid: [d.c, d.at], sideA: [d.c, d.at + aSide * 0.7], sideB: [d.c, d.at - aSide * 0.7] };
  }
  const aSide = (ra.x0 + ra.x1) / 2 < d.at ? -1 : 1;
  return { mid: [d.at, d.c], sideA: [d.at + aSide * 0.7, d.c], sideB: [d.at - aSide * 0.7, d.c] };
}

/** Shortest door-to-door route between two points (breadth-first over rooms). Returns the 2D waypoints, ends included. */
export function route(from: [number, number], to: [number, number]): [number, number][] {
  const ra = roomAt(...from), rb = roomAt(...to);
  if (!ra || !rb || ra === rb) return [from, to];
  const prev = new Map<RoomId, { from: RoomId; door: DoorDef }>();
  const seen = new Set<RoomId>([ra]);
  const queue: RoomId[] = [ra];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === rb) break;
    for (const d of DOORS) {
      if (d.b === 'outside') continue;
      const next = d.a === cur ? d.b : d.b === cur ? d.a : null;
      if (!next || seen.has(next)) continue;
      seen.add(next); prev.set(next, { from: cur, door: d }); queue.push(next);
    }
  }
  const chain: { door: DoorDef; enter: RoomId }[] = [];
  for (let r: RoomId = rb; r !== ra;) { const p = prev.get(r); if (!p) return [from, to]; chain.unshift({ door: p.door, enter: r }); r = p.from; }
  const pts: [number, number][] = [from];
  for (const { door, enter } of chain) {
    const p = doorPoints(door);
    const [first, second] = enter === door.b ? [p.sideA, p.sideB] : [p.sideB, p.sideA];
    pts.push(first, p.mid, second);
  }
  pts.push(to);
  return pts;
}
