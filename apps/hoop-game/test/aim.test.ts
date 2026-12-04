import { describe, expect, it } from 'vitest';
import { AIM_LIMITS, dragToAim, isClick } from '../src/aim.js';
import { DEFAULT_AIM } from '../src/game.js';

describe('drag to aim', () => {
  it('no drag keeps the aim, so a click launches the default shot', () => {
    expect(dragToAim(DEFAULT_AIM, 0, 0)).toEqual(DEFAULT_AIM);
    expect(isClick(3, -4)).toBe(true);
    expect(isClick(6, 0)).toBe(false);
  });

  it('dragging up adds power, dragging right aims right, angle unchanged', () => {
    const a = dragToAim(DEFAULT_AIM, 60, -80);
    expect(a.yawDeg).toBe(5);
    expect(a.power).toBeCloseTo(11.3, 5);
    expect(a.pitchDeg).toBe(DEFAULT_AIM.pitchDeg);
    const b = dragToAim(DEFAULT_AIM, -24, 40);
    expect(b.yawDeg).toBe(-2);
    expect(b.power).toBeCloseTo(8.3, 5);
  });

  it('stays within the slider limits', () => {
    const far = dragToAim(DEFAULT_AIM, 5000, -5000);
    expect(far.yawDeg).toBe(AIM_LIMITS.yawDeg.max);
    expect(far.power).toBe(AIM_LIMITS.power.max);
    const low = dragToAim(DEFAULT_AIM, -5000, 5000);
    expect(low.yawDeg).toBe(AIM_LIMITS.yawDeg.min);
    expect(low.power).toBe(AIM_LIMITS.power.min);
  });
});
