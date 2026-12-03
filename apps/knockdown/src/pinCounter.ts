import type { Quat } from '@realityforge/core';

/** Angle in degrees between the body's local +Y axis (after `q`) and world +Y. */
export function tiltDegrees(q: Quat): number {
  // Y component of the rotated up vector (0, 1, 0).
  const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
  return (Math.acos(Math.min(1, Math.max(-1, upY))) * 180) / Math.PI;
}

export interface PinCounterOptions {
  /** A pin tilted more than this from upright is down. Default 45. */
  maxTiltDeg?: number;
}

/**
 * Bowling pin rules for one roll. Pure: no physics, no DOM.
 * A pin is down when it tilts past `maxTiltDeg` or enters the pit, and counts once per roll.
 */
export class PinCounter {
  readonly maxTiltDeg: number;
  private readonly pins: ReadonlySet<string>;
  private readonly down = new Set<string>();
  private first: string | null = null;
  private active = false;

  constructor(pinIds: readonly string[], options: PinCounterOptions = {}) {
    this.pins = new Set(pinIds);
    this.maxTiltDeg = options.maxTiltDeg ?? 45;
  }

  get rolling(): boolean {
    return this.active;
  }

  get count(): number {
    return this.down.size;
  }

  get knocked(): ReadonlySet<string> {
    return this.down;
  }

  /** Id of the first pin the ball touched in this roll, or null. */
  get firstHit(): string | null {
    return this.first;
  }

  /** Starts a new roll: nothing is down and no pin has been hit yet. */
  startRoll(): void {
    this.down.clear();
    this.first = null;
    this.active = true;
  }

  /** Stops counting. The result of the roll stays readable. */
  endRoll(): void {
    this.active = false;
  }

  /** Back to the initial state: not rolling, count 0, no first hit. */
  reset(): void {
    this.down.clear();
    this.first = null;
    this.active = false;
  }

  /** Returns true when this observation knocks the pin down for the first time. */
  observeTilt(pinId: string, rotation: Quat): boolean {
    if (tiltDegrees(rotation) <= this.maxTiltDeg) return false;
    return this.markDown(pinId);
  }

  /** Returns true when entering the pit knocks the pin down for the first time. */
  enterPit(pinId: string): boolean {
    return this.markDown(pinId);
  }

  /** Records the first pin the ball touches. Non-pin ids (lane, pit floor) are ignored. */
  recordBallContact(otherId: string): boolean {
    if (!this.active || this.first !== null || !this.pins.has(otherId)) return false;
    this.first = otherId;
    return true;
  }

  private markDown(pinId: string): boolean {
    if (!this.active || !this.pins.has(pinId) || this.down.has(pinId)) return false;
    this.down.add(pinId);
    return true;
  }
}
