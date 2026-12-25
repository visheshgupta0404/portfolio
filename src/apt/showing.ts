import { Box3, type Object3D, Vector3 } from 'three';
import type { AptAct } from './acts';
import type { Furniture } from './furnish';

/** How long he stays with each thing he shows. The tech wall changes its project at the same pace. */
export const SHOW_FOR = 2500;

/** The tools a text names, in the order they come up: their places in `names`. */
export function named(text: string, names: string[]): number[] {
  const at = (n: string) => text.search(new RegExp(`(?<![\\w.])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w+#]|\\.\\w)`));
  return names.map((n, i) => ({ i, at: at(n) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).map((x) => x.i);
}

export interface InRoom { /** The tiles of the tech wall and which projects use each. */ tiles: { name: string; used: number[] }[]; /** The plaques in the contact room. */ links: string[]; /** An upright screen sees another part of the first room. */ upright: boolean }

/** What he points at during a step, in the order he talks about it: things you can click, or places marked in furnish.ts. */
export function showing(acts: AptAct[], i: number, step: number, { tiles, links, upright }: InRoom): string[] {
  const a = acts[i], blocks = a.steps[step]?.blocks ?? [], rows = blocks.find((b) => b.t === 'pairs');
  if (a.key === 'prologue') {
    if (rows) return acts.flatMap((q, j) => (q.room !== a.room && acts.findIndex((x) => x.room === q.room) === j ? [`act:${j}`] : []));   // the cartridge of each room
    return [step === 0 ? 'name' : upright ? 'books' : 'pc'];
  }
  if (a.key === 'skills') {
    if (rows) {   // project by project, as the wall lights up what each one uses
      const seen = new Set<number>(), projects = [...new Set(tiles.flatMap((t) => t.used))].sort((p, q) => p - q);
      return projects.map((j) => { const of = tiles.flatMap((t, k) => (t.used.includes(j) ? [k] : [])), k = of.find((x) => !seen.has(x)) ?? of[0]; seen.add(k); return `skill:${k}`; });
    }
    const said = named(blocks.map((b) => (b.t === 'p' ? b.text : '')).join(' '), tiles.map((t) => t.name));
    return said.length ? said.slice(0, 5).map((k) => `skill:${k}`) : ['stack'];
  }
  if (a.key === 'coop') return rows ? rows.items.map((_, k) => `row:${k}`) : ['cups'];
  if (a.key === 'live') return [step === 0 ? 'heat' : 'repos'];
  if (a.key === 'player2') return ['resume', ...links];
  return [a.key === 'gameover' ? 'labscreen' : a.key];
}

const box = new Box3();
/** The middle of a thing in the room. */
export const middleOf = (o: Object3D) => box.setFromObject(o).getCenter(new Vector3());

/** Finds the things themselves, once their room is built. */
export function createShows(F: Furniture, acts: AptAct[]) {
  const known = new Map<string, Vector3>(), none: { key: string; at: Vector3 }[] = [];
  const find = (key: string) => {
    const mark = F.marks[key] ?? known.get(key); if (mark) return mark;
    const obj = F.clickables.find((c) => c.key === key)?.obj; if (!obj) return null;
    const m = middleOf(obj); known.set(key, m); return m;
  };
  return (i: number, step: number, upright: boolean) => {
    if (i < 0) return none;
    const links = F.clickables.flatMap((c) => (c.key.startsWith('link:') ? [c.key] : []));
    return showing(acts, i, step, { tiles: F.stack.keys, links, upright }).flatMap((key) => { const at = find(key); return at ? [{ key, at }] : []; });
  };
}
