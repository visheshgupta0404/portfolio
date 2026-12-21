import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, Sprite, SpriteMaterial, SRGBColorSpace,
} from 'three';
import type { Room } from './room';

/** Small living details: a real-time wall clock, mug steam, dust in the light, scrolling code, twinkling city. */
export function buildLife(room: Room, reduced: boolean) {
  const g = room.group;

  // ---------- wall clock showing the visitor's real time ----------
  const clock = new Group(); clock.position.set(-2.45, 3.05, -4.98); g.add(clock);
  const face = document.createElement('canvas'); face.width = face.height = 256;
  const fg = face.getContext('2d')!;
  fg.fillStyle = '#f4efe6'; fg.beginPath(); fg.arc(128, 128, 124, 0, 7); fg.fill();
  fg.lineWidth = 10; fg.strokeStyle = '#2b2118'; fg.stroke();
  fg.fillStyle = '#2b2118'; fg.font = '600 30px Georgia, serif'; fg.textAlign = 'center'; fg.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; fg.fillText(String(i), 128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); }
  const faceTex = new CanvasTexture(face); faceTex.colorSpace = SRGBColorSpace;
  const disc = new Mesh(new CylinderGeometry(0.32, 0.32, 0.05, 48), [
    new MeshStandardMaterial({ color: '#2b2118', roughness: 0.5 }),
    new MeshStandardMaterial({ map: faceTex, roughness: 0.6 }),
    new MeshStandardMaterial({ color: '#2b2118' }),
  ]);
  disc.rotation.x = Math.PI / 2; clock.add(disc);
  const hand = (len: number, w: number, color: string, z: number) => {
    const pivot = new Group(); pivot.position.z = z; clock.add(pivot);
    const m = new Mesh(new BoxGeometry(w, len, 0.008), new MeshBasicMaterial({ color })); m.position.y = len / 2 - 0.03; pivot.add(m);
    return pivot;
  };
  const hH = hand(0.16, 0.022, '#1c1510', 0.03), mH = hand(0.24, 0.014, '#1c1510', 0.036), sH = hand(0.26, 0.006, '#c2410c', 0.042);

  // ---------- steam rising from the coffee mug ----------
  const puff = document.createElement('canvas'); puff.width = puff.height = 64;
  const pg = puff.getContext('2d')!;
  const grad = pg.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  pg.fillStyle = grad; pg.fillRect(0, 0, 64, 64);
  const puffTex = new CanvasTexture(puff);
  const steam = Array.from({ length: 7 }, (_, i) => {
    const s = new Sprite(new SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.userData.offset = i / 7; g.add(s); return s;
  });

  // ---------- dust motes drifting in the lamp and moonlight ----------
  const N = reduced ? 0 : 420;
  const dp = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const nearLamp = i % 3 === 0;
    dp[i * 3] = nearLamp ? -4.6 + (Math.random() - 0.5) * 1.6 : 1 + Math.random() * 5.5;
    dp[i * 3 + 1] = 0.3 + Math.random() * 3;
    dp[i * 3 + 2] = nearLamp ? -4 + (Math.random() - 0.5) * 1.4 : 0.6 + Math.random() * 3.6;
    seeds[i] = Math.random() * 100;
  }
  const dustGeo = new BufferGeometry(); dustGeo.setAttribute('position', new BufferAttribute(dp, 3));
  const dustBase = dp.slice();
  const dust = new Points(dustGeo, new PointsMaterial({ color: new Color('#ffe7c2'), size: 0.018, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending }));
  g.add(dust);

  // ---------- city windows switching on and off ----------
  const lights = Array.from({ length: 26 }, () => {
    const m = new Mesh(new PlaneGeometry(0.06, 0.08), new MeshBasicMaterial({ color: new Color('#ffcf85').multiplyScalar(1.6), transparent: true, opacity: 0 }));
    m.position.set(11.4, 0.8 + Math.random() * 1.6, 1.4 + Math.random() * 2); m.rotation.y = -Math.PI / 2; g.add(m);
    return m;
  });

  let last = 0;
  return function update(t: number, dt: number) {
    const d = new Date();
    const s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    sH.rotation.z = -(s / 60) * Math.PI * 2; mH.rotation.z = -(m / 60) * Math.PI * 2; hH.rotation.z = -(h / 12) * Math.PI * 2;

    for (const sp of steam) {
      const k = (t * 0.22 + sp.userData.offset) % 1;
      sp.position.set(-4.85 + Math.sin(t * 1.3 + sp.userData.offset * 9) * 0.03 * k, 0.93 + k * 0.38, -3.95 + Math.cos(t + sp.userData.offset * 7) * 0.02);
      sp.scale.setScalar(0.06 + k * 0.16);
      (sp.material as SpriteMaterial).opacity = reduced ? 0 : Math.sin(k * Math.PI) * 0.45;
    }

    if (N) {
      const a = dustGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < N; i++) {
        const sd = seeds[i];
        a[i * 3] = dustBase[i * 3] + Math.sin(t * 0.13 + sd) * 0.25;
        a[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(t * 0.09 + sd * 1.7) * 0.18;
        a[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(t * 0.11 + sd * 0.6) * 0.25;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }

    if (!reduced) room.codeTex.offset.y = (t * 0.035) % 1;        // code scrolling on the laptop

    if (t - last > 0.7) {                                          // a random city window flips every so often
      last = t;
      const l = lights[Math.floor(Math.random() * lights.length)];
      (l.material as MeshBasicMaterial).opacity = (l.material as MeshBasicMaterial).opacity > 0 ? 0 : 0.9;
    }
    void dt;
  };
}
