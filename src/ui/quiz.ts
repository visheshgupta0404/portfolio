import type { Content, Project } from '../data/types';
import { everywhere, family, once, stackOf, usedBy } from '../data/tools';

/** The projects worth a round, and the wrong choices that are really wrong for each. */
export const quizPool = (c: Content) => c.projects.filter((p) => stackOf(p).length >= 2);
export function decoysFor(p: Project, c: Content): string[] {
  const used = usedBy(p), all = once([...c.projects.flatMap(stackOf), ...c.skills.filter((s) => !everywhere(s))]);
  return all.filter((t) => !used.has(family(t)));
}
