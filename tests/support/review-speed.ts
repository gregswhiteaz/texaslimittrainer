import { BOT_SPEED_SIZES, p95 } from './bot-speed';

// REQ-055.2 review panel timing (TASK-9.8): pure helpers for e2e/review-speed.spec.ts.
export const REVIEW_PANEL_LIMIT_MS = 1000;
/** A bot move may wait at most this long (ms) behind queued grade requests (AC#2). */
export const GRADE_QUEUE_LIMIT_MS = 400;
export const REVIEW_SAMPLES = 200;

/** REVIEW_PANEL_LIMIT_MS, or env.REVIEW_PANEL_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function reviewLimitMs(env: Record<string, string | undefined> = {}): number {
  const raw = env.REVIEW_PANEL_LIMIT_MS;
  if (raw === undefined) return REVIEW_PANEL_LIMIT_MS;
  const value = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`REVIEW_PANEL_LIMIT_MS must be a positive number of ms, got "${raw}"`);
  }
  return value;
}

/** [{size: 2, quota: 67}, {size: 6, quota: 67}, {size: 10, quota: 66}] (BOT_SPEED_SIZES, sum REVIEW_SAMPLES). */
export function reviewQuotas(): { size: number; quota: number }[] {
  const base = Math.floor(REVIEW_SAMPLES / BOT_SPEED_SIZES.length);
  const extra = REVIEW_SAMPLES % BOT_SPEED_SIZES.length;
  return BOT_SPEED_SIZES.map((size, k) => ({ size, quota: base + (k < extra ? 1 : 0) }));
}

/** "Review panel: p95 <x.xx> ms over <n> hands (limit <limit> ms)" */
export function reviewReport(timesMs: readonly number[], limitMs: number): string {
  return `Review panel: p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} hands (limit ${limitMs} ms)`;
}

/** ["Review panel: p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowReviews(timesMs: readonly number[], limitMs: number): string[] {
  const value = p95(timesMs);
  return value > limitMs ? [`Review panel: p95 ${value.toFixed(2)} ms > ${limitMs} ms`] : [];
}

/** One line per time > limitMs: "review panel <x.xx> ms > <limit> ms after hand <i>" (i = 0-based index). */
export function lateReviews(timesMs: readonly number[], limitMs: number): string[] {
  return timesMs.flatMap((time, i) =>
    time > limitMs ? [`review panel ${time.toFixed(2)} ms > ${limitMs} ms after hand ${i}`] : [],
  );
}

export interface RequestStamp {
  id: number;
  kind: string;
  postAt: number;
  replyAt: number | null;
}

/** For each request with kind 'bot', in input order: how long it waited (ms, ≥ 0) for grades with a lower id
 *  still unanswered when it was posted (A-10). A grade with replyAt null before a bot request throws. */
export function gradeQueueDelays(
  requests: readonly RequestStamp[],
): { id: number; delayMs: number }[] {
  const grades = requests.filter((r) => r.kind === 'grade');
  return requests
    .filter((r) => r.kind === 'bot')
    .map((bot) => {
      let delayMs = 0;
      for (const grade of grades) {
        if (grade.id >= bot.id) continue;
        if (grade.replyAt === null) throw new RangeError(`grade ${grade.id} has no reply`);
        delayMs = Math.max(delayMs, grade.replyAt - bot.postAt);
      }
      return { id: bot.id, delayMs };
    });
}

/** One line per bot delay > GRADE_QUEUE_LIMIT_MS: "bot request <id> waited <x.x> ms behind grades (limit 400 ms)". */
export function delayedBots(requests: readonly RequestStamp[]): string[] {
  return gradeQueueDelays(requests).flatMap(({ id, delayMs }) =>
    delayMs > GRADE_QUEUE_LIMIT_MS
      ? [
          `bot request ${id} waited ${delayMs.toFixed(1)} ms behind grades (limit ${GRADE_QUEUE_LIMIT_MS} ms)`,
        ]
      : [],
  );
}
