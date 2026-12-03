import { quatFromAxisAngle, type Quat, type Vec3 } from '@realityforge/core';

export const BALL_RADIUS = 0.15;
export const BALL_MASS = 1;
export const RAMP_LENGTH = 6;
export const RAMP_HALF: Vec3 = { x: RAMP_LENGTH / 2, y: 0.1, z: 0.6 };
/** Distance from the top end of the ramp to the ball start, along the slope. */
export const START_OFFSET = 0.4;
export const GOAL_POSITION: Vec3 = { x: 0.9, y: 0.5, z: 0 };
export const GOAL_HALF: Vec3 = { x: 0.1, y: 0.5, z: 0.8 };

export interface RampLayout {
  rampPosition: Vec3;
  rampRotation: Quat;
  ballStart: Vec3;
}

/**
 * Pure geometry. The bottom end of the ramp surface touches the floor at x = 0 and the
 * ramp rises toward -x. `tiltDeg` is the angle between the ramp and the floor.
 */
export function buildRampLayout(tiltDeg: number): RampLayout {
  const theta = (tiltDeg * Math.PI) / 180;
  const d = { x: Math.cos(theta), y: -Math.sin(theta) }; // downhill direction
  const n = { x: Math.sin(theta), y: Math.cos(theta) }; // surface normal
  const top = { x: -RAMP_LENGTH * d.x, y: -RAMP_LENGTH * d.y };
  const half = RAMP_HALF.y;
  const rampPosition: Vec3 = {
    x: top.x / 2 - n.x * half,
    y: top.y / 2 - n.y * half,
    z: 0,
  };
  const clearance = BALL_RADIUS + 0.005;
  const ballStart: Vec3 = {
    x: top.x + d.x * START_OFFSET + n.x * clearance,
    y: top.y + d.y * START_OFFSET + n.y * clearance,
    z: 0,
  };
  return {
    rampPosition,
    rampRotation: quatFromAxisAngle({ x: 0, y: 0, z: 1 }, -theta),
    ballStart,
  };
}
