import type { Sky } from '../game/acts';

/** What the sky does to a room: its own colours, the sunlight, and how much sun, moon and city light can be seen. */
export interface Look { top: string; bottom: string; sun: string; si: number; hemi: number; sunVis: number; moon: number; city: number }
/** Every room has its own time of day. */
export const SKY: Record<Sky, Look> = {
  sunset: { top: '#3b2a6b', bottom: '#ff8a5b', sun: '#ffb070', si: 2.4, hemi: 0.55, sunVis: 1, moon: 0, city: 0.15 },
  dusk: { top: '#1e1745', bottom: '#b0567c', sun: '#e39ab0', si: 1.2, hemi: 0.45, sunVis: 0.3, moon: 0.3, city: 0.5 },
  night: { top: '#060a1c', bottom: '#1b2550', sun: '#8fa8ff', si: 0.6, hemi: 0.36, sunVis: 0, moon: 1, city: 1 },
  late: { top: '#04060f', bottom: '#121a3a', sun: '#7f97ff', si: 0.5, hemi: 0.32, sunVis: 0, moon: 1, city: 1 },
  midnight: { top: '#03040b', bottom: '#0d1430', sun: '#7f97ff', si: 0.45, hemi: 0.3, sunVis: 0, moon: 1, city: 0.9 },
  deep: { top: '#020308', bottom: '#0a0f24', sun: '#7088ff', si: 0.4, hemi: 0.26, sunVis: 0, moon: 0.8, city: 0.7 },
  sunrise: { top: '#5d8fe0', bottom: '#f2b874', sun: '#ffe0a8', si: 2.2, hemi: 0.7, sunVis: 1, moon: 0, city: 0.08 },
};
/** Blue and orange mixed make grey, so there is a pale, warm light between them. */
const MORNING: Look = { ...SKY.sunrise, top: '#5f98e6', bottom: '#fbdcb8', sun: '#ffe8c4' }, PALE: Look = { ...SKY.sunrise, top: '#4c8ae0', bottom: '#dbe8f0', sun: '#fff0d2', sunVis: 0.4 };
const DAY: Look = { top: '#3a78d6', bottom: '#9fc8ee', sun: '#fff0d2', si: 2.2, hemi: 0.68, sunVis: 0, moon: 0, city: 0.04 };

/** One day over the city, hour by hour. */
const HOURS: [hour: number, look: Look][] = [
  [0, SKY.midnight], [4.5, SKY.deep], [5.6, SKY.dusk], [6.4, SKY.sunrise], [7.5, MORNING], [8.7, PALE], [10, DAY], [15.2, DAY], [16, PALE], [16.8, MORNING], [17.6, SKY.sunset], [18.8, SKY.dusk], [20, SKY.night], [22.5, SKY.late], [24, SKY.midnight],
];
const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const blend = (a: string, b: string, k: number) => `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;

/** The sky at this hour (0 to 24, 17.5 is half past five): the About me room shows the visitor's own time of day. */
export function skyAt(hour: number): Look {
  const h = ((hour % 24) + 24) % 24, i = HOURS.findIndex(([from]) => from > h), [from, a] = HOURS[i - 1], [to, b] = HOURS[i], k = (h - from) / (to - from);
  const mix = (n: 'si' | 'hemi' | 'sunVis' | 'moon' | 'city') => a[n] + (b[n] - a[n]) * k;
  return { top: blend(a.top, b.top, k), bottom: blend(a.bottom, b.bottom, k), sun: blend(a.sun, b.sun, k), si: mix('si'), hemi: mix('hemi'), sunVis: mix('sunVis'), moon: mix('moon'), city: mix('city') };
}
export const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60;
