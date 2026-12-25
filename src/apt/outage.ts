/**
 * "Break the server": a short simulated outage that goes through the same steps as the real FixOnce.
 * Triage names the problem, memory is asked first, one fix is suggested, a person approves it, and the lesson is saved.
 * Only the story lives here (no page, no 3D), so tests can play it with any visitor. The fixes, their order and what they
 * do are those of FixOnce's own demo outage, "DB connections". The error rates between the tries are made up for the graph.
 */
export type Phase = 'triage' | 'recall' | 'approve' | 'apply' | 'senior' | 'saved' | 'done';
export interface Fix { name: string; why: string; worse?: string; errors: number }
/** What is remembered after the first time. */
export interface Lesson { wrong: string[]; senior: boolean; s: number }

/** What the runbook says when the database runs out of connections. Every one of them makes it worse here. */
export const RUNBOOK: readonly Fix[] = [
  { name: 'Raise the DB connection pool size', why: 'Requests are waiting for a free database connection.', worse: 'The database hit its own connection limit.', errors: 31 },
  { name: 'Restart the service', why: 'A fresh start could free stuck connections.', worse: 'Every copy reconnected at the same moment.', errors: 42 },
  { name: 'Add more service replicas', why: 'More copies could share the load.', worse: 'Each new copy opened even more connections.', errors: 55 },
];
export const CURE: Fix = { name: 'Pause the running export job', why: 'The nightly orders export holds most of the database connections.', errors: 0.3 };
export const NORMAL = 0.3, BROKEN = 22;

/** Seconds. The second time is shorter: there is less to say. */
const T = { triage: 3.0, recall: 2.2, apply: 1.6, senior: 3.0, saved: 2.2 } as const;
const AGAIN = 0.75;
/** The whole story stays below this, whatever the visitor does. */
export const LIMIT = 40;
/** How long a decision may take, and the shortest time that is still fair to offer. */
const DECIDE = 8, FAIR = 2.5, DECIDE_LAST = 5;

export class Outage {
  phase: Phase = 'triage';
  /** Seconds since it broke. Stops when it is fixed. */
  t = 0;
  /** The fixes that were tried and made it worse. */
  readonly tried: Fix[] = [];
  /** The fix that waits for a yes, or is being applied. */
  fix: Fix | null = null;
  /** A person who knows the system had to look at it. */
  senior = false;
  /** Nobody answered in time. FixOnce does nothing on its own, so somebody else was asked. */
  waited = false;
  private left: number = T.triage;
  constructor(readonly lesson: Lesson | null) { this.left *= this.pace; }

  private get pace() { return this.lesson ? AGAIN : 1; }
  /** What must still follow once the wrong tries are over: the senior, their fix, the lesson. */
  private get rest() { return T.senior + DECIDE_LAST + T.apply + T.saved; }
  private go(p: Phase, s: number) { this.phase = p; this.left = s; }
  private suggest(fix: Fix) {
    this.fix = fix;
    const last = fix === CURE, time = last ? (this.lesson && !this.senior ? DECIDE : DECIDE_LAST) : Math.min(DECIDE, LIMIT - 1 - this.rest - T.apply - this.t);
    if (time < FAIR) this.askSenior(); else this.go('approve', time);
  }
  private askSenior() { this.senior = true; this.fix = null; this.go('senior', T.senior); }

  get ended() { return this.phase === 'done'; }
  get fixed() { return this.phase === 'saved' || this.phase === 'done'; }
  /** Share of requests that fail, in percent. */
  get errors() { return this.fixed ? NORMAL : this.tried.at(-1)?.errors ?? BROKEN; }
  /** How much of the room's light is left: one step down when it breaks, a little less with every wrong try. */
  get power() { return this.fixed ? 1 : 0.24 - this.tried.length * 0.03; }
  /** Seconds left to decide. */
  get answerIn() { return this.phase === 'approve' ? this.left : 0; }

  /** "Apply fix". Nothing is ever applied without it. */
  approve(): boolean { if (this.phase !== 'approve') return false; this.go('apply', T.apply); return true; }
  /** "Hand to a senior": possible as long as nobody senior is on it yet. */
  hand(): boolean { if (this.phase !== 'approve' || this.senior) return false; this.askSenior(); return true; }

