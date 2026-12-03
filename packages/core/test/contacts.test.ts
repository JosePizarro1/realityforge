import { describe, expect, it } from 'vitest';
import { createWorld, type ContactEvent } from '../src/index.js';

const FRAME = 1 / 60;

/** A floor and a non-bouncing box dropped onto it. `report` controls the opt-in. */
async function dropOnFloor(report: { box?: boolean; floor?: boolean }) {
  const world = await createWorld();
  const floor = world.addBody({
    id: 'floor',
    type: 'fixed',
    shape: { type: 'box', halfExtents: { x: 5, y: 0.5, z: 5 } },
    position: { x: 0, y: -0.5, z: 0 },
    restitution: 0,
    reportContacts: report.floor,
  });
  const box = world.addBody({
    id: 'box',
    type: 'dynamic',
    shape: { type: 'box', halfExtents: { x: 0.2, y: 0.2, z: 0.2 } },
    position: { x: 0, y: 1, z: 0 },
    restitution: 0,
    reportContacts: report.box,
  });
  return { world, floor, box };
}

function record(target: { on: (e: 'contact:start' | 'contact:end', fn: (e: ContactEvent) => void) => unknown }) {
  const log: string[] = [];
  target.on('contact:start', (e) => log.push(`start:${e.bodyA}>${e.bodyB}`));
  target.on('contact:end', (e) => log.push(`end:${e.bodyA}>${e.bodyB}`));
  return log;
}

function run(world: { advance: (dt: number) => number }, seconds: number) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) world.advance(FRAME);
}

describe('K1 contact events', () => {
  it('K1.2 a resting touch starts once and ends once when the body leaves', async () => {
    const { world, box } = await dropOnFloor({ box: true });
    const log = record(world);
    run(world, 2); // falls and rests on the floor for well over a second
    expect(log).toEqual(['start:floor>box']);
    box.setLinearVelocity({ x: 0, y: 8, z: 0 });
    run(world, 0.3);
    expect(log).toEqual(['start:floor>box', 'end:floor>box']);
  });

  it('K1.2 the event carries the simulated time of the step', async () => {
    const { world } = await dropOnFloor({ box: true });
    const times: number[] = [];
    world.on('contact:start', (e) => times.push(e.time));
    run(world, 2);
    expect(times).toHaveLength(1);
    // Free fall of 0.8 m takes about 0.4 s.
    expect(times[0]).toBeGreaterThan(0.3);
    expect(times[0]).toBeLessThan(0.5);
    expect(Number.isInteger(Math.round(times[0]! / world.fixedTimeStep))).toBe(true);
  });

  it('K1.3 each body receives the event with itself as bodyA', async () => {
    const { world, floor, box } = await dropOnFloor({ box: true });
    const onBox = record(box);
    const onFloor = record(floor);
    run(world, 2);
    box.setLinearVelocity({ x: 0, y: 8, z: 0 });
    run(world, 0.3);
    expect(onBox).toEqual(['start:box>floor', 'end:box>floor']);
    expect(onFloor).toEqual(['start:floor>box', 'end:floor>box']);
  });

  it('K1.1 a pair is reported when only the other body opted in', async () => {
    const { world, box } = await dropOnFloor({ floor: true });
    const log = record(box);
    run(world, 2);
    expect(log).toEqual(['start:box>floor']);
  });

  it('K1.2 every separate touch is a separate start/end pair', async () => {
    const world = await createWorld();
    world.addBody({
      id: 'floor',
      type: 'fixed',
      shape: { type: 'box', halfExtents: { x: 5, y: 0.5, z: 5 } },
      position: { x: 0, y: -0.5, z: 0 },
      restitution: 0.9,
    });
    world.addBody({
      id: 'ball',
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      position: { x: 0, y: 2, z: 0 },
      restitution: 0.9,
      reportContacts: true,
    });
    let starts = 0;
    let ends = 0;
    world.on('contact:start', () => starts++);
    world.on('contact:end', () => ends++);
    run(world, 2.5);
    // It bounces several times; starts and ends alternate, so the counts differ by at most 1.
    expect(starts).toBeGreaterThanOrEqual(2);
    expect(starts - ends).toBeGreaterThanOrEqual(0);
    expect(starts - ends).toBeLessThanOrEqual(1);
  });

  it('K1.4 bodies that did not opt in emit no contact events', async () => {
    const { world, floor, box } = await dropOnFloor({});
    const logs = [record(world), record(floor), record(box)];
    run(world, 2);
    box.setLinearVelocity({ x: 0, y: 8, z: 0 });
    run(world, 0.3);
    for (const log of logs) expect(log).toEqual([]);
  });

  it('K1.5 a reporting body crossing a zone produces zone events only', async () => {
    const world = await createWorld();
    const ball = world.addBody({
      id: 'ball',
      type: 'dynamic',
      shape: { type: 'sphere', radius: 0.1 },
      position: { x: 0, y: 3, z: 0 },
      reportContacts: true,
    });
    world.addZone({ id: 'z', position: { x: 0, y: 1.5, z: 0 }, halfExtents: { x: 1, y: 0.25, z: 1 } });
    const worldContacts = record(world);
    const ballContacts = record(ball);
    const zoneLog: string[] = [];
    world.on('zone:enter', (e) => zoneLog.push(`enter:${e.zoneId}`));
    world.on('zone:exit', (e) => zoneLog.push(`exit:${e.zoneId}`));
    run(world, 1.5);
    expect(zoneLog).toEqual(['enter:z', 'exit:z']);
    expect(worldContacts).toEqual([]);
    expect(ballContacts).toEqual([]);
  });

  it('K1.7 a removed body emits nothing, not even a late contact:end', async () => {
    const { world, box } = await dropOnFloor({ box: true });
    const log = record(world);
    run(world, 2);
    expect(log).toEqual(['start:floor>box']);
    box.remove();
    run(world, 1);
    expect(log).toEqual(['start:floor>box']);
  });

  it('K1.7 a body removed before touching never reports', async () => {
    const { world, box } = await dropOnFloor({ box: true });
    const log = record(world);
    box.remove();
    run(world, 2);
    expect(log).toEqual([]);
  });

  it('K1.6 unsubscribe stops world and body notifications', async () => {
    const { world, box } = await dropOnFloor({ box: true });
    let worldCount = 0;
    let bodyCount = 0;
    const offWorld = world.on('contact:start', () => worldCount++);
    const offBody = box.on('contact:start', () => bodyCount++);
    offWorld();
    offBody();
    run(world, 2);
    expect(worldCount).toBe(0);
    expect(bodyCount).toBe(0);
  });

  it('K1.6 remove() clears contact subscriptions and dispose() clears world ones', async () => {
    const { world, floor, box } = await dropOnFloor({ box: true });
    box.on('contact:start', () => {});
    box.on('contact:end', () => {});
    floor.on('contact:start', () => {});
    world.on('contact:start', () => {});
    world.on('contact:end', () => {});
    expect(box.listenerCount).toBe(2);
    box.remove();
    expect(box.listenerCount).toBe(0);
    expect(() => box.on('contact:start', () => {})).toThrow();
    expect(world.listenerCount).toBe(2);
    world.dispose();
    expect(world.listenerCount).toBe(0);
    expect(floor.listenerCount).toBe(0);
  });
});
