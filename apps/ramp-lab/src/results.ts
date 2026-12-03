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
