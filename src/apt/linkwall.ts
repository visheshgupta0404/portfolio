import type { Camera, Object3D } from 'three';
import { SIGN, TEXT as FONT } from '../data/font';
import { onWall, type Edges } from './sharp';

/** The contact wall's texts in wall units (1000 per metre): `mesh` is an invisible w × h plane they are laid on. */
export interface LinkWall { mesh: Object3D; w: number; h: number; heads: { text: string; x: number; y: number; size: number }[]; tiles: { x: number; y: number; w: number; label: string; detail: string; icon: string }[]; detailSize: number; hide: Object3D[] }
/** A plaque is painted 768 × 184. */
export const TILE = { w: 768, h: 184, text: 210, room: 534, label: 60, detail: 36 };

/** One text size at which every address fits its plaque without being squeezed. */
export function fitDetail(details: string[], width: (text: string, size: number) => number): number {
  return details.reduce((s, d) => Math.min(s, Math.floor((TILE.detail * TILE.room) / Math.max(TILE.room, width(d, TILE.detail)) * 10) / 10), TILE.detail);
}

/** A round piece of the host on the screen: his left outline there, its middle height and its radius. */
export interface Blob { left: number; y: number; r: number }
/** How much of each row (0 to 1 from the left) is free of the host, who stands in front of the wall. `rows`: top and bottom in wall units. */
export function freeRows(rows: [number, number][], H: number, e: Edges, body: Blob[]): number[] {
  const at = (y: number) => e.top + (y / H) * (e.bottom - e.top);
  return rows.map(([a, b]) => {
    let edge = e.right;
    for (const q of body) if (q.y + q.r > at(a) && q.y - q.r < at(b)) edge = Math.min(edge, q.left);
    return Math.max(0, Math.min(1, (edge - e.left) / (e.right - e.left)));
  });
}
/** The same as a CSS outline; empty when nothing is covered. */
export const rowsClip = (rows: [number, number][], H: number, free: number[]) => (free.every((f) => f >= 1) ? '' :
  `polygon(0% 0%, ${rows.map(([a, b], i) => { const x = `${(free[i] * 100).toFixed(2)}%`; return `${x} ${((a / H) * 100).toFixed(2)}%, ${x} ${((b / H) * 100).toFixed(2)}%`; }).join(', ')}, 0% 100%)`);

/**
 * While the camera rests at the contact wall, the browser itself writes the names and addresses over the 3D plaques: real text,
 * pure white, sharp at any size. The clicks still go to the plaques below.
 */
export function createLinkWall(after: HTMLElement, wall: LinkWall) {
  const NS = 'http://www.w3.org/2000/svg', W = wall.w * 1000, H = wall.h * 1000;
  const el = (tag: string, a: Record<string, string | number>, text = '') => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, String(a[k])); if (text) e.textContent = text; return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'a-links', 'aria-hidden': 'true' }) as SVGSVGElement;
  for (const q of wall.heads) svg.append(el('text', { x: q.x, y: q.y, 'font-size': q.size, 'font-weight': 800, 'font-family': SIGN, fill: '#fff' }, q.text));
  for (const t of wall.tiles) {
    const g = el('g', { transform: `translate(${t.x} ${t.y}) scale(${t.w / TILE.w})` });
    g.append(el('rect', { width: TILE.w, height: TILE.h, fill: '#030409' }), el('rect', { x: 14, y: 14, width: TILE.h - 28, height: TILE.h - 28, rx: 26, fill: '#fff' }), el('image', { href: t.icon, x: 38, y: 38, width: 108, height: 108 }),
      el('text', { x: TILE.text, y: 86, 'font-size': TILE.label, 'font-weight': 800, 'font-family': FONT, fill: '#fff' }, t.label), el('text', { x: TILE.text, y: 140, 'font-size': wall.detailSize, 'font-weight': 500, 'font-family': FONT, fill: '#dbe3f0' }, t.detail));
    svg.append(g);
  }
  after.after(svg);
  const rows: [number, number][] = [[0, wall.tiles[0]?.y ?? H], ...wall.tiles.map((t): [number, number] => [t.y, t.y + (t.w / TILE.w) * TILE.h])];
  let shown = false, cut = '', swap = 0;
  return {
    /** Call every frame after the camera has moved. `body`: the host as he stands on the screen now. */
    update(on: boolean, camera: Camera, body: () => Blob[]) {
      if (on || shown) {
        const e = onWall(svg.style, wall.mesh, wall.w, wall.h, W, H, camera);
        if (!e) on = false; else { const c = rowsClip(rows, H, freeRows(rows, H, e, body())); if (c !== cut) { cut = c; svg.style.clipPath = c; } }
      }
      if (on === shown) return;
      shown = on; svg.classList.toggle('on', on); clearTimeout(swap);
      if (on) swap = window.setTimeout(() => wall.hide.forEach((o) => { o.visible = false; }), 360); else wall.hide.forEach((o) => { o.visible = true; });
    },
  };
}
