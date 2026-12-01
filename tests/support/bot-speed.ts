import type { StyleName } from '../../src/bots/style';

// REQ-055.3 bot decision timing (TASK-6.13): pure helpers shared by e2e/bot-speed.spec.ts and its harness.
export const BOT_SPEED_STYLES: readonly StyleName[] = ['TAG', 'Calling station', 'Maniac', 'Rock'];
export const BOT_SPEED_SIZES: readonly number[] = [2, 6, 10];
export const BOT_SPEED_STREETS = ['preflop', 'flop', 'turn', 'river'] as const;
export type BotSpeedStreet = (typeof BOT_SPEED_STREETS)[number];
export const BOT_SPEED_SAMPLES = 200;
export const BOT_DECISION_LIMIT_MS = 100;

/** Cells in order size-major (2,6,10) × street; quota 17 for the first 8, 16 for the last 4 (sum 200). */
export function cellQuotas(): { size: number; street: BotSpeedStreet; quota: number }[] {
  const cells = BOT_SPEED_SIZES.flatMap((size) =>
    BOT_SPEED_STREETS.map((street) => ({ size, street })),
  );
  const base = Math.floor(BOT_SPEED_SAMPLES / cells.length);
  const extra = BOT_SPEED_SAMPLES % cells.length;
  return cells.map((cell, k) => ({ ...cell, quota: base + (k < extra ? 1 : 0) }));
}

/** Nearest-rank p95: sorted ascending, index ceil(0.95 n) - 1. RangeError on an empty list or a non-finite time. */
export function p95(timesMs: readonly number[]): number {
  if (timesMs.length === 0) throw new RangeError('p95 needs at least one time');
  if (!timesMs.every(Number.isFinite)) throw new RangeError('p95 needs finite times');
  const sorted = [...timesMs].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1] as number;
}

/** "<style>: p95 <x.xx> ms over <n> decisions (limit <limit> ms)" */
export function styleReport(style: StyleName, timesMs: readonly number[], limitMs: number): string {
  return `${style}: p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} decisions (limit ${limitMs} ms)`;
}

/** One line per style whose p95 > limitMs: "<style>: p95 <x.xx> ms > <limit> ms"; [] when every style is within. */
export function slowStyles(
  results: readonly { style: StyleName; timesMs: readonly number[] }[],
  limitMs: number,
): string[] {
  return results.flatMap(({ style, timesMs }) => {
    const value = p95(timesMs);
    return value > limitMs ? [`${style}: p95 ${value.toFixed(2)} ms > ${limitMs} ms`] : [];
  });
}

/** BOT_DECISION_LIMIT_MS, or env.BOT_DECISION_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function decisionLimitMs(env: Record<string, string | undefined> = {}): number {
  const raw = env.BOT_DECISION_LIMIT_MS;
  if (raw === undefined) return BOT_DECISION_LIMIT_MS;
  const value = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`BOT_DECISION_LIMIT_MS must be a positive number of ms, got "${raw}"`);
  }
  return value;
}
