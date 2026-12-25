import type { Content } from '../data/types';
import type { AptAct } from './acts';
import { ROOMS, type RoomId } from './layout';

/** The order in which the rooms are built, on the page and by the painter alike: the hallway, the first room, then as you will visit them. */
export const buildOrder = (acts: Pick<AptAct, 'room'>[]): RoomId[] => [...new Set<RoomId>(['hall', 'gaming', ...acts.map((a) => a.room), ...ROOMS.map((r) => r.id)])];
/** What the plate on the front door says. */
export const nameAndLine = (p: Content['profile']) => ({ name: p.name, line: p.headline.split('·')[0].trim() || 'Portfolio' });
