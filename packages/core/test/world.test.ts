import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/index.js';

const FRAME = 1 / 60;

async function worldWithFloor() {
  const world = await createWorld();
  world.addBody({
    id: 'floor',
    type: 'fixed',
    shape: { type: 'box', halfExtents: { x: 10, y: 0.5, z: 10 } },
    position: { x: 0, y: -0.5, z: 0 },
    restitution: 0.8,
    friction: 0.5,
  });
  return world;
}

describe('R1 bodies and bounce', () => {
  it('ball falls, hits the floor and bounces up with less energy', async () => {
    const world = await worldWithFloor();
    const ball = world.addBody({
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.12 },
      position: { x: 0, y: 3, z: 0 },
      restitution: 0.8,
      mass: 0.6,
    });
    let hitFloor = false;
    let bouncedUp = false;
    let peakAfterBounce = 0;
    for (let i = 0; i < 60 * 4; i++) {
      const before = ball.linearVelocity.y;
      world.advance(FRAME);
      const after = ball.linearVelocity.y;
      if (!hitFloor && before < -1 && after > 0) {
        hitFloor = true;
        bouncedUp = true;
      }
      if (hitFloor) peakAfterBounce = Math.max(peakAfterBounce, ball.position.y);
    }
    expect(hitFloor).toBe(true);
    expect(bouncedUp).toBe(true);
    expect(peakAfterBounce).toBeGreaterThan(0.5);
    expect(peakAfterBounce).toBeLessThan(3);
    expect(ball.position.y).toBeGreaterThanOrEqual(0.1);
  });

  it('applies friction and restitution per body', async () => {
    const world = await createWorld();
    const a = world.addBody({
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      friction: 0.1,
      restitution: 0.9,
    });
    const b = world.addBody({
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      friction: 0.8,
      restitution: 0.2,
    });
    expect(a.collider.friction()).toBeCloseTo(0.1);
    expect(a.collider.restitution()).toBeCloseTo(0.9);
    expect(b.collider.friction()).toBeCloseTo(0.8);
    expect(b.collider.restitution()).toBeCloseTo(0.2);
  });

  it('uses configurable gravity', async () => {
    const world = await createWorld({ gravity: { x: 0, y: -1.62, z: 0 } });
    const ball = world.addBody({ type: 'dynamic', shape: { type: 'sphere', radius: 0.1 } });
    for (let i = 0; i < 60; i++) world.advance(FRAME);
    expect(ball.linearVelocity.y).toBeCloseTo(-1.62, 1);
  });

  it('impulse changes velocity by impulse / mass', async () => {
    const world = await createWorld({ gravity: { x: 0, y: 0, z: 0 } });
    const ball = world.addBody({ type: 'dynamic', shape: { type: 'sphere', radius: 0.1 }, mass: 2 });
    ball.applyImpulse({ x: 4, y: 0, z: -2 });
    expect(ball.linearVelocity.x).toBeCloseTo(2);
    expect(ball.linearVelocity.z).toBeCloseTo(-1);
  });

  it('impulse works on a body that was held inactive for many steps (regression)', async () => {
    const world = await createWorld({ gravity: { x: 0, y: 0, z: 0 } });
    const ball = world.addBody({ type: 'dynamic', shape: { type: 'sphere', radius: 0.1 }, mass: 1 });
    ball.setActive(false);
    for (let i = 0; i < 120; i++) world.advance(FRAME);
    ball.setActive(true);
    ball.applyImpulse({ x: 3, y: 0, z: 0 });
    expect(ball.linearVelocity.x).toBeCloseTo(3);
    for (let i = 0; i < 60; i++) world.advance(FRAME);
    expect(ball.position.x).toBeGreaterThan(2.5);
  });

  it('reset restores pose and zeroes velocity', async () => {
    const world = await createWorld();
    const ball = world.addBody({
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      position: { x: 1, y: 5, z: 2 },
    });
    ball.applyImpulse({ x: 3, y: 3, z: 3 });
    for (let i = 0; i < 30; i++) world.advance(FRAME);
    ball.reset();
    expect(ball.position).toEqual({ x: 1, y: 5, z: 2 });
    expect(ball.linearVelocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(ball.previousPosition).toEqual({ x: 1, y: 5, z: 2 });
  });

  it('inactive body stays in place until activated', async () => {
    const world = await createWorld();
    const ball = world.addBody({
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      position: { x: 0, y: 2, z: 0 },
    });
    ball.setActive(false);
    for (let i = 0; i < 30; i++) world.advance(FRAME);
    expect(ball.position.y).toBeCloseTo(2);
    ball.setActive(true);
    for (let i = 0; i < 30; i++) world.advance(FRAME);
    expect(ball.position.y).toBeLessThan(1.9);
  });

  it('getBody finds a live body and returns undefined once it is removed', async () => {
    const world = await createWorld();
    const body = world.addBody({ id: 'crate', type: 'fixed', shape: { type: 'sphere', radius: 1 } });
    expect(world.getBody('crate')).toBe(body);
    body.remove();
    expect(world.getBody('crate')).toBeUndefined();
  });

  it('rejects duplicate ids', async () => {
    const world = await createWorld();
    world.addBody({ id: 'x', type: 'fixed', shape: { type: 'sphere', radius: 1 } });
    expect(() => world.addBody({ id: 'x', type: 'fixed', shape: { type: 'sphere', radius: 1 } })).toThrow();
  });
});

