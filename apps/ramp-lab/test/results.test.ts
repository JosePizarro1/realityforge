import { describe, expect, it } from 'vitest';
import { chartRows, type RunResult } from '../src/results.js';

const run = (tiltDeg: number, timeSeconds: number, friction = 0.5): RunResult => ({ config: { tiltDeg, friction }, timeSeconds });

describe('chartRows', () => {
  it('is empty with no runs', () => {
    expect(chartRows([])).toEqual([]);
  });

  it('labels tilt, scales bars to the slowest run, and gives the delta to the previous run', () => {
    const rows = chartRows([run(15, 2.667), run(30, 1.933)]);
    expect(rows.map((r) => r.label)).toEqual(['15°', '30°']);
    expect(rows[0]!.widthPct).toBeCloseTo(100);
    expect(rows[1]!.widthPct).toBeCloseTo((1.933 / 2.667) * 100, 3);
    expect(rows[0]!.deltaSeconds).toBeNull();
    expect(rows[1]!.deltaSeconds).toBeCloseTo(-0.734, 3);
    expect(rows[1]!.deltaText).toBe('−0.734 s');
    expect(rows[1]!.trend).toBe('faster');
    expect(rows.map((r) => r.current)).toEqual([false, true]);
    expect(rows.map((r) => r.best)).toEqual([false, true]);
  });

  it('marks slower and equal runs and keeps only the last `max` runs', () => {
    const rows = chartRows([run(10, 3), run(20, 2), run(25, 2.5), run(25, 2.5)], 3);
    expect(rows.map((r) => r.label)).toEqual(['20°', '25°', '25°']);
    expect(rows[1]!.trend).toBe('slower');
    expect(rows[1]!.deltaText).toBe('+0.500 s');
    expect(rows[2]!.trend).toBe('same');
    expect(rows[2]!.deltaText).toBe('±0.000 s');
  });

  it('shows friction when runs differ in friction', () => {
    const rows = chartRows([run(20, 2, 0.5), run(20, 2.2, 0.1)]);
    expect(rows.map((r) => r.label)).toEqual(['20° μ0.50', '20° μ0.10']);
  });
});
