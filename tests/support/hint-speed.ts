import { p95 } from './bot-speed';

// REQ-055.1 / REQ-055.6 hint card timing (TASK-8.3): pure helpers for e2e/hint-speed.spec.ts.
export const HINT_CARD_LIMIT_MS = 1000;
/** Long tasks longer than this (ms) inside a hint window fail AC#2 (REQ-055.6). */
export const LONG_TASK_LIMIT_MS = 100;

/** HINT_CARD_LIMIT_MS, or env.HINT_CARD_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function hintLimitMs(env: Record<string, string | undefined> = {}): number {
  const raw = env.HINT_CARD_LIMIT_MS;
  if (raw === undefined) return HINT_CARD_LIMIT_MS;
  const value = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`HINT_CARD_LIMIT_MS must be a positive number of ms, got "${raw}"`);
  }
  return value;
}

/** "Hint card: p95 <x.xx> ms over <n> hints (limit <limit> ms)" */
export function hintReport(timesMs: readonly number[], limitMs: number): string {
  return `Hint card: p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} hints (limit ${limitMs} ms)`;
}

/** ["Hint card: p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowHints(timesMs: readonly number[], limitMs: number): string[] {
  const value = p95(timesMs);
  return value > limitMs ? [`Hint card: p95 ${value.toFixed(2)} ms > ${limitMs} ms`] : [];
}

/** Each task with duration > LONG_TASK_LIMIT_MS that overlaps a window (start < w.end && start + duration > w.start),
 *  as "long task <d.d> ms at <start.d> ms during hint <i>" (i = 0-based window index, first overlapping window). */
export function blockingTasks(
  tasks: readonly { start: number; duration: number }[],
  windows: readonly { start: number; end: number }[],
): string[] {
  return tasks.flatMap(({ start, duration }) => {
    if (duration <= LONG_TASK_LIMIT_MS) return [];
    const i = windows.findIndex((w) => start < w.end && start + duration > w.start);
    return i === -1
      ? []
      : [`long task ${duration.toFixed(1)} ms at ${start.toFixed(1)} ms during hint ${i}`];
  });
}
