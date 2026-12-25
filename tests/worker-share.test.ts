import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seoPage, shareTags } from '../worker/seo';
import type { Env } from '../worker/env';

const O = 'https://example.test';
/** Width and height from the JPEG file itself. */
const size = (b: Buffer) => { for (let i = 2; i < b.length;) { const kind = b[i + 1]; if (kind >= 0xc0 && kind <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } return []; };

describe('sharing a link', () => {
  const tags = shareTags(O, { name: 'Ann "A" <b>', title: 'T & U', desc: 'D', path: '/resume' });
  it('names the picture with its size and a description', () => {
    for (const t of [`property="og:image" content="${O}/share.jpg"`, 'og:image:width" content="1200"', 'og:image:height" content="630"', 'og:image:type" content="image/jpeg"', 'name="twitter:card" content="summary_large_image"', `og:url" content="${O}/resume"`]) expect(tags).toContain(t);
    expect(tags).toMatch(/og:image:alt" content="[^"]{20,}"/);
  });
  it('escapes names from the editor', () => { expect(tags).toContain('Ann &quot;A&quot; &lt;b&gt;'); expect(tags).not.toContain('<b>'); });
  it('the picture is there, 1200 × 630 and small', () => { const f = readFileSync('public/share.jpg'); expect(size(f)).toEqual([1200, 630]); expect(f.length).toBeLessThan(300_000); });

  afterEach(() => { vi.unstubAllGlobals(); });
  it('is put into the front page from the database; the portrait stays in the structured data', async () => {
    let head = '', title = '';
    vi.stubGlobal('HTMLRewriter', class { on(sel: string, h: { element(e: unknown): void }) { h.element({ setInnerContent: (t: string) => { if (sel === 'title') title = t; }, setAttribute() {}, append: (t: string) => { head += t; } }); return this; } transform(r: Response) { return r; } });
    const p = { name: 'Vishesh Gupta', headline: 'Software Developer', tagline: 'Builds things.', location: 'Delhi NCR', photo: '/photo.webp', github: 'https://github.com/x', linkedin: '', email: '' };
    const env = { DB: { prepare: () => ({ bind() { return this; }, first: async () => p }) } } as unknown as Env;
    await seoPage(new Request(`${O}/`), env, new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
    expect(title).toBe('Vishesh Gupta · Software Developer'); expect(head).toContain(`og:image" content="${O}/share.jpg"`); expect(head).toContain(`"image":"${O}/photo.webp"`); expect(head).toContain(`rel="canonical" href="${O}/"`);
  });
});
