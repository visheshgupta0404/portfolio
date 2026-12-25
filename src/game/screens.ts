import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';
import { CPU, paint, paintNow } from './paint';
import { wrap } from './textures';
import type { Act } from './acts';

/**
 * The main monitor's screen, redrawn in each act's own style:
 * game menu, 8-bit flashback, RPG skill menu, boss battle, glitch, multiplayer lobby, live dashboard, Player 2.
 */
export type ScreenStyle = 'menu' | 'pixel' | 'rpg' | 'boss' | 'glitch' | 'lobby' | 'dashboard' | 'player2';

const W = 1024, H = 576;
const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const MONO = 'ui-monospace, "Cascadia Code", Consolas, monospace';
/** The choices on the start screen, and where they stand on it. */
const MENU = ['STORY MODE', 'SPEEDRUN', 'RECRUITER MODE'], MENU_Y = 395, MENU_STEP = 58;
/** The choice at this place of the picture (0 to 1 from the left and from the bottom); -1: none. */
export const menuRow = (u: number, v: number) => { const i = Math.floor(((1 - v) * H - (MENU_Y - 44)) / MENU_STEP); return i >= 0 && i < MENU.length && Math.abs(u - 0.5) < 0.27 ? i : -1; };

/** Both halves of the blink are painted once and then only swapped, so blinking costs nothing. `texture` is the one to show after `draw`. */
export function createBlinkingScreen() {
  const pair = [createScreen(true), createScreen(true)];
  return {
    texture: pair[0].texture,
    draw(a: Act, hp: number, blink: boolean, weeks: number[] | null, row = -1) { const s = pair[blink ? 0 : 1]; paintNow(s.texture); s.draw(a, hp, blink, weeks, row); return (this.texture = s.texture); },
    /** What it shows first, painted when its room is prepared. Returns the second half of the blink. */
    first(a: Act, hp: number) { pair.forEach((s, i) => paint(s.texture.image as HTMLCanvasElement, () => s.draw(a, hp, i === 0, null))); return pair[1].texture; },
  };
}

