import { Vector3, type Camera, type Object3D } from 'three';

/** A picture on a wall: `mesh` is a flat w × h plane showing it. */
export interface WallPicture { mesh: Object3D; w: number; h: number; src: string }

/**
 * While the camera rests at a wall picture, the real image is laid exactly over it. The 3D view is drawn at a lower
 * resolution, with bloom and tone mapping, which blurs small text; an image drawn by the browser stays sharp.
 */
export function createSharp(after: HTMLElement) {
  const img = document.createElement('img');
  img.className = 'a-sharp'; img.alt = ''; img.setAttribute('aria-hidden', 'true'); img.decoding = 'async';
  after.after(img);
  let now: WallPicture | null = null, ready = '', H = 0, shown = false;
  const W = 1280, p = [0, 1, 2, 3].map(() => new Vector3());
  const place = (c: WallPicture, camera: Camera): boolean => {
    for (let i = 0; i < 4; i++) {
      p[i].set((i % 2 ? 0.5 : -0.5) * c.w, (i < 2 ? 0.5 : -0.5) * c.h, 0).applyMatrix4(c.mesh.matrixWorld).project(camera);
      if (p[i].z > 1) return false;
      p[i].x = (p[i].x * 0.5 + 0.5) * innerWidth; p[i].y = (-p[i].y * 0.5 + 0.5) * innerHeight;
    }
    // the perspective transform that takes the image's corners to those four points
    const [a, b, d, e] = p, sx = a.x - b.x - d.x + e.x, sy = a.y - b.y - d.y + e.y, x1 = b.x - e.x, x2 = d.x - e.x, y1 = b.y - e.y, y2 = d.y - e.y;
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-6) return false;
    const g = (sx * y2 - x2 * sy) / det, h = (x1 * sy - sx * y1) / det;
    const m = [(b.x - a.x + g * b.x) / W, (b.y - a.y + g * b.y) / W, 0, g / W, (d.x - a.x + h * d.x) / H, (d.y - a.y + h * d.y) / H, 0, h / H, 0, 0, 1, 0, a.x, a.y, 0, 1];
    img.style.transform = `matrix3d(${m.map((v) => +v.toFixed(9)).join()})`;
    return true;
  };
  return {
    /** Call every frame after the camera has moved. null: nothing to show. */
    update(c: WallPicture | null, camera: Camera) {
      if (c && c !== now) {
        now = c; H = Math.round((W * c.h) / c.w); img.style.width = `${W}px`; img.style.height = `${H}px`;
        if (img.getAttribute('src') !== c.src) { ready = ''; img.src = c.src; img.decode().then(() => { if (now !== c) return; ready = c.src; img.style.objectFit = img.naturalWidth / img.naturalHeight > (c.w / c.h) * 1.01 ? 'contain' : 'cover'; }, () => { /* the 3D picture stays */ }); }
      }
      const on = !!c && ready === c.src && place(c, camera);
      if (!c && shown && now) place(now, camera);
      if (on !== shown) { shown = on; img.classList.toggle('on', on); }
    },
  };
}

/** The picture on its own, as large as the window allows. `pdf`: offer the original file too. */
export function openPicture(src: string, title: string, pdf?: string) {
  document.querySelector('dialog.a-pic')?.remove();
  const d = document.createElement('dialog'); d.className = pdf ? 'a-pic page' : 'a-pic'; d.setAttribute('aria-label', title);
  const bar = document.createElement('div'); bar.className = 'a-pic-bar';
  const h = document.createElement('strong'); h.textContent = title; bar.append(h);
  if (pdf) { const a = document.createElement('a'); a.className = 'c-btn primary'; a.href = pdf; a.download = pdf.split('/').pop()!; a.textContent = 'Download PDF'; bar.append(a); }
  const x = document.createElement('button'); x.type = 'button'; x.className = 'c-btn'; x.textContent = 'Close'; x.addEventListener('click', () => d.close()); bar.append(x);
  const i = document.createElement('img'); i.src = src; i.alt = title;
  i.addEventListener('error', () => { d.close(); location.href = pdf ?? src; });
  d.append(bar, i); d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); d.scrollTop = 0;
}
