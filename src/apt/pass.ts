import { GOLD } from '../data/gold';
import { signFont, TEXT as FONT } from '../data/font';
import { h } from './card';
import { SECRETS } from './secrets';

/** What is written on a pass. Nothing about the visitor. */
export interface PassText { home: string; site: string; day: string }
const W = 1080, H = 1350;

/** The visitor pass as a picture: the room you are standing in, the three secrets, the day. Drawn in the browser and sent nowhere. */
export function drawPass(photo: CanvasImageSource & { width: number; height: number }, text: PassText): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const box = (x: number, y: number, w: number, hgt: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, hgt, r); };
  const back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#2a1a12'); back.addColorStop(1, '#120a07'); g.fillStyle = back; g.fillRect(0, 0, W, H);
  // the card, with a slot for the ribbon
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 60; g.shadowOffsetY = 24; box(70, 70, W - 140, H - 140, 44); g.fillStyle = '#17121b'; g.fill(); g.restore();
  box(W / 2 - 80, 104, 160, 26, 13); g.fillStyle = '#0b0709'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d4a531'; g.stroke();
  // the picture of the room, cut to fit
  const px = 110, py = 166, pw = W - 220, ph = 560, k = Math.max(pw / photo.width, ph / photo.height), sw = pw / k, sh = ph / k;
  g.save(); box(px, py, pw, ph, 26); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, px, py, pw, ph);
  const shade = g.createLinearGradient(0, py + ph - 190, 0, py + ph); shade.addColorStop(0, 'rgba(10,7,12,0)'); shade.addColorStop(1, 'rgba(10,7,12,.82)'); g.fillStyle = shade; g.fillRect(px, py + ph - 190, pw, 190); g.restore();
  g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = `700 34px ${FONT}`; g.fillText(text.home, px + 30, py + ph - 32, pw - 60);
  // the title, in the page's own colours
  signFont(g, 'VISITOR PASS', 104, pw, 'italic '); g.fillStyle = GOLD; g.shadowColor = GOLD; g.shadowBlur = 34; g.fillText('VISITOR PASS', px - 4, 868, pw); g.shadowBlur = 0;
  g.font = `600 32px ${FONT}`; g.fillStyle = '#cfc6d8'; g.fillText('Found every secret in the apartment', px, 922, pw);
  SECRETS.forEach((s, i) => {
    const w = (pw - 40) / 3, x = px + i * (w + 20), y = 960; box(x, y, w, 158, 22); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(212,165,49,.55)'; g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `60px ${FONT}`; g.fillText(s.icon, x + w / 2, y + 80); g.font = `700 27px ${FONT}`; g.fillText(s.name, x + w / 2, y + 128, w - 20); g.textAlign = 'left';
  });
  g.fillStyle = '#d4a531'; g.fillRect(px, 1152, pw, 3);
  g.font = `700 30px ${FONT}`; g.fillStyle = '#f0f3f9'; g.fillText(text.site, px, 1208, pw * 0.68); g.textAlign = 'right'; g.fillStyle = '#b7aec0'; g.font = `600 30px ${FONT}`; g.fillText(text.day, px + pw, 1208, pw * 0.3); g.textAlign = 'left';
  return c;
}

/** Shows the pass, with ways to keep it. Sharing uses the phone's own menu, where there is one. */
export function openPass(pass: HTMLCanvasElement, site: string) {
  document.querySelector('dialog.a-pass')?.remove();
  const d = document.createElement('dialog'); d.className = 'a-panel a-pass'; d.setAttribute('aria-label', 'Visitor pass');
  pass.setAttribute('role', 'img'); pass.setAttribute('aria-label', 'Your visitor pass: a picture of this room and the three secrets you found');
  const button = (label: string, cls: string, run: () => void) => { const b = h('button', cls, label) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b; };
  const file = () => new Promise<File | null>((done) => pass.toBlob((b) => done(b && new File([b], 'visitor-pass.png', { type: 'image/png' })), 'image/png'));
  const save = button('Save the picture', 'c-btn primary', () => void file().then((f) => { if (!f) return; const a = document.createElement('a'), url = URL.createObjectURL(f); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }));
  const row = h('div', 'c-links', save);
  void file().then((f) => { if (f && navigator.canShare?.({ files: [f] })) row.append(button('Share', 'c-btn', () => void navigator.share({ files: [f], title: 'Visitor pass', url: site }).catch(() => { /* they changed their mind */ }))); });
  d.append(button('×', 'a-panel-x', () => d.close()), h('h2', '', 'Your visitor pass'), h('p', '', 'You found all three. The picture was made on your device and shows the room you are in now.'), pass, row);
  d.querySelector('.a-panel-x')!.setAttribute('aria-label', 'Close');
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); save.focus();
}
