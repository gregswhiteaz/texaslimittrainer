import type { LineUpPreset } from '../../src/bots/lineup';
import type { HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, seatSession, type Stake } from '../../src/table/session';
import { sessionRecord, type SessionRecord } from '../../src/table/session-record';
import { p95 } from './bot-speed';
import { cashPool, sitAndGoPool, type StatSession } from './stat-records';

// REQ-055.5 Statistics open timing (TASK-11.12): pure helpers for e2e/statistics-speed.spec.ts and the 100,000-hand
// store test.
export const STATS_OPEN_LIMIT_MS = 2000;
export const STATS_OPEN_SAMPLES = 200;
export const STATS_SCALE_SESSIONS = 400;
export const STATS_SCALE_HANDS_PER_SESSION = 250;

/** STATS_OPEN_LIMIT_MS, or env.STATS_OPEN_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function statsOpenLimitMs(env: Record<string, string | undefined> = {}): number {
  const raw = env.STATS_OPEN_LIMIT_MS;
  if (raw === undefined) return STATS_OPEN_LIMIT_MS;
  const value = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`STATS_OPEN_LIMIT_MS must be a positive number of ms, got "${raw}"`);
  }
  return value;
}

/** "Statistics open: p95 <x.xx> ms over <n> opens (limit <limit> ms)" */
export function statsOpenReport(timesMs: readonly number[], limitMs: number): string {
  return `Statistics open: p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} opens (limit ${limitMs} ms)`;
}

/** ["Statistics open: p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowStatsOpens(timesMs: readonly number[], limitMs: number): string[] {
  const value = p95(timesMs);
  return value > limitMs ? [`Statistics open: p95 ${value.toFixed(2)} ms > ${limitMs} ms`] : [];
}

export interface ScaleSession extends StatSession {
  readonly players: 2 | 6 | 10;
  readonly gameType: 'cash' | 'sit-and-go';
  /** Cash sessions only. */
  readonly lineUp?: LineUpPreset;
  /** Sit-and-go sessions only: 1…players. */
  readonly finishingPosition?: number;
}

const SIZES = [2, 6, 10] as const;
const PRESETS: readonly LineUpPreset[] = ['Mixed', 'Tough', 'Soft'];
const SCALE_START = Date.UTC(2026, 0, 1);
const SIX_HOURS_MS = 6 * 3600 * 1000;

/** The A-2 seed: 400 sessions × 250 hands. Session s seats SIZES[s % 3]; it is a sit-and-go finishing
 *  1 + (s % players) when s % 4 = 3, else cash with line-up PRESETS[floor(s / 3) % 3]. Sessions start 6 h apart
 *  and only the last is paused. */
export function statsScaleLayout(): ScaleSession[] {
  return Array.from({ length: STATS_SCALE_SESSIONS }, (_, s): ScaleSession => {
    const players = SIZES[s % 3] as 2 | 6 | 10;
    const base = {
      sessionId: s.toString(16).padStart(32, '0'),
      startedAt: new Date(SCALE_START + s * SIX_HOURS_MS),
      hands: STATS_SCALE_HANDS_PER_SESSION,
      ended: s < STATS_SCALE_SESSIONS - 1,
      players,
    };
    return s % 4 === 3
      ? { ...base, gameType: 'sit-and-go', finishingPosition: 1 + (s % players) }
      : { ...base, gameType: 'cash', lineUp: PRESETS[Math.floor(s / 3) % 3] as LineUpPreset };
  });
}

/** Real played hands the A-2 seed is cloned from: 30 cash hands per table size and line-up, and 3 sit-and-go hands
 *  per table size (a heads-up sit-and-go ends quickly), keyed by scalePoolKey. */
export type ScalePools = Readonly<Record<string, readonly HandRecord[]>>;

export const scalePoolKey = (s: ScaleSession): string =>
  s.gameType === 'cash' ? `cash ${s.players} ${s.lineUp}` : `sit-and-go ${s.players}`;

export function scalePools(): ScalePools {
  const stake = CASH_STAKES[1] as Stake;
  const pools: Record<string, readonly HandRecord[]> = {};
  for (const players of SIZES) {
    for (const lineUp of PRESETS) {
      pools[`cash ${players} ${lineUp}`] = cashPool(stake, 30, players, lineUp);
    }
    pools[`sit-and-go ${players}`] = sitAndGoPool(3, players);
  }
  return pools;
}

/** `s`'s stored session record: ended at its last hand (startedAt + hands s), or paused; a sit-and-go carries its
 *  finishing position. The hands are cloned separately (cloneRecords, or in the page). */
export function scaleSessionRecord(s: ScaleSession): SessionRecord {
  const last = new Date(s.startedAt.getTime() + s.hands * 1000);
  const record = sessionRecord(seatSession({ gameType: s.gameType, players: s.players }), {
    sessionId: s.sessionId,
    startedAt: s.startedAt,
    updatedAt: last,
  });
  return {
    ...record,
    handsPlayed: s.hands,
    ...(s.ended && { endedAt: last.toISOString() }),
    ...(s.finishingPosition !== undefined && { finishingPosition: s.finishingPosition }),
  };
}
