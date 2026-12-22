import type { Calendar } from './types';

const DAY = 864e5;
/** Date (UTC) of day i in the calendar. */
export const dayOf = (c: Calendar, i: number) => new Date(Date.parse(`${c.from}T00:00:00Z`) + i * DAY);

/** Streaks and active days, worked out from the real day-by-day counts. */
export function calendarStats(c: Calendar): { total: number; active: number; current: number; longest: number } {
  let active = 0, longest = 0, run = 0;
  for (const n of c.counts) { if (n > 0) { active++; run++; longest = Math.max(longest, run); } else run = 0; }
  // Today may still be empty: that doesn't break a streak yet.
  let i = c.counts.length - 1, current = 0;
  if (i >= 0 && c.counts[i] === 0) i--;
  while (i >= 0 && c.counts[i] > 0) { current++; i--; }
  return { total: c.total, active, current, longest };
}

/** Month names with the week column each one starts in (a cut-off first month gives way to the next). */
export function monthLabels(c: Calendar): { week: number; name: string }[] {
  const out: { week: number; name: string }[] = [];
  let last = -1;
  for (let w = 0; w * 7 < c.counts.length; w++) {
    const d = dayOf(c, w * 7), m = d.getUTCMonth();
    if (m === last) continue;
    last = m;
    if (out.length && w - out[out.length - 1].week < 3) out.pop();
    out.push({ week: w, name: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }) });
  }
  return out;
}

/**
 * Reads the public contribution graph GitHub shows on a profile (no token needed).
 * Only dates, numbers and shades are taken out of the page; anything unexpected gives null.
 */
export function parseCalendar(html: string): Calendar | null {
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip\b[^>]*?\bfor="(contribution-day-component-\d{1,2}-\d{1,3})"[^>]*>\s*(No|[\d,]{1,7}) contributions?\b/g)) counts.set(m[1], m[2] === 'No' ? 0 : Number(m[2].replace(/,/g, '')));
  const days: { t: number; date: string; level: string; n: number }[] = [];
  for (const [td] of html.matchAll(/<td\b[^>]*\bdata-date="[^>]*>/g)) {
    const date = td.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1], level = td.match(/data-level="([0-4])"/)?.[1], id = td.match(/\bid="([\w-]{1,60})"/)?.[1];
    if (!date || !level || !id) continue;
    days.push({ t: Date.parse(`${date}T00:00:00Z`), date, level, n: counts.get(id) ?? (level === '0' ? 0 : 1) });
  }
  days.sort((a, b) => a.t - b.t);
  if (days.length < 300 || days.length > 380 || new Date(days[0].t).getUTCDay() !== 0) return null;
  if (days.some((d, i) => i > 0 && d.t - days[i - 1].t !== 864e5)) return null;
  return { total: days.reduce((a, d) => a + d.n, 0), from: days[0].date, counts: days.map((d) => d.n), levels: days.map((d) => d.level).join('') };
}
