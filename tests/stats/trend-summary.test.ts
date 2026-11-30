import { expect, it } from 'vitest';
import {
  chunkOf,
  parseTrendSummary,
  rowHand,
  summaryKey,
  summaryRow,
  withRows,
  type TrendSummaryRow,
} from '../../src/stats/trend-summary';
import { trendHand } from '../../src/stats/trends';
import type { HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import { cashPool, forcedFoldRecord, sitAndGoPool } from '../support/stat-records';

// TASK-11.12 SPEC-08: the pure trend summary rows, chunks and validation.

const SID = 'a'.repeat(32);

it('trend summary rows, chunks and validation', () => {
  expect([chunkOf(1), chunkOf(500), chunkOf(501), chunkOf(1000), chunkOf(1001)]).toEqual([
    0, 0, 1, 1, 2,
  ]);
  expect(summaryKey(SID, 3)).toEqual(['trendSummary', SID, 3]);

  const cash = trendHand(cashPool(CASH_STAKES[1] as Stake, 1)[0] as HandRecord);
  const sng = trendHand(sitAndGoPool(1)[0] as HandRecord);
  const folded = trendHand(forcedFoldRecord(SID, 7, new Date(Date.UTC(2026, 10, 30))));
  expect(cash.cash).toBeDefined();
  expect(sng.cash).toBeUndefined();
  for (const hand of [cash, sng, folded]) {
    const row = summaryRow(hand);
    expect('sessionId' in row).toBe(false);
    expect(rowHand(hand.sessionId, row)).toEqual(hand);
  }

  // A valid chunk: rows 1 and 2 of chunk 0, with an unknown key that is dropped.
  const row = (handNumber: number, extra: object = {}): TrendSummaryRow => ({
    ...summaryRow(cash),
    handNumber,
    ...extra,
  });
  const valid = { version: 1, sessionId: SID, chunk: 0, hands: [row(1), row(2)] };
  expect(parseTrendSummary(valid)).toEqual(valid);
  const extraKey = { ...valid, hands: [{ ...row(1), junk: 1 }, row(2)] };
  expect(parseTrendSummary(extraKey)).toEqual(valid);
  const minimal = { handNumber: 501, completedAt: '2026-11-30T00:00:00Z', unhintedMajors: 0 };
  expect(parseTrendSummary({ version: 1, sessionId: SID, chunk: 1, hands: [minimal] })).toEqual({
    version: 1,
    sessionId: SID,
    chunk: 1,
    hands: [minimal],
  });

  const missingKey: Record<string, number> = { ...summaryRow(cash).style };
  delete missingKey.showdownsWon;
  const bad: [string, unknown][] = [
    ['version', { ...valid, version: 2 }],
    ['hands', { ...valid, hands: 'rows' }],
    ['handNumber', { ...valid, hands: [row(501)] }],
    ['handNumber', { ...valid, chunk: 1, hands: [row(500)] }],
    ['handNumber', { ...valid, hands: [row(2), row(1)] }],
    ['handNumber', { ...valid, hands: [row(1), row(1)] }],
    ['completedAt', { ...valid, hands: [row(1, { completedAt: 'x' })] }],
    ['unhintedMajors', { ...valid, hands: [row(1, { unhintedMajors: -1 })] }],
    ['dealtIn', { ...valid, hands: [row(1, { dealtIn: 11 })] }],
    ['lineUp', { ...valid, hands: [row(1, { lineUp: 'Wild' })] }],
    ['style', { ...valid, hands: [row(1, { style: missingKey })] }],
    ['cash', { ...valid, hands: [row(1, { cash: { net: 0, bigBet: 0 } })] }],
    ['chunk', 'garbage'],
    ['chunk', { ...valid, chunk: -1 }],
    ['sessionId', { ...valid, sessionId: 7 }],
    ['row', { ...valid, hands: [null] }],
  ];
  for (const [field, value] of bad) {
    expect(() => parseTrendSummary(value)).toThrow(
      new RangeError(`invalid trend summary: ${field}`),
    );
  }

  const replaced = row(2, { unhintedMajors: 9 });
  const merged = withRows(parseTrendSummary(valid), SID, 0, [row(5), replaced, row(3)]);
  expect(merged.hands.map((r) => r.handNumber)).toEqual([1, 2, 3, 5]);
  expect(merged.hands[1]).toEqual(replaced);
  expect(withRows(null, SID, 2, [row(1002), row(1001)])).toEqual({
    version: 1,
    sessionId: SID,
    chunk: 2,
    hands: [row(1001), row(1002)],
  });
});
