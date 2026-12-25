import { fovOf, frameStops, sideView } from '../src/apt/fit';
import { describe, expect, it } from 'vitest';
import raw from '../public/content.json';
import { DOORS, ROOMS, WALL_H, WINDOWS, doorPoints, roomAt, route } from '../src/apt/layout';
import { buildRail, UNIT_S, type Sample } from '../src/apt/rail';
import { buildAptActs } from '../src/apt/acts';
import { parseDetails } from '../src/data/casestudy';
import type { Calendar, Content } from '../src/data/types';
import { calendarStats, monthLabels, parseCalendar } from '../src/data/calendar';
import { groupSkills, uses } from '../src/apt/stack';

describe('apartment layout', () => {
  it('keeps every window inside its own wall and clear of the doors', () => {
    for (const w of WINDOWS) {
      const r = ROOMS.find((q) => q.id === w.room)!, [lo, hi] = w.axis === 'x' ? [r.x0, r.x1] : [r.z0, r.z1];
      expect(w.from).toBeGreaterThan(lo); expect(w.to).toBeLessThan(hi); expect(w.y0).toBeGreaterThan(0); expect(w.y1).toBeLessThan(WALL_H);
      for (const d of DOORS) if (d.axis === w.axis && d.at === w.at) expect(d.c + d.w / 2 < w.from || d.c - d.w / 2 > w.to).toBe(true);
    }
  });
  it('rooms tile the floor plan without overlapping centres', () => {
    for (const r of ROOMS) expect(roomAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2)).toBe(r.id);
    expect(roomAt(20, 0)).toBeNull();
  });
  it('every door joins two real rooms (or the outside)', () => {
    for (const d of DOORS) {
      const p = doorPoints(d);
      expect(roomAt(...p.sideA)).toBe(d.a);
      if (d.b !== 'outside') expect(roomAt(...p.sideB)).toBe(d.b);
    }
  });
  it('enters at the end of the hallway, and the contact room has no way out but the hallway', () => {
    const front = DOORS.filter((d) => d.b === 'outside');
    expect(front.map((d) => d.a)).toEqual(['hall']);
    expect(DOORS.filter((d) => d.a === 'living' || d.b === 'living').map((d) => d.id)).toEqual(['living-hall']);
  });
  it('routes through doors, never through walls', () => {
    const r = route([-7, -4], [7, 4]);            // gaming room → trophy lounge
    expect(r[0]).toEqual([-7, -4]); expect(r.at(-1)).toEqual([7, 4]);
    // consecutive points always share a room (or a doorway)
    for (let i = 1; i < r.length; i++) {
      const mid: [number, number] = [(r[i - 1][0] + r[i][0]) / 2, (r[i - 1][1] + r[i][1]) / 2];
      expect(roomAt(...mid)).not.toBeNull();
    }
    expect(route([-7, -4], [-6, -5])).toHaveLength(2);   // same room: straight line
  });
  it('can reach every room from every room', () => {
    for (const a of ROOMS) for (const b of ROOMS) {
      const r = route([(a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2], [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]);
      expect(r.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe.each([[1536, 730], [1280, 720], [1920, 1080], [1000, 600], [800, 700], [768, 1024], [820, 1180], [375, 812], [412, 915]])('camera rail in a %i x %i window', (winW, winH) => {
  const content = raw as unknown as Content;
  const acts = buildAptActs(content);
  const rail = buildRail(frameStops(acts, winW, winH), sideView(winW, winH));
  const S = (x: number): Sample => rail.sample(x, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, stage: 0 });
  const H = 0.02, n = Math.floor(rail.units / H);

  it('is one unbroken shot: walking pace, no spins, no jerks', () => {
    let vMax = 0, wMax = 0, jMax = 0, aMax = 0, pv = 0, pw = 0, at = 0;
    for (let i = 1; i <= n; i++) {
      const a = S((i - 1) * H), b = S(i * H), s = H * UNIT_S;
      const v = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / s, w = ((b.yaw - a.yaw) * 180) / Math.PI / s;
      vMax = Math.max(vMax, v); if (Math.abs(w) > wMax) { wMax = Math.abs(w); at = i * H; }
      if (i > 1) { aMax = Math.max(aMax, Math.abs(v - pv) / s); jMax = Math.max(jMax, Math.abs(w - pw) / s); }
      pv = v; pw = w;
    }
    console.info(`rail: ${rail.units.toFixed(1)} units · max ${vMax.toFixed(2)} m/s, ${wMax.toFixed(0)} deg/s at ${at.toFixed(1)} · change ${aMax.toFixed(1)} m/s2, ${jMax.toFixed(0)} deg/s2 · walks ${rail.segs.map((q) => (q.walk * UNIT_S).toFixed(1)).join(' ')} s`);
    expect(vMax).toBeLessThan(2.6);
    expect(wMax).toBeLessThan(95);
    expect(aMax).toBeLessThan(6);
    expect(jMax).toBeLessThan(260);
  });
  it('looks out of the big window on the way into the first room, then turns to the host', () => {
    const w = WINDOWS.find((q) => q.room === 'gaming')!, seg = rail.segs[0], half = Math.atan(Math.tan((fovOf(winW, winH) * Math.PI) / 360) * (winW / winH));
    let seen = 0;
    for (let k = 0; k <= 1; k += 0.01) {
      const s = S(seg.start + seg.walk * k); if (roomAt(s.x, s.z) !== 'gaming') continue;
      const off = Math.atan2(w.at - s.x, (w.from + w.to) / 2 - s.z) - s.yaw; if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < half) seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });
  it('stays clear of every wall and only crosses them through doors', () => {
    for (let i = 0; i <= n; i++) {
      const p = S(i * H);
      if (p.x < -10.5) { expect(Math.abs(p.z)).toBeLessThan(0.3); continue; }   // outside, on the way to the front door
      expect(roomAt(p.x, p.z), `x=${(i * H).toFixed(2)}`).not.toBeNull();
      const door = DOORS.some((d) => (d.axis === 'x' ? Math.abs(p.z - d.at) < 0.6 && Math.abs(p.x - d.c) < d.w / 2 - 0.12 : Math.abs(p.x - d.at) < 0.6 && Math.abs(p.z - d.c) < d.w / 2 - 0.12));
      if (door) continue;
      const r = ROOMS.find((q) => q.id === roomAt(p.x, p.z))!;
      const open = r.id === 'hall' ? Math.min(p.z - r.z0, r.z1 - p.z) : Math.min(p.x - r.x0, r.x1 - p.x, p.z - r.z0, r.z1 - p.z);
      expect(open, `x=${(i * H).toFixed(2)} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBeGreaterThan(0.22);
    }
  });
  it('rests exactly where each step is explained', () => {
    acts.forEach((a, i) => a.steps.forEach((_, s) => {
      const x = rail.stepX(i, s);
      expect(rail.at(x)).toMatchObject({ kind: 'hold', act: i });
      expect(rail.stepAt(x)).toBe(s);
    }));
    expect(rail.at(0).kind).toBe('door');
    expect(rail.at(rail.units)).toMatchObject({ kind: 'hold', act: acts.length - 1 });
  });
  it('moves the host between rooms only while he is out of sight', () => {
    rail.segs.forEach((s, i) => { if (i && !s.sameRoom) expect(s.swap, acts[i].key).toBeGreaterThan(0); });
  });
});

describe('case studies', () => {
  it('parses headings, flow steps, numbers, bullets and pictures as data', () => {
    const [a, b] = parseDetails('## How\n1. Read: takes it in\n2. Write: puts it out\n\n## Result\nIt works.\n\n- 35 | tests\n- plain point\n![pic](/projects/a.webp)');
    expect(a).toEqual({ title: 'How', blocks: [{ t: 'flow', items: [{ name: 'Read', text: 'takes it in' }, { name: 'Write', text: 'puts it out' }] }] });
    expect(b.blocks.map((x) => x.t)).toEqual(['p', 'stats', 'ul', 'img']);
  });
  it('never turns outside pictures or HTML into anything but text', () => {
    const [s] = parseDetails('![x](https://evil.test/a.png)\n<img src=x onerror=alert(1)>');
    expect(s.blocks.every((b) => b.t === 'p')).toBe(true);
    expect(parseDetails('![x](//evil.test/a.png)')[0].blocks[0].t).toBe('p');
  });
  it('every visible project explains problem, build, how it works and result', () => {
    const c = raw as unknown as Content;
    for (const p of c.projects.filter((x) => x.visible !== false)) expect(parseDetails(p.details).length, p.slug).toBeGreaterThanOrEqual(4);
  });
});

describe('GitHub contribution graph', () => {
  const page = (days: number, start = '2025-12-21', extra = '') => Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.parse(`${start}T00:00:00Z`) + i * 864e5).toISOString().slice(0, 10), id = `contribution-day-component-${i % 7}-${Math.floor(i / 7)}`, n = i % 5;
    return { i, html: `<td tabindex="0" data-date="${date}" id="${id}" data-level="${n}" class="ContributionCalendar-day"></td><tool-tip id="t${i}" for="${id}" class="sr-only">${n ? (n === 4 ? '1,200' : n) : 'No'} contribution${n === 1 ? '' : 's'} on some day.</tool-tip>` };
  }).sort((a, b) => (a.i % 7) - (b.i % 7)).map((x) => x.html).join('\n') + extra;   // GitHub lists it weekday by weekday
  it('reads real numbers and shades, in date order', () => {
    const c = parseCalendar(page(367))!;
    expect(c.from).toBe('2025-12-21'); expect(c.counts).toHaveLength(367);
    expect(c.counts.slice(0, 5)).toEqual([0, 1, 2, 3, 1200]); expect(c.levels.slice(0, 5)).toBe('01234');
    expect(c.total).toBe(c.counts.reduce((a, b) => a + b, 0));
  });
  it('refuses pages that are not a full, unbroken year', () => {
    expect(parseCalendar('<html>rate limited</html>')).toBeNull();
    expect(parseCalendar(page(40))).toBeNull();
    expect(parseCalendar(page(367, '2025-12-22'))).toBeNull();
    expect(parseCalendar(page(367).replace(/<td[^>]*2026-03-01[^>]*>/, ''))).toBeNull();
  });
  it('works out streaks, and an empty today does not end one', () => {
    const c: Calendar = { total: 9, from: '2025-12-21', counts: [1, 1, 1, 1, 0, 2, 3, 0], levels: '11110230' };
    expect(calendarStats(c)).toEqual({ total: 9, active: 6, current: 2, longest: 4 });
    expect(monthLabels(parseCalendar(page(367))!).map((m) => m.name).slice(0, 3)).toEqual(['Jan', 'Feb', 'Mar']);
  });
});

describe('rooms and tech stack', () => {
  const c = raw as unknown as Content;
  it('every room name says what is inside', () => {
    for (const r of ROOMS) { if (r.id !== 'hall') expect(r.name).toMatch(/ ROOM$/); expect(r.sees.length).toBeGreaterThan(5); expect(r.name).not.toMatch(/LIVING|SERVER|LOUNGE|CLOSET/); }
  });
  it('places every skill once, and only claims what a project really shows', () => {
    expect(groupSkills(c.skills).flatMap((g) => g.tags).sort()).toEqual([...c.skills].sort());
    const p = (slug: string) => c.projects.find((x) => x.slug === slug)!;
    expect(uses(p('syncora'), 'React')).toBe(true); expect(uses(p('scholarship-keep'), 'Java')).toBe(false); expect(uses(p('syncora'), 'Java')).toBe(false);
    expect(uses(p('roleradar'), 'SQL')).toBe(true); expect(uses(p('fixonce'), 'SQL')).toBe(false);   // RoleRadar's code is full of real queries; FixOnce has none worth claiming
  });
  it('the last stop offers the r\u00e9sum\u00e9 and every link', () => {
    const links = buildAptActs({ ...c, profile: { ...c.profile, resume: '/files/cv.pdf' } }).at(-1)!.steps[0].blocks.find((b) => b.t === 'links');
    expect(links?.t === 'links' && links.items.map((x) => x.label)).toEqual(['Read my resume', 'Email', 'Email me to set up a time', 'LinkedIn', 'GitHub', 'LeetCode']);
  });
});
