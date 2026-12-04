export type ShotResult = 'score' | 'miss';

/**
 * Resolves each launch as a basket or a miss for the HUD. Pure, no physics.
 * A shot is a miss if no basket happens within `windowSeconds` of simulated time,
 * or if the ball is reset while the shot is still pending.
 */
export class ShotOutcome {
  shots = 0;
  made = 0;
  private launchedAt = 0;
  private open = false;

  constructor(readonly windowSeconds = 3) {}

  get pending(): boolean {
    return this.open;
  }

  /** Share of made shots (0 to 1), or null before the first shot. */
  get accuracy(): number | null {
    return this.shots === 0 ? null : this.made / this.shots;
  }

  launch(time: number): void {
    this.shots++;
    this.launchedAt = time;
    this.open = true;
  }

  score(_time: number): ShotResult | null {
    if (!this.open) return null;
    this.open = false;
    this.made++;
    return 'score';
  }

  tick(time: number): ShotResult | null {
    if (!this.open || time - this.launchedAt < this.windowSeconds - 1e-9) return null;
    this.open = false;
    return 'miss';
  }

  abandon(): ShotResult | null {
    if (!this.open) return null;
    this.open = false;
    return 'miss';
  }

  newGame(): void {
    this.shots = 0;
    this.made = 0;
    this.open = false;
  }
}
