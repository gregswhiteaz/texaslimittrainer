import { describe, expect, it } from 'vitest';
import { findLatestReport, isFirstUse } from '../../src/table/home-snapshot';
import type { SessionReport } from '../../src/table/session-report';

// TASK-2.17 SPEC-05: the first-use message shows only for an empty reports store (A-1).

const LATEST: SessionReport = {
  sessionId: '1'.repeat(32),
  startedAt: '2026-11-21T08:00:00.000Z',
  endedAt: '2026-11-21T10:00:00.000Z',
  gameType: 'cash',
  players: 6,
  stake: { smallBet: 4, bigBet: 8 },
  handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 },
};
const OLDER: SessionReport = {
  sessionId: 'f'.repeat(32),
  startedAt: '2026-11-20T09:00:00.000Z',
  endedAt: '2026-11-20T10:00:00.000Z',
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  handsPlayed: 50,
  cash: { buyIn: 400, rebuys: 0, finalStack: 350, result: -50, bbPer100: -5 },
};

describe('isFirstUse (TASK-2.17)', () => {
  it('isFirstUse is true only when no report is stored', () => {
    expect(isFirstUse(findLatestReport([]))).toBe(true);
    expect(isFirstUse({ report: null, rejected: [] })).toBe(true);

    expect(isFirstUse(findLatestReport([LATEST]))).toBe(false);
    const invalidOnly = findLatestReport([{ sessionId: '2'.repeat(32), gameType: 'ring' }]);
    expect(invalidOnly.report).toBeNull();
    expect(invalidOnly.rejected).toHaveLength(1);
    expect(isFirstUse(invalidOnly)).toBe(false);
    const mixed = findLatestReport([OLDER, 'x']);
    expect(mixed.report).toEqual(OLDER);
    expect(isFirstUse(mixed)).toBe(false);
  });
});
