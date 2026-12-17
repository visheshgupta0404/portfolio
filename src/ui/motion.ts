import { h } from '../story/render';

/**
 * Custom cursor (desktop, fine pointer only): glowing dot + lagging ring + short particle trail.
 * Ring grows over links, shows "View" over project cards. Text fields keep the normal cursor.
 */
export function setupCursor() {
  const dot = h('div', { class: 'cur-dot', 'aria-hidden': 'true' });
  const ring = h('div', { class: 'cur-ring', 'aria-hidden': 'true' }, h('span', {}, 'View'));
  const TRAIL = 18;
  const trail = Array.from({ length: TRAIL }, () => h('div', { class: 'cur-trail', 'aria-hidden': 'true' }));
  document.body.append(...trail, ring, dot);
  document.documentElement.classList.add('has-cursor');

  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...pos };
  const pts = trail.map(() => ({ ...pos }));
  let visible = false;

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pos.x = e.clientX; pos.y = e.clientY;
    if (!visible) { visible = true; document.documentElement.classList.add('cur-on'); }
    const t = e.target as Element;
    ring.classList.toggle('big', !!t.closest('a,button,.chip,[role=option]'));
    ring.classList.toggle('view', !!t.closest('.card') && !t.closest('a,button'));
    document.documentElement.classList.toggle('cur-text', !!t.closest('input,textarea,[contenteditable]'));
  }, { passive: true });
  document.addEventListener('pointerleave', () => { visible = false; document.documentElement.classList.remove('cur-on'); });
  addEventListener('pointerdown', () => ring.classList.add('press'));
  addEventListener('pointerup', () => ring.classList.remove('press'));

  const loop = () => {
    ringPos.x += (pos.x - ringPos.x) * 0.18;
    ringPos.y += (pos.y - ringPos.y) * 0.18;
    dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
    let prev = pos;
    pts.forEach((p, i) => {
      p.x += (prev.x - p.x) * 0.42;
      p.y += (prev.y - p.y) * 0.42;
      trail[i].style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${1 - i / TRAIL})`;
      prev = p;
    });
    requestAnimationFrame(loop);
  };
  loop();
}

/** Buttons lean a few pixels toward the cursor. */
export function setupMagnetic(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('.btn, .rail-dot, .nav-icon').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * 0.22}px, ${dy * 0.3}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/** Titles decode from random characters into words, once, when they scroll into view. */
export function setupScramble(reduced: boolean) {
  if (reduced) return;
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ<>/{}[]=+*#01';
  const run = (el: HTMLElement) => {
    const final = el.textContent ?? '';
    el.setAttribute('aria-label', final);
    const start = performance.now(), DUR = 650;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DUR);
      const reveal = Math.floor(final.length * t);
      let out = '';
      for (let i = 0; i < final.length; i++) {
        const c = final[i];
        out += i < reveal || c === ' ' ? c : CHARS[Math.floor(Math.random() * CHARS.length)];
      }
      el.textContent = out;
      if (t < 1) requestAnimationFrame(step);
      else { el.textContent = final; el.removeAttribute('aria-label'); }
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    run(e.target as HTMLElement);
  }), { threshold: 0.6 });
  document.querySelectorAll<HTMLElement>('main h2').forEach((el) => io.observe(el));
}