export function createScreen(steady = false) {
  const K = steady ? 1.5 : 1, c = document.createElement('canvas'); c.width = W * K; c.height = H * K;
  const g = c.getContext('2d', CPU)!; g.scale(K, K);
  const texture = new CanvasTexture(c); texture.colorSpace = SRGBColorSpace;
  // Redrawn live: skip mipmaps, rebuilding them on every upload is what made frames hitch.
  // Painted once and then left alone (steady), they are what keeps small letters clean.
  if (steady) texture.anisotropy = 16; else { texture.generateMipmaps = false; texture.minFilter = LinearFilter; }
  let key = '';

  const scan = () => { if (steady) return; for (let y = 0; y < H; y += 4) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, W, 2); } };

  /** Draw act `a` (hp = boss health 0..1, blink toggles every half second). Only redraws when something changed. */
  function draw(a: Act, hp: number, blink: boolean, weeks: number[] | null, row = -1) {
    const k = `${a.key}|${Math.round(hp * 20)}|${blink}|${weeks ? 1 : 0}|${row}`;
    if (k === key) return;
    key = k;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    switch (a.screen) {
      case 'menu': {
        const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#1b0f3a'); grd.addColorStop(1, '#05030c');
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
        g.fillStyle = '#fff'; g.font = `italic 900 112px ${FONT}`; g.textAlign = 'center'; g.fillText('VISHESH GUPTA', W / 2, 190, W - 80);
        g.font = `800 56px ${MONO}`; g.fillStyle = blink ? '#ffd34d' : 'rgba(255,211,77,.25)'; g.fillText('PRESS START', W / 2, 305);
        g.font = `700 44px ${MONO}`; g.fillStyle = '#c9bbff';
        MENU.forEach((t, i) => { g.fillStyle = i === row ? '#ffffff' : '#c9bbff'; g.fillText(i === Math.max(0, row) ? `▶ ${t}` : t, W / 2, MENU_Y + i * MENU_STEP); });
        break;
      }
      case 'pixel': {
        g.imageSmoothingEnabled = false;
        const px = 16;
        for (let y = 0; y < H; y += px) { const k2 = y / H; g.fillStyle = `rgb(${255 * (0.9 - k2 * 0.3) | 0},${150 * (1 - k2) + 60 | 0},${90 + k2 * 60 | 0})`; g.fillRect(0, y, W, px); }
        g.fillStyle = '#3a2a1a'; g.fillRect(0, H - 96, W, 96);
        g.fillStyle = '#5c4026'; for (let x = 0; x < W; x += px * 2) g.fillRect(x, H - 96, px, px);
        // kid at a desk with a calculator
        g.fillStyle = '#6b4a2e'; g.fillRect(560, H - 200, 260, 24); g.fillRect(580, H - 176, 16, 80); g.fillRect(784, H - 176, 16, 80);
        g.fillStyle = '#888'; g.fillRect(660, H - 240, 64, 40); g.fillStyle = '#9fe870'; g.fillRect(668, H - 234, 48, 14);
        g.fillStyle = '#f0c090'; g.fillRect(470, H - 290, 48, 48); g.fillStyle = '#2a2a2a'; g.fillRect(470, H - 300, 48, 16);
        g.fillStyle = '#3b6fd6'; g.fillRect(462, H - 242, 64, 80); g.fillStyle = '#333'; g.fillRect(470, H - 162, 20, 66); g.fillRect(498, H - 162, 20, 66);
        g.fillStyle = '#fff'; g.font = `900 52px ${MONO}`; g.fillText('LEVEL 1', 48, 90);
        g.font = `700 28px ${MONO}`; g.fillText('THE CURIOUS KID', 48, 134);
        if (blink) { g.fillStyle = '#ffd34d'; g.fillText('? ? ?', 690, H - 260); }
        g.imageSmoothingEnabled = true;
        break;
      }
      case 'rpg': {
        g.fillStyle = '#071a24'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#46e0ff'; g.lineWidth = 4; g.strokeRect(24, 24, W - 48, H - 48);
        g.fillStyle = '#46e0ff'; g.font = `900 40px ${MONO}`; g.fillText('SKILLS · UNLOCKED', 56, 86);
        g.font = `600 26px ${MONO}`;
        a.tags?.slice(0, 10).forEach((s, i) => {
          const x = 56 + (i % 2) * 470, y = 150 + Math.floor(i / 2) * 76;
          g.fillStyle = '#e6fbff'; g.fillText(`◆ ${s}`, x, y);
          g.fillStyle = 'rgba(70,224,255,.25)'; g.fillRect(x, y + 14, 400, 10);
          g.fillStyle = '#46e0ff'; g.fillRect(x, y + 14, 400, 10);
        });
        break;
      }
      case 'boss': {
        g.fillStyle = '#0d0f16'; g.fillRect(0, 0, W, H);
        // code on the left
        g.font = `500 18px ${MONO}`;
        const code = ['def solve(problem):', '    plan = think(problem)', '    for step in plan:', '        build(step)', '        test(step)', '    return ship()', '', '# boss: ' + a.title];
        code.forEach((l, i) => { g.fillStyle = i === 7 ? '#6a9955' : ['#c586c0', '#9cdcfe', '#c586c0', '#dcdcaa', '#dcdcaa', '#c586c0'][i] ?? '#d4d4d4'; g.fillText(l, 28, 60 + i * 30); });
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(400, 0, 2, H);
        // boss panel on the right
        g.fillStyle = a.color; g.font = `900 30px ${MONO}`; g.fillText('BOSS FIGHT', 430, 64);
        g.fillStyle = '#fff'; g.font = `900 46px ${FONT}`; g.fillText(a.title.toUpperCase().slice(0, 18), 430, 120);
        g.fillStyle = '#333'; g.fillRect(430, 146, 560, 26);
        g.fillStyle = hp > 0.35 ? '#ef4444' : '#f59e0b'; g.fillRect(430, 146, 560 * hp, 26);
        g.fillStyle = '#fff'; g.font = `700 18px ${MONO}`; g.fillText(`HP ${Math.round(hp * 100)}%`, 438, 166);
        g.fillStyle = '#c3cad8'; g.font = `500 24px ${FONT}`; wrap(g, a.body, 430, 220, 560, 32, 7);
        break;
      }
      case 'glitch': {
        g.fillStyle = '#120205'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${200 + Math.random() * 55 | 0},20,40,${Math.random() * 0.5})`; g.fillRect(0, Math.random() * H, W, 2 + Math.random() * 10); }
        g.fillStyle = '#ff2d55'; g.font = `900 100px ${MONO}`; g.textAlign = 'center'; g.fillText('GAME OVER', W / 2 + (blink ? 6 : -4), 260);
        g.fillStyle = '#fff'; g.font = `700 36px ${MONO}`; g.fillText(blink ? 'CONTINUE?  ▶ YES' : 'CONTINUE?    YES', W / 2, 360);
        break;
      }
      case 'lobby': {
        g.fillStyle = '#1a1406'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#facc15'; g.font = `900 40px ${MONO}`; g.fillText('CO-OP LOBBY', 48, 80);
        g.font = `600 26px ${MONO}`;
        (a.tags ?? []).slice(0, 5).forEach((t, i) => {
          g.fillStyle = 'rgba(250,204,21,.12)'; g.fillRect(48, 120 + i * 78, W - 96, 60);
          g.fillStyle = '#fff'; g.fillText(`P${i + 1}  ${t}`, 70, 160 + i * 78);
          g.fillStyle = '#4ade80'; g.textAlign = 'right'; g.fillText('READY', W - 70, 160 + i * 78); g.textAlign = 'left';
        });
        break;
      }
      case 'dashboard': {
        g.fillStyle = '#06130b'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#4ade80'; g.font = `900 40px ${MONO}`; g.fillText('● LIVE · GITHUB', 48, 80);
        const wk = weeks?.length ? weeks.slice(-26) : Array.from({ length: 26 }, (_, i) => (i * 7) % 11);
        const mx = Math.max(1, ...wk);
        wk.forEach((v, i) => {
          for (let d = 0; d < 7; d++) {
            const on = (v / mx) * 7 > d;
            g.fillStyle = on ? `rgba(74,222,128,${0.35 + (v / mx) * 0.65})` : 'rgba(255,255,255,.06)';
            g.fillRect(48 + i * 36, 130 + d * 36, 30, 30);
          }
        });
        g.fillStyle = '#c3f7d5'; g.font = `600 26px ${FONT}`; g.fillText(weeks ? 'Contributions · last 26 weeks' : 'Loading live data…', 48, 440);
        break;
      }
      case 'player2': {
        const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#ffcf7a'); grd.addColorStop(1, '#ff8a5b');
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
        g.fillStyle = '#1a1020'; g.font = `900 96px ${FONT}`; g.textAlign = 'center'; g.fillText('PLAYER 2', W / 2, 230);
        g.font = `800 40px ${MONO}`; g.fillStyle = blink ? '#1a1020' : 'rgba(26,16,32,.25)'; g.fillText('PRESS START TO JOIN', W / 2, 320);
        g.font = `600 26px ${FONT}`; g.fillStyle = '#3a2030'; g.fillText('Open to SDE roles', W / 2, 400);
        break;
      }
    }
    if (a.screen !== 'pixel') scan();
    texture.needsUpdate = true;
  }
  return { texture, draw };
}
