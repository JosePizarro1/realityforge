import { createWorld, type Body, type World, type Zone } from '@realityforge/core';

export const BALL_RADIUS = 0.12;

export interface DropScene {
  world: World;
  ball: Body;
  zone: Zone;
}

/** A floor, a ball held 2 m up, and a landing zone just above the floor. Public core API only. */
export async function createDropScene(): Promise<DropScene> {
  const world = await createWorld(); // default gravity, fixed 1/60 s step
  world.addBody({
    id: 'floor',
    type: 'fixed',
    shape: { type: 'box', halfExtents: { x: 3, y: 0.1, z: 3 } },
    position: { x: 0, y: -0.1, z: 0 },
    restitution: 0.4,
  });
  const ball = world.addBody({
    id: 'ball',
    type: 'dynamic',
    shape: { type: 'sphere', radius: BALL_RADIUS }, // the collider; the GLB is only the look
    position: { x: 0, y: 2, z: 0 },
    mass: 0.6,
    restitution: 0.4,
  });
  // A sensor: reports the arrival and never stops the ball.
  const zone = world.addZone({ id: 'landing', position: { x: 0, y: 0.15, z: 0 }, halfExtents: { x: 0.5, y: 0.15, z: 0.5 } });
  return { world, ball, zone };
}
