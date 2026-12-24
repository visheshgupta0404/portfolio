export interface Role { role: string; org: string }
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

/** Splits "Social Media Club BMU · Jul 2025 – Jun 2026" into the name and the dates, and tells if it is over. */
export function roleOf(r: Role, now = new Date()): { role: string; org: string; dates: string; past: boolean } {
  const m = r.org.match(/^(.*?)\s*·\s*([A-Z][a-z]{2,8} \d{4})\s*[–-]\s*([A-Z][a-z]{2,8} \d{4}|Present)$/);
  if (!m) return { ...r, dates: '', past: false };
  const [mon, year] = m[3].split(' '), i = MONTHS.indexOf(mon.slice(0, 3).toLowerCase());
  return { role: r.role, org: m[1], dates: `${m[2]} – ${m[3]}`, past: m[3] !== 'Present' && i >= 0 && now >= new Date(Number(year), i + 1, 1) };
}
/** Current roles first, finished ones after them. */
export const rolesOf = (items: Role[], now = new Date()) => { const all = items.map((r) => roleOf(r, now)); return [...all.filter((r) => !r.past), ...all.filter((r) => r.past)]; };
