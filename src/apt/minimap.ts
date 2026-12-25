import { DOORS, ROOMS, type RoomId } from './layout';
import type { Vector3 } from 'three';

const NS = 'http://www.w3.org/2000/svg';
const S = 9;   // pixels per metre
const X0 = -10.5, Z0 = -7.25;
const px = (x: number) => (x - X0) * S, pz = (z: number) => (z - Z0) * S;

/** Top-view map of the apartment: you-are-here dot, visited ticks, click a room to go there. */
export function createMinimap(host: HTMLElement, go: (r: RoomId) => void) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `-4 -4 ${21 * S + 8} ${14.5 * S + 8}`);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Apartment map');
  const cells = new Map<RoomId, SVGGElement>();
  const SHORT: Record<RoomId, string> = { gaming: 'About me', study: 'Study', lab: 'Projects', hall: 'Hallway', living: 'Contact', server: 'GitHub', trophy: 'Leadership' };
  for (const r of ROOMS) {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'a-room'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
    g.setAttribute('aria-label', `Go to ${r.name.toLowerCase()}`);
    const rect = document.createElementNS(NS, 'rect');
    rect.setAttribute('x', String(px(r.x0))); rect.setAttribute('y', String(pz(r.z0)));
    rect.setAttribute('width', String((r.x1 - r.x0) * S)); rect.setAttribute('height', String((r.z1 - r.z0) * S)); rect.setAttribute('rx', '3');
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('x', String(px((r.x0 + r.x1) / 2))); label.setAttribute('y', String(pz((r.z0 + r.z1) / 2) + 4));
    label.setAttribute('text-anchor', 'middle'); label.textContent = SHORT[r.id];
    const tick = document.createElementNS(NS, 'text');
    tick.setAttribute('x', String(px(r.x1) - 7)); tick.setAttribute('y', String(pz(r.z0) + 11)); tick.setAttribute('class', 'a-tick'); tick.textContent = '✓';
    g.append(rect, label, tick);
    const fire = () => go(r.id);
    g.addEventListener('click', fire);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
    svg.append(g); cells.set(r.id, g);
  }
  for (const d of DOORS) {
    const l = document.createElementNS(NS, 'rect'); l.setAttribute('class', 'a-door');
    const w = d.w * S;
    if (d.axis === 'x') { l.setAttribute('x', String(px(d.c) - w / 2)); l.setAttribute('y', String(pz(d.at) - 1.5)); l.setAttribute('width', String(w)); l.setAttribute('height', '3'); }
    else { l.setAttribute('x', String(px(d.at) - 1.5)); l.setAttribute('y', String(pz(d.c) - w / 2)); l.setAttribute('width', '3'); l.setAttribute('height', String(w)); }
    svg.append(l);
  }
  const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', '4.5'); dot.setAttribute('class', 'a-dot');
  svg.append(dot);
  host.append(svg);
  let lastKey = '';
  return {
    update(p: Vector3, here: RoomId | null, visited: Set<RoomId>) {
      const cx = Math.round(px(Math.max(p.x, -11))), cy = Math.round(pz(p.z));
      const k = `${cx},${cy},${here},${visited.size}`;
      if (k === lastKey) return;
      lastKey = k;
      dot.setAttribute('cx', String(cx)); dot.setAttribute('cy', String(cy));
      for (const [id, g] of cells) { g.classList.toggle('here', id === here); g.classList.toggle('seen', visited.has(id)); }
    },
  };
}
