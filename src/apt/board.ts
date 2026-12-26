import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import type { GithubStats } from '../data/types';
import { calendarStats, monthLabels } from '../data/calendar';
import { SIGN, TEXT } from '../data/font';
import { thousands } from '../data/words';
import { CPU, paint } from '../game/paint';

export const SHADES = ['#1b2430', '#0e5a31', '#148a45', '#2fbf5f', '#5cf08a'];

/** The GitHub room's wall: the real contribution graph. Painted when its room is prepared, and again only if the data comes later than that. */
export function createGithubBoard() {
  const W = 2048, H = 1152, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', CPU)!;
  const texture = new CanvasTexture(c); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 16;
  texture.minFilter = LinearMipmapLinearFilter; texture.magFilter = LinearFilter;
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', family = TEXT) => { g.font = `${font} ${family}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
  let d: GithubStats | null = null, failed = false, shown = false;
  const paintAll = () => {
    shown = true;
    g.fillStyle = '#0a1017'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#34d36a'; g.beginPath(); g.arc(96, 104, 16, 0, 7); g.fill();
    text(`GitHub${d ? ` · ${d.user}` : ''}`, 132, 122, '700 54px', '#c9d6e6');
    const cal = d?.calendar;
    if (!cal) {
      text(failed || d ? 'The live graph is unavailable right now.' : 'Loading the live graph…', 80, 560, '600 70px', '#8fa0b5');
      texture.needsUpdate = true; return;
    }
    const s = calendarStats(cal);
    text(thousands(s.total), 78, 330, '800 170px', '#ffffff', 'left', SIGN);
    const w0 = g.measureText(thousands(s.total)).width;
    text('contributions', 110 + w0, 262, '700 58px', '#ffffff'); text('in the last year', 110 + w0, 330, '500 58px', '#a9b8ca');
    const cols = Math.ceil(cal.counts.length / 7), P = (W - 160) / cols, S = P * 0.84, X = 80, Y = 500;
    for (const m of monthLabels(cal)) text(m.name, X + m.week * P, Y - 26, '600 40px', '#a9b8ca');
    cal.counts.forEach((_, i) => {
      g.fillStyle = SHADES[Number(cal.levels[i])]; g.beginPath(); g.roundRect(X + Math.floor(i / 7) * P, Y + (i % 7) * P, S, S, 6); g.fill();
    });
    const k = cal.counts.length - 1;   // today
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.roundRect(X + Math.floor(k / 7) * P - 1, Y + (k % 7) * P - 1, S + 2, S + 2, 7); g.stroke();
    const y = Y + 7 * P + 60;
    text('Less', W - 560, y, '500 38px', '#a9b8ca'); SHADES.forEach((q, i) => { g.fillStyle = q; g.beginPath(); g.roundRect(W - 465 + i * 60, y - 34, 44, 44, 8); g.fill(); }); text('More', W - 150, y, '500 38px', '#a9b8ca');
    [[String(s.active), 'active days'], [`${s.longest} days`, 'longest streak'], [String(d!.repos), 'public repositories']].forEach(([a, b], i) => {
      text(a, 80 + i * 500, H - 150, '800 88px', '#ffffff', 'left', SIGN); text(b, 80 + i * 500, H - 86, '500 44px', '#a9b8ca');
    });
    texture.needsUpdate = true;
  };
  paint(c, paintAll);
  return { texture, draw(now: GithubStats | null, off = false) { d = now; failed = off; if (shown) paintAll(); } };
}
