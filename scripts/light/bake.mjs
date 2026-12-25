// node scripts/light/bake.mjs : makes light.bin in src/apt/models/ and src/intro/, the soft light of the rooms and of the opening film (see src/apt/light.ts).
// Needs a browser with a graphics card: BROWSER_PATH, or the one that playwright-core finds.
import { gzipSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../../', import.meta.url)), SIZES = (process.argv[2] ?? '64').split(',').map(Number), out = process.argv[3];
const r = await build({ root, configFile: false, logLevel: 'error', build: { write: false, minify: false, rollupOptions: { input: `${root}scripts/light/scenes.ts`, preserveEntrySignatures: 'strict', output: { format: 'iife', name: 'x' } } } });
const code = (Array.isArray(r) ? r[0] : r).output[0].code;
const b = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log(e.stack));
await p.addScriptTag({ content: code });

/** Red, green, blue as bytes with a common scale, then how many powers of two that scale is; each as the difference to the point before. */
function pack(steps, size) {
  const parts = [Uint8Array.of(Math.log2(size))];
  for (const faces of steps) for (const px of faces) {
    const n = px.length / 4, plane = [0, 1, 2, 3].map(() => new Uint8Array(n));
    for (let i = 0; i < n; i++) {
      const rgb = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]].map((v) => Math.min(65000, Math.max(0, v))), m = Math.max(...rgb);
      let e = Math.max(0, Math.min(31, Math.ceil(Math.log2(Math.max(m, 1e-9) / (255 / 256))) + 15)); if (Math.round(m * 256 / 2 ** (e - 15)) > 255) e++;
      rgb.forEach((v, c) => { plane[c][i] = Math.round(v * 256 / 2 ** (e - 15)); }); plane[3][i] = e;
    }
    for (const q of plane) { const d = new Uint8Array(n); for (let i = 0, last = 0; i < n; i++) { d[i] = q[i] - last; last = q[i]; } parts.push(d); }
  }
  return Buffer.concat(parts);
}
for (const which of ['room', 'desk']) for (const size of SIZES) {
  const raw = pack(await p.evaluate(([w, s]) => window.bake(w, s), [which, size]), size), z = gzipSync(raw, { level: 9 }), d = await p.evaluate(([w, f]) => window.compare(w, f), [which, [...raw]]);
  console.log(`${which} ${size}: ${raw.length} bytes, ${z.length} packed · difference to three.js' own: ${d.mean} on average, ${d.max} at most, ${d.over}% of the points more than 4 (of 255)${d.err ? ` · error ${d.err}` : ''}`);
  if (out) { mkdirSync(out, { recursive: true }); for (const k of ['a', 'b']) writeFileSync(`${out}/${which}-${size}-${k}.png`, Buffer.from(d[k].split(',')[1], 'base64')); }
  else writeFileSync(`${root}src/${which === 'room' ? 'apt/models' : 'intro'}/light.bin`, z);
}
await Promise.race([b.close(), new Promise((done) => setTimeout(done, 3000))]); process.exit(0);
