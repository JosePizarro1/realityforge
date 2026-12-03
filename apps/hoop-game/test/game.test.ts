import { describe, expect, it } from 'vitest';
import { BALL_START, DEFAULT_AIM, HOOP, createHoopGame, type Aim } from '../src/game.js';

const FRAME = 1 / 60;

type Game = Awaited<ReturnType<typeof createHoopGame>>;

/** Speed needed to hit the hoop center at a given pitch, no drag (ballistic formula). */
function ballisticPower(pitchDeg: number, dist: number, dy: number): number {
  const th = (pitchDeg * Math.PI) / 180;
  const denom = 2 * Math.cos(th) ** 2 * (dist * Math.tan(th) - dy);
  return Math.sqrt((9.81 * dist * dist) / denom);
}

function perfectAim(): Aim {
  const dist = BALL_START.z - HOOP.center.z;
  const dy = HOOP.center.y - BALL_START.y;
  return { yawDeg: 0, pitchDeg: 50, power: ballisticPower(50, dist, dy) };
}

function simulate(game: Game, seconds: number) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) game.advance(FRAME);
}

function expectAtStart(game: Game) {
  const p = game.ball.position;
  expect(p.x).toBeCloseTo(BALL_START.x, 5);
  expect(p.y).toBeCloseTo(BALL_START.y, 5);
  expect(p.z).toBeCloseTo(BALL_START.z, 5);
}

describe('hoop game integration (real physics)', () => {
  it('ball waits at the start until launched', async () => {
    const game = await createHoopGame();
    simulate(game, 1);
    expectAtStart(game);
  });

  it('scores after the ball was held at the start for a while (as in the browser)', async () => {
    const game = await createHoopGame();
    simulate(game, 2);
    game.launch(DEFAULT_AIM);
    simulate(game, 8);
    expect(game.score).toBe(1);
  });

  it('a ballistic shot scores exactly one point, even with floor bounces afterwards', async () => {
    const game = await createHoopGame();
    const scores: number[] = [];
    game.onScore((s) => scores.push(s));
    expect(game.launch(perfectAim())).toBe(true);
    simulate(game, 8);
    expect(scores).toEqual([1]);
    expect(game.score).toBe(1);
  });

  it('the default aim scores with no configuration', async () => {
    const game = await createHoopGame();
    game.launch(DEFAULT_AIM);
    simulate(game, 8);
    expect(game.score).toBe(1);
  });

  it('a shot aimed far to the side scores nothing', async () => {
    const game = await createHoopGame();
    game.launch({ ...perfectAim(), yawDeg: 25 });
    simulate(game, 8);
    expect(game.score).toBe(0);
  });

  it('a weak shot falls short and scores nothing', async () => {
    const game = await createHoopGame();
    game.launch({ yawDeg: 0, pitchDeg: 30, power: 5 });
    simulate(game, 8);
    expect(game.score).toBe(0);
  });

  it('frame rate does not change the result', async () => {
    const results: number[] = [];
    for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
      const game = await createHoopGame();
      game.launch(perfectAim());
      for (let i = 0; i < Math.round(8 / dt); i++) game.advance(dt);
      results.push(game.score);
    }
    expect(results).toEqual([1, 1, 1]);
  });

  it('reset ball keeps the score and allows another shot; new game clears it', async () => {
    const game = await createHoopGame();
    game.launch(perfectAim());
    simulate(game, 8);
    expect(game.score).toBe(1);

    game.resetBall();
    expect(game.score).toBe(1);
    expectAtStart(game);
    expect(game.launch(perfectAim())).toBe(true);
    simulate(game, 8);
    expect(game.score).toBe(2);

    game.newGame();
    expect(game.score).toBe(0);
    expect(game.phase).toBe('ready');
  });

  it('cannot launch twice before resetting', async () => {
    const game = await createHoopGame();
    expect(game.launch(DEFAULT_AIM)).toBe(true);
    expect(game.launch(DEFAULT_AIM)).toBe(false);
  });
});
