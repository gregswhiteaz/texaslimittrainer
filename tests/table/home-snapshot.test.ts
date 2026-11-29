import { describe, expect, it } from 'vitest';
import { sessionLeaks } from '../../src/stats/leaks';
import { findLatestReport, homeSnapshot } from '../../src/table/home-snapshot';
import { seatSession, type SessionConfig } from '../../src/table/session';
import { sessionRecord } from '../../src/table/session-record';
import {
  rateTiles,
  reportView,
  sessionReport,
  type SessionReport,
} from '../../src/table/session-report';
import { cashPool, sitAndGoPool } from '../support/stat-records';

// TASK-2.16 SPEC-05, SPEC-06: the latest stored report and the Home snapshot's values.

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
const SNG: SessionReport = {
  sessionId: '3'.repeat(32),
  startedAt: '2026-11-22T08:00:00.000Z',
  endedAt: '2026-11-22T09:00:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
  errors: { major: 3, minor: 0 },
  leakCounts: [],
  hints: { hinted: 0, decisions: 90 },
};
/** LATEST as stored before TASK-10.4: no errors, leakCounts or hints. */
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

function playedReport(
  config: Partial<SessionConfig>,
  records: ReturnType<typeof cashPool>,
): SessionReport {
  const sessionId = 'a'.repeat(32);
  const startedAt = new Date('2026-11-24T10:00:00.000Z');
  const session = {
    ...sessionRecord(seatSession(config), { sessionId, startedAt, updatedAt: startedAt }),
    handsPlayed: records.length,
  };
  const hands = records.map((record, i) => ({ ...record, sessionId, handNumber: i + 1 }));
  return sessionReport(session, new Date('2026-11-24T12:00:00.000Z'), hands);
}

describe('home snapshot (TASK-2.16)', () => {
  it('findLatestReport picks the latest valid stored report', () => {
    expect(findLatestReport([])).toEqual({ report: null, rejected: [] });
    for (const values of [
      [LATEST, OLDER],
      [OLDER, LATEST],
    ]) {
      const { report, rejected } = findLatestReport(values);
      expect(report).toBe(LATEST);
      expect(rejected).toEqual([]);
    }

    const sameEnd = { ...OLDER, endedAt: LATEST.endedAt };
    const laterStart = { ...sameEnd, startedAt: '2026-11-21T09:00:00.000Z' };
    expect(findLatestReport([laterStart, LATEST]).report).toBe(laterStart);
    expect(findLatestReport([LATEST, laterStart]).report).toBe(laterStart);
    const sameBoth = { ...sameEnd, startedAt: LATEST.startedAt };
    expect(findLatestReport([sameBoth, LATEST]).report).toBe(sameBoth);
    expect(findLatestReport([LATEST, sameBoth]).report).toBe(sameBoth);

    const mixed = findLatestReport([OLDER, { ...LATEST, handsPlayed: 0 }, 'x', null]);
    expect(mixed.report).toBe(OLDER);
    expect(mixed.rejected).toHaveLength(3);
    for (const error of mixed.rejected) {
      expect(error).toBeInstanceOf(RangeError);
      expect(error.message).toMatch(/^Invalid session report:/);
    }

    const throwing = {
      get sessionId(): string {
        throw 'not an error';
      },
    };
    const wrapped = findLatestReport([throwing, OLDER]);
    expect(wrapped.report).toBe(OLDER);
    expect(wrapped.rejected).toHaveLength(1);
    expect(wrapped.rejected[0]).toBeInstanceOf(Error);
    expect(wrapped.rejected[0]?.message).toBe('not an error');
  });

  it("homeSnapshot shows the stored report's values", () => {
    expect(homeSnapshot(LATEST)).toEqual({
      line: 'Cash · 6 players · $4/$8',
      tiles: [
        { key: 'hands', label: 'Hands', value: '214' },
        { key: 'bb100', label: 'BB/100', value: '+2.7' },
        { key: 'major', label: 'Major errors /100', value: '6.1' },
      ],
      topLeak: 'Calling too often on the turn',
    });
    expect(homeSnapshot(OLDER)).toEqual({
      line: 'Cash · 9 players · $10/$20',
      tiles: [
        { key: 'hands', label: 'Hands', value: '50' },
        { key: 'bb100', label: 'BB/100', value: '-5.0' },
        { key: 'major', label: 'Major errors /100', value: '4.0' },
      ],
      topLeak: 'none',
    });
    expect(homeSnapshot(SNG)).toEqual({
      line: 'Sit-and-go · 6 players',
      tiles: [
        { key: 'hands', label: 'Hands', value: '47' },
        { key: 'major', label: 'Major errors /100', value: '6.4' },
      ],
      topLeak: 'none',
    });
    expect(homeSnapshot(OLD_FORMAT)).toEqual({
      line: 'Cash · 6 players · $4/$8',
      tiles: [
        { key: 'hands', label: 'Hands', value: '214' },
        { key: 'bb100', label: 'BB/100', value: '+2.7' },
      ],
      topLeak: null,
    });
    expect(
      homeSnapshot({
        ...LATEST,
        leakCounts: [{ category: 'turn-facing-a-bet-call', decisions: 7, errors: 7, major: 7 }],
      }).topLeak,
    ).toBe('none');

    const played = [
      playedReport(
        { gameType: 'cash', stake: { smallBet: 4, bigBet: 8 }, players: 6 },
        cashPool({ smallBet: 4, bigBet: 8 }, 3),
      ),
      playedReport({ gameType: 'sit-and-go', players: 6 }, sitAndGoPool(3)),
    ];
    expect(played.map((r) => [r.gameType, r.errors !== undefined])).toEqual([
      ['cash', true],
      ['sit-and-go', true],
    ]);
    for (const r of [LATEST, OLDER, SNG, OLD_FORMAT, ...played] as SessionReport[]) {
      const snapshot = homeSnapshot(r);
      const value = (key: string) => snapshot.tiles.find((tile) => tile.key === key)?.value;
      expect(value('hands')).toBe(String(r.handsPlayed));
      expect(value('bb100')).toBe(reportView(r).tiles.find((t) => t.key === 'bb100')?.value);
      expect(value('major')).toBe(rateTiles(r).find((t) => t.key === 'major')?.value);
      const parts = reportView(r).header.split(' · ');
      expect(snapshot.line).toBe(parts.slice(0, r.gameType === 'cash' ? 3 : 2).join(' · '));
      expect(snapshot.topLeak).toBe(
        r.leakCounts === undefined ? null : (sessionLeaks(r.leakCounts)[0]?.title ?? 'none'),
      );
    }
  });
});
