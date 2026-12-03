import type { Vec3 } from '@realityforge/core';

export interface HoopSpec {
  /** Center of the rim opening. `y` is the hoop plane. */
  center: Vec3;
  /** Radius of the opening (inside edge of the rim). */
  innerRadius: number;
}

export type CrossResult = 'score' | 'upward' | 'miss' | 'none';

/**
 * Hoop scoring rule. Game logic: it lives in the app, not in the core.
 *
 * Each launch is one "shot". A shot scores at most once:
 * - the ball center must cross the hoop plane downward (comparing the position
 *   before and after a physics step, so fast crossings are not missed);
 * - the interpolated crossing point must lie within `innerRadius - ballRadius`
 *   of the hoop axis, so the whole ball fits through the opening;
 * - an upward crossing through the opening voids the rest of that shot;
 * - after a score, bounces and further crossings of the same shot add nothing.
 */
export class ShotTracker {
  score = 0;
  private active = false;
  private voided = false;
  private scored = false;

  constructor(
    private readonly hoop: HoopSpec,
    private readonly ballRadius: number,
  ) {}

  get shotActive(): boolean {
    return this.active;
  }

  /** Starts a new shot. Keeps the score. */
  launch(): void {
    this.active = true;
    this.voided = false;
    this.scored = false;
  }

  /** Ends the current shot without touching the score (used by "Reset ball"). */
  endShot(): void {
    this.active = false;
  }

  /** Sets the score to zero and ends the current shot. */
  newGame(): void {
    this.score = 0;
    this.active = false;
    this.voided = false;
    this.scored = false;
  }

  /** Call once per physics step with the ball center before and after the step. */
  update(prev: Vec3, cur: Vec3): CrossResult {
    if (!this.active) return 'none';
    const plane = this.hoop.center.y;

    if (prev.y > plane && cur.y <= plane) {
      const t = (prev.y - plane) / (prev.y - cur.y);
      const x = prev.x + (cur.x - prev.x) * t;
      const z = prev.z + (cur.z - prev.z) * t;
      const dist = Math.hypot(x - this.hoop.center.x, z - this.hoop.center.z);
      if (this.scored || this.voided) return 'none';
      if (dist <= this.hoop.innerRadius - this.ballRadius) {
        this.score += 1;
        this.scored = true;
        return 'score';
      }
      return 'miss';
    }

    if (prev.y < plane && cur.y >= plane) {
      const t = (plane - prev.y) / (cur.y - prev.y);
      const x = prev.x + (cur.x - prev.x) * t;
      const z = prev.z + (cur.z - prev.z) * t;
      const dist = Math.hypot(x - this.hoop.center.x, z - this.hoop.center.z);
      // Only a pass through the opening counts as "going up through the hoop".
      // The normal ascent of a shot happens outside it and must not void the shot.
      if (dist <= this.hoop.innerRadius) {
        this.voided = true;
        return 'upward';
      }
    }
    return 'none';
  }
}
