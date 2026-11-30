import { LINE_UPS, type LineUpName } from '../table/session';
import type { StyleCounts } from './style-stats';
import type { TrendHand } from './trends';

// TASK-11.12 (D-1, D-2): stored per-hand trend summaries, grouped into chunks of 500 hands per session in the `meta`
// store, so Statistics reads them instead of the full hand records. See docs/stats/trends.md.

/** Bump whenever trendHand changes: chunks of any other version are rebuilt from the full records. */
export const TREND_SUMMARY_VERSION = 1;
export const SUMMARY_CHUNK = 500;
export const SUMMARY_KEY_PREFIX = 'trendSummary';

/** A TrendHand without sessionId. */
export type TrendSummaryRow = Omit<TrendHand, 'sessionId'>;

export interface TrendSummaryChunk {
  readonly version: typeof TREND_SUMMARY_VERSION;
  readonly sessionId: string;
  /** Integer ≥ 0. */
  readonly chunk: number;
  /** Strictly ascending handNumber, each in the chunk's range. */
  readonly hands: readonly TrendSummaryRow[];
}

const STYLE_KEYS: readonly (keyof StyleCounts)[] = [
  'handsDealt',
  'voluntary',
  'preflopRaised',
  'postflopAggressive',
  'postflopCalls',
  'sawFlop',
  'showdowns',
  'showdownsWon',
];

export function chunkOf(handNumber: number): number {
  return Math.floor((handNumber - 1) / SUMMARY_CHUNK);
}

export function summaryKey(sessionId: string, chunk: number): [string, string, number] {
  return [SUMMARY_KEY_PREFIX, sessionId, chunk];
}

export function summaryRow(hand: TrendHand): TrendSummaryRow {
  const row: { sessionId?: string } & TrendSummaryRow = { ...hand };
  delete row.sessionId;
  return row;
}

export function rowHand(sessionId: string, row: TrendSummaryRow): TrendHand {
  return { sessionId, ...row };
}

function fail(field: string): never {
  throw new RangeError(`invalid trend summary: ${field}`);
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

/** True only for counts handStyleCounts can return for one hand: all zeros, or handsDealt 1 with the 0/1 flags
 *  nested (preflopRaised <= voluntary, showdownsWon <= showdowns <= sawFlop); the postflop action counts are any
 *  count. Otherwise a stored row could bring back VPIP, PFR, WTSD or W$SD above 100% (TASK-11.8). */
function isHandStyle(s: StyleCounts): boolean {
  if (s.handsDealt === 0) return STYLE_KEYS.every((key) => s[key] === 0);
  return (
    s.handsDealt === 1 &&
    s.voluntary <= 1 &&
    s.preflopRaised <= s.voluntary &&
    s.sawFlop <= 1 &&
    s.showdowns <= s.sawFlop &&
    s.showdownsWon <= s.showdowns
  );
}

function parseRow(value: unknown, chunk: number, after: number): TrendSummaryRow {
  if (!isObject(value)) fail('row');
  const { handNumber, completedAt, unhintedMajors, dealtIn, lineUp, style, cash } = value;
  if (
    !Number.isSafeInteger(handNumber) ||
    (handNumber as number) < SUMMARY_CHUNK * chunk + 1 ||
    (handNumber as number) > SUMMARY_CHUNK * chunk + SUMMARY_CHUNK ||
    (handNumber as number) <= after
  ) {
    fail('handNumber');
  }
  if (typeof completedAt !== 'string' || !Number.isFinite(Date.parse(completedAt))) {
    fail('completedAt');
  }
  if (!isCount(unhintedMajors)) fail('unhintedMajors');
  if (
    dealtIn !== undefined &&
    (!Number.isSafeInteger(dealtIn) || (dealtIn as number) < 2 || (dealtIn as number) > 10)
  ) {
    fail('dealtIn');
  }
  if (lineUp !== undefined && !LINE_UPS.includes(lineUp as LineUpName)) fail('lineUp');
  let counts: StyleCounts | undefined;
  if (style !== undefined) {
    if (
      !isObject(style) ||
      Object.keys(style).length !== STYLE_KEYS.length ||
      !STYLE_KEYS.every((key) => isCount(style[key])) ||
      !isHandStyle(style as unknown as StyleCounts)
    ) {
      fail('style');
    }
    counts = Object.fromEntries(
      STYLE_KEYS.map((key) => [key, style[key]]),
    ) as unknown as StyleCounts;
  }
  if (cash !== undefined) {
    if (
      !isObject(cash) ||
      !Number.isSafeInteger(cash.net) ||
      !Number.isSafeInteger(cash.bigBet) ||
      (cash.bigBet as number) < 1
    ) {
      fail('cash');
    }
  }
  return {
    handNumber: handNumber as number,
    completedAt,
    unhintedMajors,
    ...(dealtIn !== undefined && { dealtIn: dealtIn as number }),
    ...(lineUp !== undefined && { lineUp: lineUp as LineUpName }),
    ...(counts && { style: counts }),
    ...(cash !== undefined && { cash: { net: cash.net as number, bigBet: cash.bigBet as number } }),
  };
}

/** Throws RangeError('invalid trend summary: <field>') on anything but a valid version-1 chunk. */
export function parseTrendSummary(value: unknown): TrendSummaryChunk {
  if (!isObject(value)) fail('chunk');
  const { version, sessionId, chunk, hands } = value;
  if (version !== TREND_SUMMARY_VERSION) fail('version');
  if (typeof sessionId !== 'string') fail('sessionId');
  if (!isCount(chunk)) fail('chunk');
  if (!Array.isArray(hands)) fail('hands');
  const rows: TrendSummaryRow[] = [];
  for (const row of hands as unknown[]) {
    rows.push(parseRow(row, chunk, rows.at(-1)?.handNumber ?? 0));
  }
  return { version: TREND_SUMMARY_VERSION, sessionId, chunk, hands: rows };
}

/** `chunk` (or an empty one when null) with `rows` added; a row for an existing handNumber replaces it; result
 *  sorted by handNumber. */
export function withRows(
  chunk: TrendSummaryChunk | null,
  sessionId: string,
  n: number,
  rows: readonly TrendSummaryRow[],
): TrendSummaryChunk {
  const byNumber = new Map<number, TrendSummaryRow>();
  for (const row of chunk?.hands ?? []) byNumber.set(row.handNumber, row);
  for (const row of rows) byNumber.set(row.handNumber, row);
  const hands = [...byNumber.values()].sort((a, b) => a.handNumber - b.handNumber);
  return { version: TREND_SUMMARY_VERSION, sessionId, chunk: n, hands };
}
