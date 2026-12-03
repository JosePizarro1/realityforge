import { describe, expect, it } from 'vitest';
import {
  BALL_START,
  DEFAULT_AIM,
  YAW_RANGE,
  createKnockdownGame,
  pinLayout,
  type Aim,
  type KnockdownGame,
} from '../src/game.js';
import { tiltDegrees } from '../src/pinCounter.js';

const ROLL_SECONDS = 6;

function simulate(game: KnockdownGame, seconds: number, fps = 60) {
  const target = game.world.steps + Math.round(seconds / game.world.fixedTimeStep);
  while (game.world.steps < target) game.advance(1 / fps);
}

async function rollAndSettle(aim: Aim, fps = 60) {
  const game = await createKnockdownGame();
  simulate(game, 0.5, fps); // pins settle first, as in the browser
  expect(game.roll(aim)).toBe(true);
  simulate(game, ROLL_SECONDS, fps);
  return game;
}

/** Within 5 mm: resting pins sink about 1 mm into the lane (contact tolerance). */
function expectAllUprightAtStart(game: KnockdownGame) {
  const spots = pinLayout();
  game.pins.forEach((pin, i) => {
    const spot = spots[i]!;
    expect(pin.id).toBe(spot.id);
    expect(pin.position.x).toBeCloseTo(spot.position.x, 2);
    expect(pin.position.y).toBeCloseTo(spot.position.y, 2);
    expect(pin.position.z).toBeCloseTo(spot.position.z, 2);
    expect(tiltDegrees(pin.rotation)).toBeLessThan(1);
  });
}

describe('K2 layout', () => {
  it('builds 10 pins in the 1-2-3-4 triangle with the head pin nearest the bowler', () => {
    const spots = pinLayout();
    expect(spots.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const head = spots[0]!;
    for (const s of spots.slice(1)) expect(s.position.z).toBeLessThan(head.position.z);
    // Pin 7 is back-left and pin 10 back-right, seen from the bowler (bowler faces -z, right is +x).
    expect(spots[6]!.position.x).toBeLessThan(0);
    expect(spots[9]!.position.x).toBeGreaterThan(0);
    expect(spots[6]!.position.z).toBeCloseTo(spots[9]!.position.z);
  });

  it('pins stand still before the roll and nothing counts', async () => {
    const game = await createKnockdownGame();
    simulate(game, 2);
    expect(game.count).toBe(0);
    expectAllUprightAtStart(game);
    expect(game.ball.position.z).toBeCloseTo(BALL_START.z, 5);
  });
});

describe('K4 rolls with real physics', () => {
  it('a straight centered roll knocks down at least one pin and hits pin 1 first', async () => {
    const game = await rollAndSettle(DEFAULT_AIM);
    expect(game.count).toBeGreaterThanOrEqual(1);
    expect(game.firstHitNumber).toBe(1);
  });

  it('a roll aimed outside the lane knocks down nothing and hits no pin', async () => {
    for (const yawDeg of [YAW_RANGE, -YAW_RANGE]) {
      const game = await rollAndSettle({ yawDeg, power: DEFAULT_AIM.power });
      expect(game.count).toBe(0);
      expect(game.firstHitNumber).toBeNull();
    }
  });

  it('K4.3 a pin is never counted twice in the same roll', async () => {
    const game = await createKnockdownGame();
    const counted: string[] = [];
    let last = 0;
    game.onChange(() => {
      const ids = [...game.counter.knocked];
      counted.push(...ids.slice(last));
      last = ids.length;
    });
    game.roll({ yawDeg: 0, power: 10 });
    simulate(game, ROLL_SECONDS);
    expect(counted.length).toBe(game.count);
    expect(new Set(counted).size).toBe(counted.length);
    expect(game.count).toBeLessThanOrEqual(10);
    // The count only ever goes up during a roll, even as pins bounce and roll in the pit.
    const before = game.count;
    simulate(game, 3);
    expect(game.count).toBe(before);
  });

  it('K4.2 pins pushed into the pit count', async () => {
    const game = await createKnockdownGame();
    const pitted: string[] = [];
    game.pit.on('enter', (e) => e.bodyId.startsWith('pin-') && pitted.push(e.bodyId));
    game.roll({ yawDeg: 0, power: 10 });
    simulate(game, ROLL_SECONDS);
    expect(pitted.length).toBeGreaterThan(0);
    for (const id of pitted) expect(game.counter.knocked.has(id)).toBe(true);
  });

  it('K3.2 Roll only works once until the pins are reset', async () => {
    const game = await createKnockdownGame();
    expect(game.roll(DEFAULT_AIM)).toBe(true);
    expect(game.roll(DEFAULT_AIM)).toBe(false);
    game.resetPins();
    expect(game.roll(DEFAULT_AIM)).toBe(true);
  });
});

describe('K3.3 reset pins', () => {
  it('puts all 10 pins upright at their start positions, the ball back, and the count to 0', async () => {
    const game = await rollAndSettle({ yawDeg: 0, power: 10 });
    expect(game.count).toBeGreaterThan(0);
    game.resetPins();
    expect(game.count).toBe(0);
    expect(game.firstHitNumber).toBeNull();
    expect(game.phase).toBe('ready');
    expectAllUprightAtStart(game);
    for (const pin of game.pins) expect(Math.hypot(...Object.values(pin.linearVelocity))).toBe(0);
    expect(game.ball.position.x).toBeCloseTo(BALL_START.x, 5);
    expect(game.ball.position.y).toBeCloseTo(BALL_START.y, 5);
    expect(game.ball.position.z).toBeCloseTo(BALL_START.z, 5);
    // Still upright and uncounted after the world keeps running.
    simulate(game, 1);
    expect(game.count).toBe(0);
    expectAllUprightAtStart(game);
  });

  it('a second roll after reset counts from zero again', async () => {
    const game = await rollAndSettle(DEFAULT_AIM);
    const first = game.count;
    game.resetPins();
    game.roll(DEFAULT_AIM);
    simulate(game, ROLL_SECONDS);
    expect(game.count).toBeGreaterThanOrEqual(1);
    expect(game.count).toBeLessThanOrEqual(10);
    expect(first).toBeGreaterThanOrEqual(1);
  });
});

describe('K4.7 frame-rate independence', () => {
  it('same count, same pins and same first hit at 30, 60 and 144 fps', async () => {
    const aim: Aim = { yawDeg: 1, power: 8 };
    const runs = await Promise.all(
      [30, 60, 144].map(async (fps) => {
        const game = await rollAndSettle(aim, fps);
        return {
          steps: game.world.steps,
          count: game.count,
          knocked: [...game.counter.knocked].sort(),
          first: game.firstHitNumber,
          pins: game.pins.map((p) => p.position),
        };
      }),
    );
    const [at30, at60, at144] = runs;
    expect(at60!.count).toBeGreaterThan(0);
    for (const r of [at30!, at144!]) {
      expect(r.steps).toBe(at60!.steps);
      expect(r.count).toBe(at60!.count);
      expect(r.knocked).toEqual(at60!.knocked);
      expect(r.first).toBe(at60!.first);
      expect(r.pins).toEqual(at60!.pins);
    }
  });
});
