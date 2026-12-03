import { createWorld, type Body, type Unsubscribe, type Vec3, type World, type Zone } from '@realityforge/core';
import { PinCounter } from './pinCounter.js';

// Units: meters, kilograms, seconds. The bowler stands at z = 0 and rolls toward -z.
export const LANE_HALF: Vec3 = { x: 0.525, y: 0.1, z: 6 };
export const LANE_POS: Vec3 = { x: 0, y: -LANE_HALF.y, z: -5.5 };
export const LANE_END_Z = LANE_POS.z - LANE_HALF.z; // -11.5

export const BALL_RADIUS = 0.109;
export const BALL_MASS = 7;
export const BALL_START: Vec3 = { x: 0, y: BALL_RADIUS, z: 0 };

export const PIN_HALF: Vec3 = { x: 0.06, y: 0.19, z: 0.06 };
export const PIN_MASS = 1.5;
export const PIN_SPACING = 0.3048;
export const PIN_ROW_STEP = (PIN_SPACING * Math.sqrt(3)) / 2;
export const HEAD_PIN_Z = -10;

export const PIT_DEPTH = 1.5;
export const PIT_LENGTH = 1.5;
export const PIT_ZONE_HALF: Vec3 = { x: 1.2, y: 0.95, z: PIT_LENGTH / 2 };
export const PIT_ZONE_POS: Vec3 = { x: 0, y: 0.4 - PIT_ZONE_HALF.y, z: LANE_END_Z - PIT_LENGTH / 2 };
/** Floor under the whole lane, at the pit depth. Catches gutter balls and fallen pins. */
export const FLOOR_HALF: Vec3 = { x: 4, y: 0.1, z: 10 };
export const FLOOR_POS: Vec3 = { x: 0, y: -PIT_DEPTH - 0.1, z: -5 };
/** Wall behind the pit (the "curtain"), so the ball and pins drop into the pit. */
export const BACKSTOP_HALF: Vec3 = { x: 1.5, y: 1, z: 0.1 };
export const BACKSTOP_POS: Vec3 = { x: 0, y: -PIT_DEPTH + 1, z: LANE_END_Z - PIT_LENGTH - 0.1 };

export interface PinSpot {
  id: string;
  /** Standard bowling number: 1 is the head pin, 7 to 10 the back row (left to right). */
  number: number;
  position: Vec3;
}

/** The standard 1-2-3-4 triangle, numbered left to right as seen by the bowler. */
export function pinLayout(): PinSpot[] {
  const spots: PinSpot[] = [];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      const number = (row * (row + 1)) / 2 + i + 1;
      spots.push({
        id: `pin-${number}`,
        number,
        position: { x: (i - row / 2) * PIN_SPACING, y: PIN_HALF.y, z: HEAD_PIN_Z - row * PIN_ROW_STEP },
      });
    }
  }
  return spots;
}

export interface Aim {
  /** Horizontal direction in degrees. 0 = straight down the lane, positive = right. */
  yawDeg: number;
  /** Ball speed in m/s. */
  power: number;
}

export const DEFAULT_AIM: Aim = { yawDeg: 0, power: 7 };
export const YAW_RANGE = 15;
export const POWER_RANGE = { min: 3, max: 10 };

export function aimToVelocity(aim: Aim): Vec3 {
  const yaw = (aim.yawDeg * Math.PI) / 180;
  return { x: Math.sin(yaw) * aim.power, y: 0, z: -Math.cos(yaw) * aim.power };
}

export type Phase = 'ready' | 'rolling';

/** Bowling rules on top of @realityforge/core. No DOM and no rendering in here. */
export class KnockdownGame {
  phase: Phase = 'ready';
  readonly counter: PinCounter;
  private listeners = new Set<() => void>();
  private readonly offs: Unsubscribe[] = [];

  constructor(
    readonly world: World,
    readonly ball: Body,
    readonly pins: readonly Body[],
    readonly pit: Zone,
    readonly spots: readonly PinSpot[],
  ) {
    this.counter = new PinCounter(pins.map((p) => p.id));
    ball.setActive(false); // the ball waits at the foul line until rolled
    this.offs.push(
      world.on('step', () => {
        let changed = false;
        for (const pin of pins) changed = this.counter.observeTilt(pin.id, pin.rotation) || changed;
        if (changed) this.notify();
      }),
      pit.on('enter', (e) => {
        if (this.counter.enterPit(e.bodyId)) this.notify();
      }),
      ball.on('contact:start', (e) => {
        if (this.counter.recordBallContact(e.bodyB)) this.notify();
      }),
    );
  }

  /** Pins knocked down in the current roll. */
  get count(): number {
    return this.counter.count;
  }

  /** Bowling number of the first pin the ball touched in this roll, or null. */
  get firstHitNumber(): number | null {
    const id = this.counter.firstHit;
    return id === null ? null : (this.spots.find((s) => s.id === id)?.number ?? null);
  }

  /** Called whenever the count or the first hit changes. Returns an unsubscribe function. */
  onChange(cb: () => void): Unsubscribe {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  roll(aim: Aim): boolean {
    if (this.phase !== 'ready') return false;
    const v = aimToVelocity(aim);
    const m = this.ball.mass;
    this.counter.startRoll();
    this.ball.setActive(true);
    this.ball.applyImpulse({ x: v.x * m, y: v.y * m, z: v.z * m });
    this.phase = 'rolling';
    this.notify();
    return true;
  }

  /** All pins upright at their spots, ball back at the start, count back to 0. */
  resetPins(): void {
    for (const pin of this.pins) pin.reset();
    this.ball.reset();
    this.ball.setActive(false);
    this.counter.reset();
    this.phase = 'ready';
    this.notify();
  }

  advance(frameSeconds: number): number {
    return this.world.advance(frameSeconds);
  }

  dispose(): void {
    for (const off of this.offs.splice(0)) off();
    this.listeners.clear();
    this.world.dispose();
  }

  private notify(): void {
    for (const cb of [...this.listeners]) cb();
  }
}

export async function createKnockdownGame(): Promise<KnockdownGame> {
  const world = await createWorld();
  world.addBody({
    id: 'lane',
    type: 'fixed',
    shape: { type: 'box', halfExtents: LANE_HALF },
    position: LANE_POS,
    friction: 0.2,
    restitution: 0.1,
  });
  world.addBody({
    id: 'floor',
    type: 'fixed',
    shape: { type: 'box', halfExtents: FLOOR_HALF },
    position: FLOOR_POS,
    friction: 0.8,
    restitution: 0.1,
  });
  world.addBody({
    id: 'backstop',
    type: 'fixed',
    shape: { type: 'box', halfExtents: BACKSTOP_HALF },
    position: BACKSTOP_POS,
    friction: 0.5,
    restitution: 0.1,
  });
  const spots = pinLayout();
  const pins = spots.map((s) =>
    world.addBody({
      id: s.id,
      type: 'dynamic',
      shape: { type: 'box', halfExtents: PIN_HALF },
      position: s.position,
      mass: PIN_MASS,
      friction: 0.4,
      restitution: 0.4,
      angularDamping: 0.1,
    }),
  );
  const ball = world.addBody({
    id: 'ball',
    type: 'dynamic',
    shape: { type: 'sphere', radius: BALL_RADIUS },
    position: BALL_START,
    mass: BALL_MASS,
    friction: 0.3,
    restitution: 0.2,
    reportContacts: true,
  });
  const pit = world.addZone({ id: 'pit', position: PIT_ZONE_POS, halfExtents: PIT_ZONE_HALF });
  return new KnockdownGame(world, ball, pins, pit, spots);
}
