import type { Content, Project } from '../data/types';
import { h } from '../story/render';
import { track } from './track';
import { decoysFor, quizPool } from './quiz';
import { stackOf } from '../data/tools';

const BEST_KEY = 'pf-gts-best';
const ROUND_SECONDS = 20;
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const best = () => { try { return Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0); } catch { return 0; } };   // storage may be blocked

/**
 * "Guess the Stack": each round shows one of my projects; pick the technologies it really uses.
 * +10 per right pick, -5 per wrong pick, + up to 5 for speed. Best score stays in this browser only.
 */
export function openGame(c: Content, onScore: (spec: string | null) => void) {
  if (document.querySelector('dialog.game')) return;
  const pool = quizPool(c);
  if (!pool.length) return;

  const dlg = h('dialog', { class: 'game', 'aria-labelledby': 'game-title' }) as HTMLDialogElement;
  const close = () => { clearInterval(timer); dlg.close(); dlg.remove(); onScore(null); };
  dlg.addEventListener('close', () => { clearInterval(timer); dlg.remove(); onScore(null); });
  document.body.append(dlg);

  let rounds: Project[] = [], r = 0, score = 0, timer = 0;

  const frame = (...kids: (HTMLElement | null)[]) => {
    const x = h('button', { class: 'deep-close', type: 'button', 'aria-label': 'Close game' }, '×');
    x.addEventListener('click', close);
    dlg.replaceChildren(h('div', { class: 'deep-inner game-inner' }, x, ...kids));
  };

  const intro = () => {
    frame(
      h('p', { class: 'eyebrow' }, 'Mini game'),
      h('h2', { id: 'game-title' }, 'Guess the Stack'),
      h('p', { class: 'lead' }, `I show you one of my projects. Pick the tools it was built with. ${ROUND_SECONDS} seconds a round.`),
      h('p', { class: 'meta' }, `Right pick +10 · wrong pick −5 · speed bonus up to +5. Your best: ${best()}`),
      startBtn('Start'));
  };
  const startBtn = (label: string) => {
    const b = h('button', { class: 'btn primary', type: 'button' }, label);
    b.addEventListener('click', () => { rounds = shuffle(pool).slice(0, 5); r = 0; score = 0; round(); track('game', 'start'); });
    queueMicrotask(() => b.focus());
    return b;
  };

  const round = () => {
    const p = rounds[r];
    const truth = new Set(shuffle(stackOf(p)).slice(0, 3));
    const decoys = shuffle(decoysFor(p, c)).slice(0, 8 - truth.size);
    const picks = new Set<string>();
    let left = ROUND_SECONDS;
    const clock = h('span', { class: 'game-clock', 'aria-live': 'off' }, `${left}s`);
    const chips = shuffle([...truth, ...decoys]).map((t) => {
      const b = h('button', { class: 'chip game-chip', type: 'button', 'aria-pressed': 'false' }, t);
      b.addEventListener('click', () => {
        if (picks.has(t)) picks.delete(t); else picks.add(t);
        b.setAttribute('aria-pressed', String(picks.has(t)));
      });
      return b;
    });
    const check = h('button', { class: 'btn primary', type: 'button' }, 'Check');
    const finish = () => {
      clearInterval(timer);
      let gained = 0;
      for (const b of chips) {
        const t = b.textContent!;
        const real = truth.has(t), picked = picks.has(t);
        if (picked && real) gained += 10; else if (picked) gained -= 5;
        b.classList.add(real ? 'right' : picked ? 'wrong' : 'off');
        (b as HTMLButtonElement).disabled = true;
      }
      if (gained > 0) gained += Math.round((left / ROUND_SECONDS) * 5);
      score = Math.max(0, score + gained);
      check.remove();
      const next = h('button', { class: 'btn primary', type: 'button' }, r + 1 < rounds.length ? 'Next project' : 'See score');
      next.addEventListener('click', () => { r++; if (r < rounds.length) round(); else end(); });
      result.replaceChildren(h('span', {}, `${gained >= 0 ? '+' : ''}${gained} · it uses ${[...truth].join(', ')}`), next);
      next.focus();
    };
    const result = h('div', { class: 'game-result', role: 'status' });
    check.addEventListener('click', finish);
    frame(
      h('p', { class: 'eyebrow' }, `Round ${r + 1} / ${rounds.length} · score ${score}`, ' ', clock),
      h('h2', { id: 'game-title' }, p.title),
      h('p', { class: 'hook' }, p.hook || p.subtitle),
      h('p', { class: 'meta' }, `Pick the ${truth.size} it uses:`),
      h('div', { class: 'chips game-chips' }, chips),
      h('div', { class: 'actions' }, check), result);
    chips[0]?.focus();
    timer = window.setInterval(() => { left--; clock.textContent = `${left}s`; if (left <= 0) finish(); }, 1000);
  };

  const end = () => {
    const was = best();
    if (score > was) try { localStorage.setItem(BEST_KEY, String(score)); } catch { /* storage is blocked */ }
    onScore(`text:${score}`);
    track('game', 'end');
    frame(
      h('p', { class: 'eyebrow' }, 'Game over'),
      h('h2', { id: 'game-title' }, `${score} points`),
      h('p', { class: 'lead' }, score > was ? 'New personal best!' : `Your best is ${was}.`),
      h('p', { class: 'meta' }, 'Want the real story behind these projects? Close this and scroll.'),
      startBtn('Play again'));
  };

  intro();
  dlg.showModal();
}
