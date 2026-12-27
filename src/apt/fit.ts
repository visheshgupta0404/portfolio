import { MathUtils } from 'three';
import type { AptAct } from './acts';
import type { Stop } from './rail';

/**
 * How far away the camera stands so a wall picture is as big as the free part of the window allows.
 * On a wide window the explanation panel covers the left side; on a phone it covers the bottom half.
 */
export const fovOf = (w: number, h: number) => (w < h ? 66 : Math.min(50, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(43)) / (w / h)))));
/** How far to the side an upright window can see (radians), with some room to spare; a wide one is taken to see everything ahead. */
export const sideView = (w: number, h: number) => (w < h ? Math.min(1, Math.atan(Math.tan(MathUtils.degToRad(fovOf(w, h) / 2)) * (w / h)) + 0.12) : 1);
/** Upright phones and tablets and near-square windows: picture on top, explanation panel below (the same rule as in apt.css). A phone held sideways has the panel beside the picture. */
export const stacked = (w: number, h: number) => w / h <= 1.2;
/** Right edge of the explanation panel (the same numbers as .g-card in apt.css). */
const panelRight = (w: number) => Math.min(40, Math.max(14, w * 0.026)) + Math.max(w <= 760 ? 300 : 380, Math.min(460, w * 0.37));

/** w × h metres to show; `keep`: pixels to leave free on the right for the host. */
export function fitDistance(w: number, h: number, winW: number, winH: number, keep = 0): number {
  const phone = stacked(winW, winH), freeW = phone ? winW - 20 : winW - panelRight(winW) - 32 - keep, freeH = phone ? winH * 0.42 : winH - 24;
  const pxPerM = Math.max(60, Math.min(freeW / w, freeH / h));
  return winH / (2 * Math.tan(MathUtils.degToRad(fovOf(winW, winH) / 2)) * pxPerM);
}

const PUSH_IN = 0.05;
/** Where the camera stands at every stop, for this window. Wall pictures: straight in front, as close as the window allows. */
export function frameStops(acts: Pick<AptAct, 'cam' | 'lookAt' | 'camPhone' | 'camTight' | 'wide' | 'lookPhone' | 'at' | 'steps' | 'frame' | 'glance' | 'glancePhone' | 'turnPhone'>[], winW: number, winH: number): Stop[] {
  const top = stacked(winW, winH), free = winW - panelRight(winW) - 32, tight = !top && free < 450;
  return acts.map((a) => {
    const glance = (winW < winH && a.glancePhone) || a.glance, base = { at: a.at, steps: a.steps.length, ...(glance && { glance }), ...(winW < winH && a.turnPhone && { turn: a.turnPhone }) };
    if (!a.frame) {
      const tall = winW < winH, look = (tall && a.lookPhone) || a.lookAt, cam = (tall && a.camPhone) || (tight && a.camTight) || a.cam;
      const back = top || !a.wide ? 1 : Math.min(1.5, (a.wide * winH) / (free * 2 * Math.tan(MathUtils.degToRad(fovOf(winW, winH) / 2)) * Math.hypot(cam[0] - look[0], cam[2] - look[2])));
      return { ...base, cam: back > 1 ? [look[0] + (cam[0] - look[0]) * back, cam[1], look[2] + (cam[2] - look[2]) * back] : cam, look };
    }
    const { w, h, at, faces, grows } = a.frame, keep = winW < 1000 ? 0 : (a.frame.keep ?? 0) * (grows ? Math.max(1, winH / 768) : 1);
    const d = Math.min(faces === 's' ? 5.2 : 6.2, fitDistance(w, h, winW, winH, keep) + PUSH_IN);   // never through the wall behind
    // the picture moves a little left, to leave the host his place
    const side = top ? 0 : (keep / 2) * ((2 * d * Math.tan(MathUtils.degToRad(fovOf(winW, winH) / 2))) / winH);
    return faces === 's'
      ? { ...base, push: PUSH_IN, cam: [at[0] + side, at[1], at[2] + d], look: [at[0] + side, at[1], at[2]] }
      : { ...base, push: PUSH_IN, cam: [at[0] - d, at[1], at[2] + side], look: [at[0], at[1], at[2] + side] };
  });
}
