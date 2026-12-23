/// <reference types="node" />
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import raw from '../public/content.json';
import { iconOf, iconOfUrl } from '../src/data/icons';
import { findPhone } from '../src/editor/phone';

describe('logos', () => {
  it('every skill on the site has a real logo', () => {
    for (const s of raw.skills) { const f = iconOf(s); expect(f, s).toBeTruthy(); expect(existsSync(`public${f}`), s).toBe(true); }
  });
  it('knows versions and other spellings, and never guesses', () => {
    expect(iconOf('React 19')).toBe('/icons/react.svg'); expect(iconOf('Supabase Realtime')).toBe('/icons/supabase.svg'); expect(iconOf('Node.js')).toBe('/icons/nodejs.svg');
    for (const s of ['OCR', '60 tests', 'Multi-agent', 'constructor', 'Data pipeline', '']) expect(iconOf(s), s).toBeNull();
  });
  it('finds the site behind a link, not a lookalike', () => {
    expect(iconOfUrl('https://www.linkedin.com/in/x')).toBe('/icons/linkedin.svg'); expect(iconOfUrl('https://github.com/x')).toBe('/icons/github.svg');
    expect(iconOfUrl('mailto:a@gmail.com')).toBe('/icons/gmail.svg'); expect(iconOfUrl('mailto:a@b.co?subject=Meeting')).toBe('/icons/calendar.svg'); expect(iconOfUrl('/files/cv.pdf')).toBe('/icons/pdf.svg');
    expect(iconOfUrl('https://github.com.evil.test/')).toBeNull(); expect(iconOfUrl('https://notgithub.com')).toBeNull();
  });
  it('logo files are plain pictures: no scripts, no outside links', () => {
    for (const f of readdirSync('public/icons').filter((x) => x.endsWith('.svg'))) expect(readFileSync(`public/icons/${f}`, 'utf8'), f).not.toMatch(/<script|<foreignObject|\son\w+=|javascript:|href="(?!#)/i);
  });
});

describe('resume check', () => {
  it('spots phone numbers however they are written', () => {
    expect(findPhone('Vishesh | +91 98765 43210 | a@b.co')).toBe('919876543210'); expect(findPhone('(987) 654-3210')).toBe('9876543210'); expect(findPhone('9876543210')).toBe('9876543210');
  });
  it('is not fooled by years, counts or links', () => {
    for (const t of ['2024 - 2028', '66,000+ papers from 174 countries', 'May 2026 - Jul 2026', 'github.com/user/1234567890', 'CGPA 8.56 / 10']) expect(findPhone(t), t).toBeNull();
  });
});
