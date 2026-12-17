import type { Director } from '../director';
import { toast } from './chrome';

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Easter eggs:
 *  - type "hire me" (or the Konami code): fireworks → "LET'S TALK" → scroll to contact
 *  - triple-click / triple-tap the portrait: glitch
 *  - a message in the DevTools console
 */
export function setupEggs(director: Director, glitch: () => void, githubUrl: string) {
  let buf = '';
  let keys: string[] = [];
  let running = false;

  const celebrate = async () => {
    if (running) return;
    running = true;
    toast('🎉 You found an easter egg');
    await director.morphTo('fireworks', '#ffffff');
    await sleep(1700);
    await director.morphTo("text:LET'S TALK", '#7cc4ff');
    await sleep(2300);
    director.release();
    await sleep(500);
    const contact = document.getElementById('contact');
    if (contact) director.scrollTo(contact);
    running = false;
  };

  addEventListener('keydown', (e) => {
    const t = e.target as Element;
    if (t.closest('input,textarea,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    keys = [...keys, k].slice(-KONAMI.length);
    if (keys.join() === KONAMI.join()) { keys = []; celebrate(); return; }
    if (k.length === 1) {
      buf = (buf + k).replace(/[^a-z]/g, '').slice(-6);
      if (buf === 'hireme') { buf = ''; celebrate(); }
    }
  });

  // Triple click/tap on the portrait area of the intro (outside links and text).
  const intro = document.getElementById('top');
  let taps: number[] = [];
  intro?.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('a,button,.copy')) return;
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 700), now];
    if (taps.length >= 3) { taps = []; glitch(); }
  });

  console.log(
    '%c👋 Hey, fellow developer!%c\nThe particles are ~30k points morphed by a custom GLSL shader.\nSource: %s\nTip: try typing "hire me" on the page.',
    'font: 700 16px system-ui; color: #7cc4ff', 'font: 13px system-ui; color: inherit', githubUrl,
  );
  return { celebrate };
}
