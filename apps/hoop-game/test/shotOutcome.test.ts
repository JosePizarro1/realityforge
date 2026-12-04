import { describe, expect, it } from 'vitest';
import { ShotOutcome } from '../src/shotOutcome.js';
import { DEFAULT_AIM, createHoopGame } from '../src/game.js';

describe('ShotOutcome (pure)', () => {
  it('a basket resolves the shot as a score once', () => {
    const o = new ShotOutcome(3);
    o.launch(0);
    expect(o.pending).toBe(true);
    expect(o.score(1.2)).toBe('score');
    expect(o.score(1.3)).toBeNull();
    expect(o.tick(10)).toBeNull();
    expect([o.shots, o.made, o.accuracy]).toEqual([1, 1, 1]);
  });

  it('no basket within the window resolves as a miss once', () => {
    const o = new ShotOutcome(3);
    o.launch(5);
    expect(o.tick(7.9)).toBeNull();
    expect(o.tick(8)).toBe('miss');
    expect(o.tick(9)).toBeNull();
    expect(o.score(9)).toBeNull();
    expect([o.shots, o.made, o.accuracy]).toEqual([1, 0, 0]);
  });

  it('abandoning a pending shot is a miss; abandoning a resolved one is nothing', () => {
    const o = new ShotOutcome(3);
    o.launch(0);
    expect(o.abandon()).toBe('miss');
    expect(o.abandon()).toBeNull();
    o.launch(1);
    o.score(2);
    expect(o.abandon()).toBeNull();
    expect([o.shots, o.made]).toEqual([2, 1]);
  });

  it('accuracy is null before any shot and newGame clears the counts', () => {
    const o = new ShotOutcome(3);
    expect(o.accuracy).toBeNull();
    o.launch(0);
    o.score(1);
    o.newGame();
    expect([o.shots, o.made, o.accuracy, o.pending]).toEqual([0, 0, null, false]);
  });
});

describe('HoopGame shot results (real physics)', () => {
  const FRAME = 1 / 60;
  const run = (game: Awaited<ReturnType<typeof createHoopGame>>, s: number) => {
    for (let i = 0; i < Math.round(s / FRAME); i++) game.advance(FRAME);
  };

  it('the default shot resolves as a score, with 1 shot and 1 point', async () => {
    const game = await createHoopGame();
    const results: string[] = [];
    game.onShot((r) => results.push(r));
    game.launch(DEFAULT_AIM);
    run(game, 6);
    expect(results).toEqual(['score']);
    expect([game.score, game.shots, game.made]).toEqual([1, 1, 1]);
  });

  it('a wide shot resolves as a miss after the window and cannot score later', async () => {
    const game = await createHoopGame();
    const results: string[] = [];
    game.onShot((r) => results.push(r));
    game.launch({ ...DEFAULT_AIM, yawDeg: 30 });
    run(game, 6);
    expect(results).toEqual(['miss']);
    expect([game.score, game.shots, game.made]).toEqual([0, 1, 0]);
  });

  it('reset while the ball is in the air counts a miss; new game clears shots', async () => {
    const game = await createHoopGame();
    const results: string[] = [];
    game.onShot((r) => results.push(r));
    game.launch(DEFAULT_AIM);
    run(game, 0.3);
    game.resetBall();
    expect(results).toEqual(['miss']);
    expect(game.shots).toBe(1);
    game.newGame();
    expect([game.score, game.shots, game.made]).toEqual([0, 0, 0]);
  });
});
