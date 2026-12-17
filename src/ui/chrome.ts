import type { Director } from '../director';
import { h } from '../story/render';

/** Theme: dark by default, remembers the visitor's choice, follows the system setting otherwise. */
export function setupTheme(onChange: (light: boolean) => void): { toggle: () => void } {
  const saved = localStorage.getItem('theme');
  let light = saved ? saved === 'light' : matchMedia('(prefers-color-scheme: light)').matches;
  const apply = () => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#eef1f6' : '#05060a');
    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(light));
      b.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    });
    onChange(light);
  };
  apply();
  return {
    toggle: () => {
      light = !light;
      localStorage.setItem('theme', light ? 'light' : 'dark');
      apply();
    },
  };
}

/** Side rail of chapter dots that fills as you scroll; click a dot to jump. */
export function setupRail(director: Director) {
  const rail = h('nav', { class: 'rail', 'aria-label': 'Chapters' });
  const fill = h('div', { class: 'rail-fill' });
  rail.append(h('div', { class: 'rail-line' }, fill));
  const dots = director.scenes.map((s, i) => {
    const label = s.el.querySelector('h1,h2')?.textContent ?? `Section ${i + 1}`;
    const dot = h('button', { class: 'rail-dot', type: 'button', 'aria-label': label, 'data-label': label });
    dot.addEventListener('click', () => director.scrollTo(s.el));
    rail.append(dot);
    return dot;
  });
  document.body.append(rail);
  director.onSceneChange((k) => dots.forEach((d, i) => {
    d.classList.toggle('on', i === k);
    if (i === k) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
  }));
  const tick = () => {
    fill.style.transform = `scaleY(${director.scrollProgress.value})`;
    requestAnimationFrame(tick);
  };
  tick();
}

/** Makes in-page anchor links use smooth scroll. */
export function smoothAnchors(director: Director) {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href')!.slice(1);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    director.scrollTo(el);
    history.replaceState(null, '', `#${id}`);
    // Move keyboard focus with the scroll, so Tab continues from the new place.
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  });
}

/** Small toast message at the bottom of the screen. */
export function toast(text: string) {
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 500); }, 2600);
}
