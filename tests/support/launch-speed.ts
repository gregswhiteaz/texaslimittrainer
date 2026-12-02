import { p95 } from './bot-speed';

// REQ-055.4 / REQ-053.1 repeat-launch timing (TASK-13.9): pure helpers for e2e/launch-speed.spec.ts.
export const LAUNCH_LIMIT_MS = 3000;
export const LAUNCH_SAMPLES = 200;

/** "Repeat launch (<label>): p95 <x.xx> ms over <n> launches (limit <limit> ms)" */
export function launchReport(label: string, timesMs: readonly number[], limitMs: number): string {
  return `Repeat launch (${label}): p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} launches (limit ${limitMs} ms)`;
}

/** ["Repeat launch (<label>): p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowLaunches(label: string, timesMs: readonly number[], limitMs: number): string[] {
  const value = p95(timesMs);
  return value > limitMs
    ? [`Repeat launch (${label}): p95 ${value.toFixed(2)} ms > ${limitMs} ms`]
    : [];
}
