import { describe, expect, it } from 'vitest';
import { sessionLeaks } from '../../src/stats/leaks';
import { findLatestReport, homeSnapshot } from '../../src/table/home-snapshot';
import { seatSession } from '../../src/table/session';
import { sessionRecord } from '../../src/table/session-record';
import {
  rateTiles,
  reportView,
  sessionReport,
  type SessionReport,
} from '../../src/table/session-report';
import { sitAndGoPool } from '../support/stat-records';

// TASK-5.9 SPEC-04, SPEC-05: the Home snapshot's finishing-position tile for a sit-and-go.

const LATEST: SessionReport = {
  sessionId: '1'.repeat(32),
  startedAt: '2026-11-21T08:00:00.000Z',
  endedAt: '2026-11-21T10:00:00.000Z',
  gameType: 'cash',
  players: 6,
  stake: { smallBet: 4, bigBet: 8 },
  handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 },
  errors: { major: 13, minor: 20 },
  leakCounts: [
    { category: 'flop-facing-a-bet-call', decisions: 10, errors: 4, major: 1 },
    { category: 'turn-facing-a-bet-call', decisions: 12, errors: 7, major: 5 },
  ],
  hints: { hinted: 3, decisions: 400 },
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
  errors: { major: 2, minor: 1 },
  leakCounts: [],
  hints: { hinted: 0, decisions: 120 },
};
const OLD_FORMAT: SessionReport = {
  sessionId: LATEST.sessionId,
  startedAt: LATEST.startedAt,
  endedAt: LATEST.endedAt,
  gameType: LATEST.gameType,
  players: LATEST.players,
  stake: LATEST.stake,
  handsPlayed: LATEST.handsPlayed,
  cash: LATEST.cash,
};
/** A sit-and-go report without finishingPosition. */
const SNG_NO_POSITION: SessionReport = {
  sessionId: '3'.repeat(32),
  startedAt: '2026-11-22T08:00:00.000Z',
  endedAt: '2026-11-22T09:00:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
  errors: { major: 3, minor: 0 },
  leakCounts: LATEST.leakCounts,
  hints: { hinted: 0, decisions: 90 },
};
const SNG: SessionReport = { ...SNG_NO_POSITION, finishingPosition: 3 };
/** SNG as stored before TASK-10.4: no errors, leakCounts or hints. */
const SNG_OLD_FORMAT: SessionReport = {
  sessionId: SNG.sessionId,
  startedAt: SNG.startedAt,
  endedAt: SNG.endedAt,
  gameType: SNG.gameType,
  players: SNG.players,
  stake: SNG.stake,
  handsPlayed: SNG.handsPlayed,
  cash: null,
  finishingPosition: 2,
};
const CASH_LATER: SessionReport = {
  ...LATEST,
  startedAt: '2026-11-23T08:00:00.000Z',
  endedAt: '2026-11-23T10:00:00.000Z',
};

/** A sit-and-go report built by sessionReport from a played session that finished at `position`. */
function playedSitAndGo(position: number): SessionReport {
  const sessionId = 'a'.repeat(32);
  const startedAt = new Date('2026-11-24T10:00:00.000Z');
  const records = sitAndGoPool(3);
  const session = {
    ...sessionRecord(seatSession({ gameType: 'sit-and-go', players: 6 }), {
      sessionId,
      startedAt,
      updatedAt: startedAt,
    }),
    handsPlayed: records.length,
    finishingPosition: position,
  };
  const hands = records.map((record, i) => ({ ...record, sessionId, handNumber: i + 1 }));
  return sessionReport(session, new Date('2026-11-24T12:00:00.000Z'), hands);
}

const keys = (report: SessionReport): string[] => homeSnapshot(report).tiles.map((t) => t.key);
const tileValue = (report: SessionReport, key: string): string | undefined =>
  homeSnapshot(report).tiles.find((tile) => tile.key === key)?.value;

describe('home snapshot finishing position (TASK-5.9)', () => {
  it("homeSnapshot shows a sit-and-go's finishing position from its report", () => {
    expect(homeSnapshot(SNG)).toEqual({
      line: 'Sit-and-go · 6 players',
      tiles: [
        { key: 'hands', label: 'Hands', value: '47' },
        { key: 'finish', label: 'Result', value: '3rd of 6' },
        { key: 'major', label: 'Major errors /100', value: '6.4' },
      ],
      topLeak: 'Calling too often on the turn',
    });

    const cases: [number, number, string][] = [
      [6, 3, '3rd of 6'],
      [2, 2, '2nd of 2'],
      [9, 1, '1st of 9'],
      [10, 10, '10th of 10'],
      [6, 6, '6th of 6'],
    ];
    for (const [players, finishingPosition, text] of cases) {
      for (const report of [
        { ...SNG, players, finishingPosition },
        { ...SNG_OLD_FORMAT, players, finishingPosition },
      ]) {
        const snapshot = homeSnapshot(report);
        expect(tileValue(report, 'finish')).toBe(text);
        expect(tileValue(report, 'finish')).toBe(
          reportView(report).tiles.find((t) => t.key === 'finish')?.value,
        );
        expect(keys(report)).toEqual(
          report.errors === undefined ? ['hands', 'finish'] : ['hands', 'finish', 'major'],
        );
        expect(snapshot.tiles.find((t) => t.key === 'finish')?.label).toBe('Result');
        expect(snapshot.line).toBe(reportView(report).header.split(' · ').slice(0, 2).join(' · '));
        expect(tileValue(report, 'hands')).toBe(String(report.handsPlayed));
        expect(tileValue(report, 'major')).toBe(
          rateTiles(report).find((t) => t.key === 'major')?.value,
        );
        expect(snapshot.topLeak).toBe(
          report.leakCounts === undefined
            ? null
            : (sessionLeaks(report.leakCounts)[0]?.title ?? 'none'),
        );
      }
    }

    const played = playedSitAndGo(4);
    expect(played.finishingPosition).toBe(4);
    expect(played.errors).toBeDefined();
    const snapshot = homeSnapshot(played);
    expect(snapshot.line).toBe('Sit-and-go · 6 players');
    expect(snapshot.tiles.slice(0, 2)).toEqual([
      { key: 'hands', label: 'Hands', value: '3' },
      { key: 'finish', label: 'Result', value: '4th of 6' },
    ]);
    expect(keys(played)).toEqual(['hands', 'finish', 'major']);
  });

  it('no finishing position without one or on cash', () => {
    expect(keys(SNG_NO_POSITION)).toEqual(['hands', 'major']);

    for (const cash of [LATEST, OLDER, OLD_FORMAT, CASH_LATER]) {
      expect(keys(cash)).not.toContain('finish');
      expect(keys(cash)).toContain('bb100');
    }

    for (const values of [
      [SNG, CASH_LATER],
      [CASH_LATER, SNG],
    ]) {
      const { report, rejected } = findLatestReport(values);
      expect(rejected).toEqual([]);
      expect(report).toBe(CASH_LATER);
      expect(keys(report as SessionReport)).toEqual(['hands', 'bb100', 'major']);
    }
  });
});
