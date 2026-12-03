import { createWorld, type Body, type Unsubscribe, type World, type Zone } from '@realityforge/core';
import {
  BALL_MASS,
  BALL_RADIUS,
  GOAL_HALF,
  GOAL_POSITION,
  RAMP_HALF,
  buildRampLayout,
} from './layout.js';
import { compareRuns, type Comparison, type RunConfig, type RunResult } from './results.js';

export type LabStatus = 'ready' | 'running' | 'finished' | 'timeout';

export const DEFAULT_CONFIG: RunConfig = { tiltDeg: 20, friction: 0.5 };

/**
 * Ramp lab rules on top of @realityforge/core: stopwatch, results, comparison.
 * The core only reports zone events and fixed steps; everything below is app logic.
 */
export class RampLab {
  status: LabStatus = 'ready';
  /** Settings for the next run. Changing them never affects a run in progress. */
  pending: RunConfig = { ...DEFAULT_CONFIG };
  /** Settings of the ramp and ball currently in the world. */
  applied: RunConfig = { ...DEFAULT_CONFIG };
  current?: RunResult;
  previous?: RunResult;

  ramp!: Body;
  ball!: Body;
  private releaseTime = 0;
  private finishSeconds = 0;
  private finishListeners: Array<(r: RunResult) => void> = [];
  private offs: Unsubscribe[] = [];

  private constructor(
    readonly world: World,
    readonly goal: Zone,
    readonly timeoutSeconds: number,
  ) {
    this.offs.push(
      goal.on('enter', (e) => {
        if (this.status !== 'running' || e.bodyId !== 'ball') return;
        this.finish(e.time - this.releaseTime);
      }),
      world.on('step', () => {
        if (this.status === 'running' && this.world.time - this.releaseTime >= this.timeoutSeconds) {
          this.status = 'timeout';
          this.finishSeconds = this.timeoutSeconds;
        }
      }),
    );
  }

  static async create(options: { timeoutSeconds?: number } = {}): Promise<RampLab> {
    const world = await createWorld();
    world.addBody({
      id: 'floor',
      type: 'fixed',
      shape: { type: 'box', halfExtents: { x: 10, y: 0.5, z: 3 } },
      position: { x: 3, y: -0.5, z: 0 },
      friction: DEFAULT_CONFIG.friction,
    });
    world.addBody({
      id: 'backstop',
      type: 'fixed',
      shape: { type: 'box', halfExtents: { x: 0.2, y: 0.5, z: 3 } },
      position: { x: 7, y: 0.5, z: 0 },
    });
    const goal = world.addZone({ id: 'goal', position: GOAL_POSITION, halfExtents: GOAL_HALF });
    const lab = new RampLab(world, goal, options.timeoutSeconds ?? 20);
    lab.prepare();
    return lab;
  }

  /** Seconds shown on the stopwatch (simulated time). */
  get elapsed(): number {
    if (this.status === 'running') return this.world.time - this.releaseTime;
    if (this.status === 'finished' || this.status === 'timeout') return this.finishSeconds;
    return 0;
  }

  get comparison(): Comparison | undefined {
    return this.previous && this.current ? compareRuns(this.previous, this.current) : undefined;
  }

  onFinish(cb: (r: RunResult) => void): Unsubscribe {
    this.finishListeners.push(cb);
    return () => {
      this.finishListeners = this.finishListeners.filter((f) => f !== cb);
    };
  }

  /** Changes the settings of the NEXT run. A run in progress keeps its own. */
  setConfig(partial: Partial<RunConfig>): void {
    this.pending = { ...this.pending, ...partial };
    if (this.status !== 'running') this.prepare();
  }

  /** Releases the ball. Starts the stopwatch. */
  start(): boolean {
    if (this.status !== 'ready') return false;
    this.releaseTime = this.world.time;
    this.status = 'running';
    this.ball.setActive(true);
    return true;
  }

  /** Rebuilds the ramp and ball with the pending settings, ball back at the start. */
  reset(): void {
    this.prepare();
  }

  advance(frameSeconds: number): number {
    return this.world.advance(frameSeconds);
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.finishListeners = [];
    this.world.dispose();
  }

  private prepare(): void {
    this.ramp?.remove();
    this.ball?.remove();
    this.applied = { ...this.pending };
    const layout = buildRampLayout(this.applied.tiltDeg);
    this.ramp = this.world.addBody({
      id: 'ramp',
      type: 'fixed',
      shape: { type: 'box', halfExtents: RAMP_HALF },
      position: layout.rampPosition,
      rotation: layout.rampRotation,
      friction: this.applied.friction,
    });
    this.ball = this.world.addBody({
      id: 'ball',
      type: 'dynamic',
      shape: { type: 'sphere', radius: BALL_RADIUS },
      position: layout.ballStart,
      mass: BALL_MASS,
      friction: this.applied.friction,
      restitution: 0.1,
      angularDamping: 0.05,
    });
    this.ball.setActive(false); // held until Start
    this.status = 'ready';
    this.finishSeconds = 0;
  }

  private finish(seconds: number): void {
    this.status = 'finished';
    this.finishSeconds = seconds;
    const result: RunResult = { config: { ...this.applied }, timeSeconds: seconds };
    this.previous = this.current;
    this.current = result;
    for (const cb of [...this.finishListeners]) cb(result);
  }
}