describe('R1.5 fixed step', () => {
  async function run(frames: number, frameDt: number) {
    const world = await worldWithFloor();
    const ball = world.addBody({
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.12 },
      position: { x: 0, y: 2, z: 0 },
      restitution: 0.7,
    });
    ball.applyImpulse({ x: 1, y: 2, z: 0 });
    let steps = 0;
    for (let i = 0; i < frames; i++) steps += world.advance(frameDt);
    return { steps, pos: ball.position, time: world.time };
  }

  it('same simulated time gives the same result for different frame rates', async () => {
    const at60 = await run(120, 1 / 60);
    const at30 = await run(60, 1 / 30);
    const at120 = await run(240, 1 / 120);
    expect(at60.steps).toBe(120);
    expect(at30.steps).toBe(120);
    expect(at120.steps).toBe(120);
    expect(at30.pos).toEqual(at60.pos);
    expect(at120.pos).toEqual(at60.pos);
  });

  it('caps catch-up steps after a long frame', async () => {
    const world = await createWorld({ maxStepsPerAdvance: 5 });
    expect(world.advance(10)).toBe(5);
    expect(world.advance(0)).toBe(0);
  });
});

describe('R2 zones and events', () => {
  async function fallThroughZone() {
    const world = await createWorld();
    const ball = world.addBody({
      id: 'ball',
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      position: { x: 0, y: 3, z: 0 },
    });
    const zone = world.addZone({
      id: 'z',
      position: { x: 0, y: 1.5, z: 0 },
      halfExtents: { x: 1, y: 0.25, z: 1 },
    });
    return { world, ball, zone };
  }

  it('emits enter and exit without stopping the body', async () => {
    const { world, ball, zone } = await fallThroughZone();
    const log: string[] = [];
    zone.on('enter', (e) => log.push(`enter:${e.bodyId}`));
    zone.on('exit', (e) => log.push(`exit:${e.bodyId}`));
    let minVy = 0;
    for (let i = 0; i < 90; i++) {
      world.advance(FRAME);
      minVy = Math.min(minVy, ball.linearVelocity.y);
    }
    expect(log).toEqual(['enter:ball', 'exit:ball']);
    // Free fall for 1.5 s keeps accelerating; a blocking zone would have zeroed it.
    expect(ball.linearVelocity.y).toBeCloseTo(minVy, 5);
    expect(ball.position.y).toBeLessThan(1.0);
  });

  it('world-level and body-level subscriptions receive the same event', async () => {
    const { world, ball } = await fallThroughZone();
    const worldEvents: string[] = [];
    const bodyEvents: string[] = [];
    world.on('zone:enter', (e) => worldEvents.push(e.zoneId));
    ball.on('zone:enter', (e) => bodyEvents.push(e.zoneId));
    for (let i = 0; i < 90; i++) world.advance(FRAME);
    expect(worldEvents).toEqual(['z']);
    expect(bodyEvents).toEqual(['z']);
  });

  it('step event reports previous and current positions', async () => {
    const { world, ball } = await fallThroughZone();
    const seen: Array<[number, number]> = [];
    world.on('step', () => seen.push([ball.previousPosition.y, ball.position.y]));
    for (let i = 0; i < 10; i++) world.advance(FRAME);
    expect(seen).toHaveLength(10);
    for (const [prev, cur] of seen) expect(cur).toBeLessThan(prev);
  });

  it('unsubscribe stops notifications', async () => {
    const { world } = await fallThroughZone();
    let count = 0;
    const off = world.on('step', () => count++);
    world.advance(FRAME);
    off();
    world.advance(FRAME);
    expect(count).toBe(1);
  });
});

describe('R1.7 removal and cleanup', () => {
  it('remove() deletes the body and clears its subscriptions', async () => {
    const world = await createWorld();
    const ball = world.addBody({ id: 'b', type: 'dynamic', shape: { type: 'sphere', radius: 0.1 } });
    ball.on('zone:enter', () => {});
    ball.on('zone:exit', () => {});
    expect(ball.listenerCount).toBe(2);
    ball.remove();
    expect(ball.isRemoved).toBe(true);
    expect(ball.listenerCount).toBe(0);
    expect(world.bodyCount).toBe(0);
    expect(() => ball.applyImpulse({ x: 1, y: 0, z: 0 })).toThrow();
    expect(() => ball.on('zone:enter', () => {})).toThrow();
    ball.remove(); // idempotent
  });

  it('removed body no longer triggers zone events', async () => {
    const world = await createWorld();
    const ball = world.addBody({
      id: 'b',
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      position: { x: 0, y: 2, z: 0 },
    });
    world.addZone({ id: 'z', position: { x: 0, y: 1, z: 0 }, halfExtents: { x: 1, y: 0.2, z: 1 } });
    let count = 0;
    world.on('zone:enter', () => count++);
    ball.remove();
    for (let i = 0; i < 90; i++) world.advance(FRAME);
    expect(count).toBe(0);
  });

  it('zone.remove() clears subscriptions and dispose() clears everything', async () => {
    const world = await createWorld();
    const zone = world.addZone({ id: 'z', position: { x: 0, y: 0, z: 0 }, halfExtents: { x: 1, y: 1, z: 1 } });
    zone.on('enter', () => {});
    world.on('step', () => {});
    zone.remove();
    expect(zone.listenerCount).toBe(0);
    expect(world.zoneCount).toBe(0);
    world.dispose();
    expect(world.listenerCount).toBe(0);
    expect(world.advance(1)).toBe(0);
  });
});
