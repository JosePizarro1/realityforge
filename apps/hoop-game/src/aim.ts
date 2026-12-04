import type { Aim } from './game.js';

/** Limits of the aim controls (same as the sliders in index.html). */
export const AIM_LIMITS = {
  yawDeg: { min: -30, max: 30 },
  pitchDeg: { min: 20, max: 80 },
  power: { min: 4, max: 14 },
};

/** Pixels of drag per unit: 12 px per degree of direction, 40 px per m/s of power. */
export const DRAG_PX_PER_DEG = 12;
export const DRAG_PX_PER_POWER = 40;
/** A press that moves less than this is a click: launch with the current aim. */
export const CLICK_SLOP_PX = 6;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const step = (v: number, s: number) => Math.round(v / s) * s;

/**
 * Aim after dragging from the press point by (dx, dy) screen pixels.
 * Right = aim right, up (negative dy) = more power. Angle is unchanged.
 * Values snap to the slider steps (1° and 0.1 m/s) and stay within the slider limits.
 */
export function dragToAim(start: Aim, dx: number, dy: number): Aim {
  return {
    yawDeg: clamp(step(start.yawDeg + dx / DRAG_PX_PER_DEG, 1), AIM_LIMITS.yawDeg.min, AIM_LIMITS.yawDeg.max),
    pitchDeg: start.pitchDeg,
    power: clamp(
      Math.round((start.power - dy / DRAG_PX_PER_POWER) * 10) / 10,
      AIM_LIMITS.power.min,
      AIM_LIMITS.power.max,
    ),
  };
}

/** True when the press moved so little that it counts as a click. */
export function isClick(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) < CLICK_SLOP_PX;
}
