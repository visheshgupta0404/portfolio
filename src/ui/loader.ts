/** Preloader: your initials form from particles while a counter runs 0 → 100%. */
export class Loader {
  private progress = 0;
  private shown = 0;
  private raf = 0;
  private born = performance.now();
  private pts: { x: number; y: number; sx: number; sy: number; d: number }[] = [];
  private canvas = document.createElement('canvas');
  private count = document.createElement('div');

  constructor(private root: HTMLElement, initials: string, private reduced: boolean) {
    root.textContent = '';
    root.append(this.canvas, this.count);
    this.count.className = 'loader-count';
    this.count.setAttribute('aria-live', 'polite');
    const w = 320, h = 160, dpr = Math.min(2, devicePixelRatio);
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.className = 'loader-canvas';
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const g = off.getContext('2d', { willReadFrequently: true })!;
    g.fillStyle = '#fff';
    g.font = '800 120px "Inter", "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(initials, w / 2, h / 2 + 6);
    const d = g.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
      if (d[(y * w + x) * 4 + 3] > 128) {
        const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 160;
        this.pts.push({ x, y, sx: w / 2 + Math.cos(a) * r, sy: h / 2 + Math.sin(a) * r, d: Math.random() * 0.5 });
      }
    }
    this.loop();
  }

  set(p: number) { this.progress = Math.max(this.progress, Math.min(1, p)); }

  private loop = () => {
    this.shown += (this.progress - this.shown) * (this.reduced ? 1 : 0.08);
    this.count.textContent = `${Math.round(this.shown * 100)}%`;
    const c = this.canvas, g = c.getContext('2d')!, dpr = c.width / 320;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, 320, 160);
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#7cc4ff';
    for (const p of this.pts) {
      let t = Math.min(1, Math.max(0, (this.shown - p.d) / 0.5));
      t = 1 - Math.pow(1 - t, 3);
      g.globalAlpha = 0.25 + 0.75 * t;
      g.fillRect(p.sx + (p.x - p.sx) * t, p.sy + (p.y - p.sy) * t, 1.6, 1.6);
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  /** Finish at 100% (min ~1.2 s on screen so it never just flashes), then fade out. */
  async done() {
    this.set(1);
    const wait = Math.max(0, (this.reduced ? 0 : 1200) - (performance.now() - this.born));
    await new Promise((r) => setTimeout(r, wait + (this.reduced ? 0 : 450)));
    this.root.classList.add('done');
    this.root.setAttribute('aria-busy', 'false');
    setTimeout(() => { cancelAnimationFrame(this.raf); this.root.remove(); }, 800);
  }
}
