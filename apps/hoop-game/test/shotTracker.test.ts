import { describe, expect, it } from 'vitest';
import { ShotTracker } from '../src/shotTracker.js';

const hoop = { center: { x: 0, y: 3, z: -2 }, innerRadius: 0.45 };
const R = 0.12;
const p = (x: number, y: number, z: number) => ({ x, y, z });

function tracker() {
  const t = new ShotTracker(hoop, R);
  t.launch();
  return t;
}

describe('R4.5 valid crossing', () => {
  it('center crossing downward inside the opening scores one point', () => {
    const t = tracker();
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('score');
    expect(t.score).toBe(1);
  });

  it('accepts a crossing at the edge of the usable radius (innerRadius - ballRadius)', () => {
    const t = tracker();
    expect(t.update(p(0.32, 3.05, -2), p(0.32, 2.95, -2))).toBe('score');
  });

  it('rejects a crossing where the ball would touch the rim', () => {
    const t = tracker();
    expect(t.update(p(0.4, 3.05, -2), p(0.4, 2.95, -2))).toBe('miss');
    expect(t.score).toBe(0);
  });

  it('detects a very fast crossing that skips over the plane in one step', () => {
    const t = tracker();
    expect(t.update(p(0, 4.5, -2), p(0, 1.5, -2))).toBe('score');
  });

  it('interpolates the horizontal position at the plane for diagonal falls', () => {
    const t = tracker();
    // Starts outside, but crosses the plane right above the center.
    expect(t.update(p(-1, 4, -2), p(1, 2, -2))).toBe('score');
    const t2 = tracker();
    // Ends inside the opening, but crossed the plane outside it.
    expect(t2.update(p(-1.5, 3.1, -2), p(0, 1, -2))).toBe('miss');
  });
});

describe('R4.6 no-score cases', () => {
  it('upward crossing through the opening scores nothing', () => {
    const t = tracker();
    expect(t.update(p(0, 2.9, -2), p(0, 3.1, -2))).toBe('upward');
    expect(t.score).toBe(0);
  });

  it('a downward cross after going up through the hoop does not score', () => {
    const t = tracker();
    t.update(p(0, 2.9, -2), p(0, 3.1, -2));
    expect(t.update(p(0, 3.1, -2), p(0, 2.9, -2))).toBe('none');
    expect(t.score).toBe(0);
  });

  it('the normal ascent outside the opening does not void a later valid shot', () => {
    const t = tracker();
    expect(t.update(p(0, 2.9, 3), p(0, 3.1, 3))).toBe('none');
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('score');
  });

  it('shot outside the hoop scores nothing', () => {
    const t = tracker();
    expect(t.update(p(2, 3.05, -2), p(2, 2.95, -2))).toBe('miss');
    expect(t.update(p(0, 3.05, -5), p(0, 2.95, -5))).toBe('miss');
    expect(t.score).toBe(0);
  });

  it('nothing counts before launch', () => {
    const t = new ShotTracker(hoop, R);
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('none');
    expect(t.score).toBe(0);
  });
});

describe('R4.7 single point per shot', () => {
  it('bounce after the basket (up through the hoop then down again) adds nothing', () => {
    const t = tracker();
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('score');
    t.update(p(0, 2.9, -2), p(0, 3.1, -2));
    expect(t.update(p(0, 3.1, -2), p(0, 2.9, -2))).toBe('none');
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('none');
    expect(t.score).toBe(1);
  });

  it('a new launch can score again', () => {
    const t = tracker();
    t.update(p(0, 3.05, -2), p(0, 2.95, -2));
    t.launch();
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('score');
    expect(t.score).toBe(2);
  });
});

describe('R4.8 reset and new game', () => {
  it('endShot keeps the score and newGame clears it', () => {
    const t = tracker();
    t.update(p(0, 3.05, -2), p(0, 2.95, -2));
    t.endShot();
    expect(t.score).toBe(1);
    expect(t.update(p(0, 3.05, -2), p(0, 2.95, -2))).toBe('none');
    t.newGame();
    expect(t.score).toBe(0);
  });
});
