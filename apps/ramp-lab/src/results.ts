export interface RunConfig {
  tiltDeg: number;
  friction: number;
}

export interface RunResult {
  config: RunConfig;
  /** Simulated seconds from release to goal. */
  timeSeconds: number;
}

export interface Comparison {
  /** current - previous, in seconds. Negative means the current run was faster. */
  deltaSeconds: number;
  faster: 'current' | 'previous' | 'same';
  message: string;
}

const EPS = 0.0005;

/** Comparison between two runs. Lab logic: it never belongs in the core. */
export function compareRuns(previous: RunResult, current: RunResult): Comparison {
  const delta = current.timeSeconds - previous.timeSeconds;
  if (Math.abs(delta) < EPS) {
    return { deltaSeconds: 0, faster: 'same', message: 'Same time as the previous run.' };
  }
  const faster = delta < 0 ? 'current' : 'previous';
  const amount = Math.abs(delta).toFixed(3);
  return {
    deltaSeconds: delta,
    faster,
    message:
      faster === 'current'
        ? `Current run is ${amount} s faster than the previous run.`
        : `Current run is ${amount} s slower than the previous run.`,
  };
}

export function describeConfig(c: RunConfig): string {
  return `tilt ${c.tiltDeg.toFixed(0)}°, friction ${c.friction.toFixed(2)}`;
}

export interface ChartRow {
  /** Tilt in degrees, plus friction when the shown runs use different frictions. */
  label: string;
  timeSeconds: number;
  /** Bar length relative to the slowest shown run (0 to 100). */
  widthPct: number;
  /** This run minus the run before it, or null for the first shown run. */
  deltaSeconds: number | null;
  deltaText: string;
  trend: 'faster' | 'slower' | 'same' | 'first';
  current: boolean;
  best: boolean;
}

/** Rows for the compact time chart: the last `max` runs, oldest first. Lab UI logic. */
export function chartRows(history: readonly RunResult[], max = 5): ChartRow[] {
  const shown = history.slice(-max);
  if (shown.length === 0) return [];
  const slowest = Math.max(...shown.map((r) => r.timeSeconds));
  const fastest = Math.min(...shown.map((r) => r.timeSeconds));
  const mixedFriction = new Set(shown.map((r) => r.config.friction.toFixed(2))).size > 1;
  return shown.map((r, i) => {
    const prev = i > 0 ? shown[i - 1]! : null;
    const delta = prev ? r.timeSeconds - prev.timeSeconds : null;
    const trend: ChartRow['trend'] =
      delta === null ? 'first' : Math.abs(delta) < EPS ? 'same' : delta < 0 ? 'faster' : 'slower';
    const deltaText =
      delta === null ? '' : trend === 'same' ? '±0.000 s' : `${delta < 0 ? '−' : '+'}${Math.abs(delta).toFixed(3)} s`;
    return {
      label: `${r.config.tiltDeg.toFixed(0)}°${mixedFriction ? ` μ${r.config.friction.toFixed(2)}` : ''}`,
      timeSeconds: r.timeSeconds,
      widthPct: slowest > 0 ? (r.timeSeconds / slowest) * 100 : 0,
      deltaSeconds: delta,
      deltaText,
      trend,
      current: i === shown.length - 1,
      best: r.timeSeconds === fastest,
    };
  });
}
