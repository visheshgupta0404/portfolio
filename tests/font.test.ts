import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACES, signFont } from '../src/data/font';
import { GOLD } from '../src/data/gold';

/** A canvas that knows two widths: the sign letters are wider than Inter. */
const board = () => ({ font: '', measureText(s: string) { return { width: s.length * Number(/(\d+)px/.exec(this.font)![1]) * (this.font.includes('Archivo') ? 0.8 : 0.6) }; } });

describe('the lettering', () => {
  it('has every file, and the same list in the style sheets', () => {
    const css = readFileSync('src/fonts.css', 'utf8');
    for (const [name, url] of FACES) { expect(existsSync(`public${url}`)).toBe(true); expect(css).toContain(url); expect(css).toMatch(new RegExp(`font-family: '?${name}'?;`)); }
    for (const f of ['public/resume.css', 'public/lost.css']) expect(readFileSync(f, 'utf8')).toContain('/fonts/archivo-wide-800.woff2');
  });
  it('has one gold for the page and the pictures', () => {
    expect(readFileSync('src/fonts.css', 'utf8')).toContain(`--gold: ${GOLD};`);
  });
  it('never lets a sign run over its edge', () => {
    for (const text of ['FixOnce', 'VISHESH GUPTA', 'Scholarship Keep uses', 'Experience: a very long title that no sign was made for']) for (const least of [0.4, 0.7]) {
      const g = board(); signFont(g, text, 150, 960, 'italic ', least); expect(g.measureText(text).width).toBeLessThanOrEqual(960); expect(g.font.startsWith('italic 800 ')).toBe(true);
    }
  });
  it('keeps the wide letters as long as they stay large enough', () => {
    const g = board(); signFont(g, 'FixOnce', 60, 760); expect(g.font).toContain('800 60px "Archivo Wide"');
    signFont(g, 'x'.repeat(40), 60, 760); expect(g.font).toMatch(/px Inter/);
  });
});
