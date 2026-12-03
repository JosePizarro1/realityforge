import { describe, expect, it } from 'vitest';
import { RampLab } from '../src/lab.js';
import { compareRuns } from '../src/results.js';

const FRAME = 1 / 60;

function run(lab: RampLab, seconds: number) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) lab.advance(FRAME);
}

async function timedRun(tiltDeg: number, friction = 0.5): Promise<number> {
  const lab = await RampLab.create();
  lab.setConfig({ tiltDeg, friction });
  lab.start();
  run(lab, 20);
  expect(lab.status).toBe('finished');
  return lab.current!.timeSeconds;
}

describe('R5.2 goal detection', () => {
  it('ball rolls to the goal and the timer stops exactly once', async () => {
    const lab = await RampLab.create();
    let finishes = 0;
    lab.onFinish(() => finishes++);
    expect(lab.start()).toBe(true);
    run(lab, 3);
    const mid = lab.status;
    run(lab, 15); // ball keeps rolling and bouncing around the goal area
    expect(mid === 'running' || mid === 'finished').toBe(true);
    expect(lab.status).toBe('finished');
    expect(finishes).toBe(1);
    const t = lab.current!.timeSeconds;
    expect(t).toBeGreaterThan(0.5);
    expect(t).toBeLessThan(10);
    run(lab, 5);
    expect(lab.elapsed).toBe(t); // frozen
    expect(lab.current!.timeSeconds).toBe(t);
  });

  it('the ball waits and the timer stays at zero before Start', async () => {
    const lab = await RampLab.create();
    const y0 = lab.ball.position.y;
    run(lab, 2);
    expect(lab.ball.position.y).toBeCloseTo(y0, 5);
    expect(lab.elapsed).toBe(0);
    expect(lab.status).toBe('ready');
  });

  it('times out when the goal is never reached', async () => {
    const lab = await RampLab.create({ timeoutSeconds: 0.5 });
    lab.start();
    run(lab, 2);
    expect(lab.status).toBe('timeout');
    expect(lab.current).toBeUndefined();
  });
});

describe('R5.3 tilt and friction', () => {
  it('a steeper ramp gives a shorter time', async () => {
    const slow = await timedRun(10);
    const fast = await timedRun(30);
    expect(fast).toBeLessThan(slow);
  });

  it('friction changes the time (low friction slides instead of rolling)', async () => {
    const grippy = await timedRun(20, 0.8);
    const slippery = await timedRun(20, 0.0);
    expect(slippery).not.toBeCloseTo(grippy, 2);
  });

  it('changes made during a run apply to the next run only', async () => {
    const lab = await RampLab.create();
    lab.start();
    run(lab, 0.3);
    const before = lab.ramp.rotation;
    lab.setConfig({ tiltDeg: 35, friction: 0.1 });
    expect(lab.status).toBe('running');
    expect(lab.applied).toEqual({ tiltDeg: 20, friction: 0.5 });
    expect(lab.ramp.rotation).toEqual(before);
    run(lab, 15);
    expect(lab.current!.config).toEqual({ tiltDeg: 20, friction: 0.5 });

    lab.reset();
    expect(lab.applied).toEqual({ tiltDeg: 35, friction: 0.1 });
    expect(lab.ball.collider.friction()).toBeCloseTo(0.1);
    expect(lab.ramp.collider.friction()).toBeCloseTo(0.1);
  });
});

describe('R5.4 / R5.5 previous result and reset', () => {
  it('keeps the previous run and compares both', async () => {
    const lab = await RampLab.create();
    lab.start();
    run(lab, 20);
    const first = lab.current!;
    expect(lab.previous).toBeUndefined();
    expect(lab.comparison).toBeUndefined();

    lab.setConfig({ tiltDeg: 35 });
    lab.start();
    run(lab, 20);
    expect(lab.previous).toEqual(first);
    expect(lab.current!.config.tiltDeg).toBe(35);
    expect(lab.comparison!.faster).toBe('current');
    expect(lab.comparison!.deltaSeconds).toBeLessThan(0);
  });

  it('reset repeats the experiment from the same position with the same result', async () => {
    const lab = await RampLab.create();
    const start = lab.ball.position;
    lab.start();
    run(lab, 20);
    const first = lab.current!.timeSeconds;

    lab.reset();
    expect(lab.status).toBe('ready');
    expect(lab.elapsed).toBe(0);
    expect(lab.ball.position).toEqual(start);
    lab.start();
    run(lab, 20);
    expect(lab.current!.timeSeconds).toBeCloseTo(first, 6);
    expect(lab.comparison!.faster).toBe('same');
  });

  it('cannot start twice', async () => {
    const lab = await RampLab.create();
    expect(lab.start()).toBe(true);
    expect(lab.start()).toBe(false);
  });
});

describe('compareRuns', () => {
  const cfg = { tiltDeg: 20, friction: 0.5 };
  it('reports faster, slower and same', () => {
    expect(compareRuns({ config: cfg, timeSeconds: 2 }, { config: cfg, timeSeconds: 1.5 }).faster).toBe('current');
    expect(compareRuns({ config: cfg, timeSeconds: 1.5 }, { config: cfg, timeSeconds: 2 }).faster).toBe('previous');
    expect(compareRuns({ config: cfg, timeSeconds: 2 }, { config: cfg, timeSeconds: 2 }).faster).toBe('same');
  });
});
