import { describe, expect, it } from 'vitest';
import { quatFromAxisAngle } from '@realityforge/core';
import { PinCounter, tiltDegrees } from '../src/pinCounter.js';

const deg = (d: number) => (d * Math.PI) / 180;
const tilted = (d: number, axis = { x: 1, y: 0, z: 0 }) => quatFromAxisAngle(axis, deg(d));
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };
const PINS = ['pin-1', 'pin-2', 'pin-3'];

function rolling() {
  const c = new PinCounter(PINS);
  c.startRoll();
  return c;
}

describe('tiltDegrees', () => {
  it('measures the angle from upright around any horizontal axis', () => {
    expect(tiltDegrees(UPRIGHT)).toBeCloseTo(0);
    expect(tiltDegrees(tilted(30))).toBeCloseTo(30);
    expect(tiltDegrees(tilted(90, { x: 0, y: 0, z: 1 }))).toBeCloseTo(90);
    expect(tiltDegrees(tilted(180))).toBeCloseTo(180);
  });

  it('ignores spin around the vertical axis', () => {
    expect(tiltDegrees(tilted(120, { x: 0, y: 1, z: 0 }))).toBeCloseTo(0);
  });
});

describe('K4 PinCounter', () => {
  it('K4.1 counts a pin tilted more than 45 degrees, not one below', () => {
    const c = rolling();
    expect(c.observeTilt('pin-1', tilted(44.9))).toBe(false);
    expect(c.observeTilt('pin-2', tilted(10, { x: 0, y: 0, z: 1 }))).toBe(false);
    expect(c.observeTilt('pin-3', tilted(46))).toBe(true);
    expect(c.count).toBe(1);
    expect([...c.knocked]).toEqual(['pin-3']);
  });

  it('K4.2 counts a pin that enters the pit even if upright', () => {
    const c = rolling();
    expect(c.enterPit('pin-2')).toBe(true);
    expect(c.count).toBe(1);
  });

  it('K4.3 a pin counts once, whichever rule fires and however often', () => {
    const c = rolling();
    expect(c.observeTilt('pin-1', tilted(80))).toBe(true);
    expect(c.observeTilt('pin-1', tilted(90))).toBe(false);
    expect(c.enterPit('pin-1')).toBe(false);
    expect(c.observeTilt('pin-1', UPRIGHT)).toBe(false); // bouncing back upright does not uncount
    expect(c.count).toBe(1);
    expect(c.enterPit('pin-2')).toBe(true);
    expect(c.observeTilt('pin-2', tilted(90))).toBe(false);
    expect(c.count).toBe(2);
  });

  it('ignores unknown ids and everything while not rolling', () => {
    const c = new PinCounter(PINS);
    expect(c.observeTilt('pin-1', tilted(90))).toBe(false);
    expect(c.enterPit('pin-1')).toBe(false);
    expect(c.recordBallContact('pin-1')).toBe(false);
    c.startRoll();
    expect(c.enterPit('ball')).toBe(false);
    expect(c.observeTilt('lane', tilted(90))).toBe(false);
    expect(c.count).toBe(0);
  });

  it('K4.5 keeps the first pin hit and ignores non-pins and later hits', () => {
    const c = rolling();
    expect(c.recordBallContact('lane')).toBe(false);
    expect(c.firstHit).toBeNull();
    expect(c.recordBallContact('pin-1')).toBe(true);
    expect(c.recordBallContact('pin-3')).toBe(false);
    expect(c.firstHit).toBe('pin-1');
  });

  it('startRoll clears the previous roll; endRoll keeps it readable but frozen', () => {
    const c = rolling();
    c.enterPit('pin-1');
    c.recordBallContact('pin-1');
    c.endRoll();
    expect(c.enterPit('pin-2')).toBe(false);
    expect(c.count).toBe(1);
    expect(c.firstHit).toBe('pin-1');
    c.startRoll();
    expect(c.count).toBe(0);
    expect(c.firstHit).toBeNull();
    expect(c.enterPit('pin-1')).toBe(true);
  });

  it('reset clears everything and stops counting', () => {
    const c = rolling();
    c.enterPit('pin-1');
    c.reset();
    expect(c.rolling).toBe(false);
    expect(c.count).toBe(0);
    expect(c.enterPit('pin-1')).toBe(false);
  });

  it('honors a custom tilt threshold', () => {
    const c = new PinCounter(PINS, { maxTiltDeg: 20 });
    c.startRoll();
    expect(c.observeTilt('pin-1', tilted(25))).toBe(true);
  });
});
