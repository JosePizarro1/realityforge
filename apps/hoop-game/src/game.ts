import { createWorld, type Body, type Vec3, type World } from '@realityforge/core';
import { ShotOutcome, type ShotResult } from './shotOutcome.js';
import { ShotTracker, type CrossResult, type HoopSpec } from './shotTracker.js';

export const BALL_RADIUS = 0.12;
export const BALL_MASS = 0.6;
export const BALL_START: Vec3 = { x: 0, y: 1.4, z: 5 };
export const HOOP: HoopSpec = { center: { x: 0, y: 3.05, z: -2 }, innerRadius: 0.45 };
export const RIM_TUBE = 0.025;
const RIM_SEGMENTS = 16;
export const BACKBOARD_HALF: Vec3 = { x: 0.9, y: 0.55, z: 0.03 };
export const BACKBOARD_POS: Vec3 = {
  x: 0,
  y: HOOP.center.y + 0.4,
  z: HOOP.center.z - HOOP.innerRadius - RIM_TUBE * 2 - 0.05,
};

export interface Aim {
  /** Horizontal direction in degrees. 0 = straight at the hoop, positive = right. */
  yawDeg: number;
  /** Elevation in degrees above the horizontal. */
  pitchDeg: number;
  /** Launch speed in m/s. */
  power: number;
}

export const DEFAULT_AIM: Aim = { yawDeg: 0, pitchDeg: 50, power: 9.3 };

export function aimToVelocity(aim: Aim): Vec3 {
  const yaw = (aim.yawDeg * Math.PI) / 180;
  const pitch = (aim.pitchDeg * Math.PI) / 180;
  return {
    x: Math.sin(yaw) * Math.cos(pitch) * aim.power,
    y: Math.sin(pitch) * aim.power,
    z: -Math.cos(yaw) * Math.cos(pitch) * aim.power,
  };
}

export type Phase = 'ready' | 'flying';

/** Hoop game rules on top of @realityforge/core. No DOM and no rendering in here. */
export class HoopGame {
  phase: Phase = 'ready';
  private scoreListeners: Array<(score: number) => void> = [];
  private shotListeners: Array<(result: ShotResult) => void> = [];
  /** Shots, made shots and the basket-or-miss result of each launch (HUD only). */
  readonly outcome = new ShotOutcome(3);

  constructor(
    readonly world: World,
    readonly ball: Body,
    readonly tracker: ShotTracker,
  ) {
    ball.setActive(false); // hold the ball at the start until launched
    world.on('step', () => {
      const result = tracker.update(ball.previousPosition, ball.position);
      if (result === 'score') {
        for (const cb of this.scoreListeners) cb(tracker.score);
        this.emitShot(this.outcome.score(world.time));
      } else if (this.outcome.tick(world.time) === 'miss') {
        // Once "Miss" is shown, a late rattle-in no longer counts for this launch.
        tracker.endShot();
        this.emitShot('miss');
      }
    });
  }

  get score(): number {
    return this.tracker.score;
  }

  get shots(): number {
    return this.outcome.shots;
  }

  get made(): number {
    return this.outcome.made;
  }

  /** Called once per launch with 'score' or 'miss'. Returns an unsubscribe function. */
  onShot(cb: (result: ShotResult) => void): () => void {
    this.shotListeners.push(cb);
    return () => {
      this.shotListeners = this.shotListeners.filter((f) => f !== cb);
    };
  }

  private emitShot(result: ShotResult | null): void {
    if (result) for (const cb of [...this.shotListeners]) cb(result);
  }

  onScore(cb: (score: number) => void): () => void {
    this.scoreListeners.push(cb);
    return () => {
      this.scoreListeners = this.scoreListeners.filter((f) => f !== cb);
    };
  }

  launch(aim: Aim): boolean {
    if (this.phase !== 'ready') return false;
    const v = aimToVelocity(aim);
    const m = this.ball.mass;
    this.ball.setActive(true);
    this.ball.applyImpulse({ x: v.x * m, y: v.y * m, z: v.z * m });
    this.tracker.launch();
    this.outcome.launch(this.world.time);
    this.phase = 'flying';
    return true;
  }

  /** Puts the ball back at the start. Keeps the score. */
  resetBall(): void {
    this.emitShot(this.outcome.abandon());
    this.ball.reset();
    this.ball.setActive(false);
    this.tracker.endShot();
    this.phase = 'ready';
  }

  /** Score back to zero and the ball back at the start. */
  newGame(): void {
    this.resetBall();
    this.tracker.newGame();
    this.outcome.newGame();
  }

  advance(frameSeconds: number): number {
    return this.world.advance(frameSeconds);
  }
}

export async function createHoopGame(): Promise<HoopGame> {
  const world = await createWorld();

  world.addBody({
    id: 'floor',
    type: 'fixed',
    shape: { type: 'box', halfExtents: { x: 15, y: 0.5, z: 15 } },
    position: { x: 0, y: -0.5, z: 0 },
    friction: 0.7,
    restitution: 0.6,
  });
  world.addBody({
    id: 'backboard',
    type: 'fixed',
    shape: { type: 'box', halfExtents: BACKBOARD_HALF },
    position: BACKBOARD_POS,
    friction: 0.3,
    restitution: 0.5,
  });
  const ringRadius = HOOP.innerRadius + RIM_TUBE;
  for (let i = 0; i < RIM_SEGMENTS; i++) {
    const a = (i / RIM_SEGMENTS) * Math.PI * 2;
    world.addBody({
      id: `rim-${i}`,
      type: 'fixed',
      shape: { type: 'sphere', radius: RIM_TUBE },
      position: {
        x: HOOP.center.x + Math.cos(a) * ringRadius,
        y: HOOP.center.y,
        z: HOOP.center.z + Math.sin(a) * ringRadius,
      },
      friction: 0.3,
      restitution: 0.4,
    });
  }

  const ball = world.addBody({
    id: 'ball',
    type: 'dynamic',
    shape: { type: 'sphere', radius: BALL_RADIUS },
    position: BALL_START,
    mass: BALL_MASS,
    friction: 0.6,
    restitution: 0.75,
    linearDamping: 0.01,
    angularDamping: 0.2,
  });

  return new HoopGame(world, ball, new ShotTracker(HOOP, BALL_RADIUS));
}