  tick(dt: number) {
    for (let d = Math.max(0, dt); d > 0 && !this.ended;) {
      const s = Math.min(d, this.left); d -= s; this.left -= s; if (!this.fixed) this.t += s;
      if (this.left > 1e-9) return;
      switch (this.phase) {
        case 'triage': this.go('recall', T.recall * this.pace); break;
        case 'recall': this.suggest(this.lesson ? CURE : RUNBOOK[0]); break;
        case 'approve': this.waited = true; if (this.senior) this.go('apply', T.apply); else this.askSenior(); break;   // the senior says yes themself
        case 'senior': this.suggest(CURE); break;
        case 'apply':
          if (this.fix === CURE) { this.go('saved', T.saved * this.pace); break; }
          this.tried.push(this.fix!);
          if (this.tried.length < RUNBOOK.length) this.suggest(RUNBOOK[this.tried.length]); else this.askSenior();
          break;
        case 'saved': this.go('done', Infinity); break;
      }
    }
  }

  /** What is saved at the end. A lesson from before is kept: it is what this time is compared with. */
  learned(): Lesson { return this.lesson ?? { wrong: this.tried.map((f) => f.name), senior: this.senior, s: Math.round(this.t) }; }
}

/** The five steps as the panel shows them, and which one it is now (5: all done). */
export const STEPS = ['Triage', 'Recall', 'Suggest', 'Approve', 'Lesson'] as const;
export const stepNow = (o: Outage) => ({ triage: 0, recall: 1, senior: 2, approve: 3, apply: 3, saved: 4, done: 5 })[o.phase];
const tries = (n: number) => (n === 1 ? '1 wrong try' : `${n} wrong tries`);
/** "3 wrong tries, then a senior" */
export const told = (wrong: number, senior: boolean) => [...(wrong ? [tries(wrong)] : []), senior ? (wrong ? 'then a senior' : 'A senior had to help') : 'Right on the first try'].join(', ');

/** What is going on, in one or two short sentences. */
export function words(o: Outage): string {
  switch (o.phase) {
    case 'triage': return `Checkout fails for about ${BROKEN}% of requests. The database has no connections left.`;
    case 'recall': return o.lesson ? `Memory: seen before. “${CURE.name}” worked${o.lesson.wrong.length ? `, and ${tries(o.lesson.wrong.length)} made it worse` : ''}.` : 'Memory: nothing like this yet. FixOnce has to take the slow way.';
    case 'approve': return o.senior ? 'The senior found the cause. Apply their fix?' : o.lesson ? 'Team memory says this fixed it before.' : o.tried.length ? `That made it worse. ${o.tried.at(-1)!.worse}` : 'FixOnce suggests one fix. It never applies anything without your OK.';
    case 'apply': return 'Applying the fix, then checking the error rate…';
    case 'senior': return `${o.waited ? 'No answer, so FixOnce did nothing on its own. ' : ''}Handed to a senior, who is looking for the cause…`;
    case 'saved': return `Checkout works again. ${o.lesson ? 'The lesson was right, and it stays in memory.' : 'Saving what worked and what did not…'}`;
    case 'done': return o.lesson ? 'Same outage, but this time FixOnce already knew the answer.' : 'The lesson is saved. Break it again and see what changes.';
  }
}

const KEY = 'fixonce-lesson';
/** Remembers the lesson for this visit, also when the browser keeps nothing. */
export function lessonBook(store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null) {
  let now: Lesson | null = null;
  try {
    const q = JSON.parse(store?.getItem(KEY) ?? 'null') as Lesson | null;
    if (q && Array.isArray(q.wrong) && Number.isFinite(q.s)) now = { wrong: q.wrong.filter((n) => RUNBOOK.some((f) => f.name === n)), senior: !!q.senior, s: q.s };
  } catch { /* nothing remembered */ }
  return {
    get now() { return now; },
    keep(l: Lesson) { now = l; try { store?.setItem(KEY, JSON.stringify(l)); } catch { /* only until the page closes */ } },
    forget() { now = null; try { store?.removeItem(KEY); } catch { /* nothing was kept */ } },
  };
}
