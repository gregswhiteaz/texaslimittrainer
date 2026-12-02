import type { HandRecord } from '../../src/table/hand-record';
import { sessionReport, type SessionReport } from '../../src/table/session-report';
import { p95 } from './bot-speed';
import type { RequestStamp } from './review-speed';
import {
  scalePoolKey,
  scaleSessionRecord,
  type ScalePools,
  type ScaleSession,
} from './statistics-speed';

// REQ-053.1 (TASK-13.10): pure helpers for e2e/screen-scale.spec.ts, every screen with 100,000 stored hands.
export const SCREEN_SCALE_SESSIONS = 500;
export const SCREEN_SCALE_HANDS_PER_SESSION = 200;
export const SCALE_SAMPLES = 200;
/** No frame gap longer than this (ms) may overlap an advice window (REQ-055.6). */
export const FRAME_LIMIT_MS = 100;

const SIZES = [2, 6, 10] as const;
const PRESETS = ['Mixed', 'Tough', 'Soft'] as const;
const SCALE_START = Date.UTC(2026, 0, 1);
const SIX_HOURS_MS = 6 * 3600 * 1000;

/** The A-1 seed: 500 sessions × `handsPerSession`. Session s seats SIZES[s % 3] and starts 6 h after s - 1; it is a
 *  sit-and-go finishing 1 + (s % players) when s % 4 = 3, else cash with line-up PRESETS[floor(s / 3) % 3]. The last
 *  session is paused and always cash, so Home offers to resume it. RangeError unless handsPerSession is an
 *  integer ≥ 1. */
export function screenScaleLayout(
  handsPerSession: number = SCREEN_SCALE_HANDS_PER_SESSION,
): ScaleSession[] {
  if (!Number.isInteger(handsPerSession) || handsPerSession < 1) {
    throw new RangeError(`handsPerSession must be an integer ≥ 1, got ${handsPerSession}`);
  }
  return Array.from({ length: SCREEN_SCALE_SESSIONS }, (_, s): ScaleSession => {
    const players = SIZES[s % 3] as 2 | 6 | 10;
    const ended = s < SCREEN_SCALE_SESSIONS - 1;
    const base = {
      sessionId: s.toString(16).padStart(32, '0'),
      startedAt: new Date(SCALE_START + s * SIX_HOURS_MS),
      hands: handsPerSession,
      ended,
      players,
    };
    return ended && s % 4 === 3
      ? { ...base, gameType: 'sit-and-go', finishingPosition: 1 + (s % players) }
      : { ...base, gameType: 'cash', lineUp: PRESETS[Math.floor(s / 3) % 3] };
  });
}

/** The stored report of each ended session in `layout`, in order, over the hands seedScaleHands stores for it. */
export function scaleReports(layout: readonly ScaleSession[], pools: ScalePools): SessionReport[] {
  return layout
    .filter((s) => s.ended)
    .map((s) => {
      const record = scaleSessionRecord(s);
      const pool = pools[scalePoolKey(s)] as readonly HandRecord[];
      const start = s.startedAt.getTime();
      const hands = Array.from({ length: s.hands }, (_, i): HandRecord => ({
        ...structuredClone(pool[i % pool.length] as HandRecord),
        sessionId: s.sessionId,
        handNumber: i + 1,
        completedAt: new Date(start + (i + 1) * 1000).toISOString(),
      }));
      return sessionReport(record, new Date(record.endedAt as string), hands);
    });
}

/** "<label>: p95 <x.xx> ms over <n> samples (limit <limit> ms)" */
export function scaleReport(label: string, timesMs: readonly number[], limitMs: number): string {
  return `${label}: p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} samples (limit ${limitMs} ms)`;
}

/** ["<label>: p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowScale(label: string, timesMs: readonly number[], limitMs: number): string[] {
  const value = p95(timesMs);
  return value > limitMs ? [`${label}: p95 ${value.toFixed(2)} ms > ${limitMs} ms`] : [];
}

/** The answered bot requests posted while no earlier request was still unanswered (A-4), in input order. */
export function uncontendedBots(requests: readonly RequestStamp[]): RequestStamp[] {
  return requests.filter(
    (bot) =>
      bot.kind === 'bot' &&
      bot.replyAt !== null &&
      !requests.some(
        (r) => r !== bot && r.postAt < bot.postAt && (r.replyAt === null || r.replyAt > bot.postAt),
      ),
  );
}

/** Each gap between consecutive (ascending) frame timestamps longer than limitMs that overlaps a window, as
 *  "frame gap <g.g> ms at <a.a> ms during advice window <i>" (i = first overlapping window). */
export function longFrames(
  frames: readonly number[],
  windows: readonly { start: number; end: number }[],
  limitMs: number = FRAME_LIMIT_MS,
): string[] {
  return frames.slice(1).flatMap((b, k) => {
    const a = frames[k] as number;
    if (b - a <= limitMs) return [];
    const i = windows.findIndex((w) => a < w.end && b > w.start);
    return i === -1
      ? []
      : [`frame gap ${(b - a).toFixed(1)} ms at ${a.toFixed(1)} ms during advice window ${i}`];
  });
}
