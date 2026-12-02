import { describe, expect, it } from 'vitest';
import type { ActionRecord, SeatNumber } from '../../src/engine/hand';
import { seatSession, type SessionConfig } from '../../src/table/session';
import { playingTimeText } from '../../src/table/session-clock';
import { sessionRecord } from '../../src/table/session-record';
import {
  parseSessionReport,
  sessionReport,
  timeTiles,
  type ReportHand,
  type SessionReport,
} from '../../src/table/session-report';

// TASK-10.11: playing time text, the Time and pace tiles and playingMs validation on stored reports.

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-12-01T10:00:00Z');
const ENDED = new Date('2026-12-01T11:50:00Z');

function report(
  handsPlayed: number,
  playingMs: number | undefined,
  settings?: Partial<SessionConfig>,
): SessionReport {
  const record = sessionRecord(
    { ...seatSession(settings), handNumber: handsPlayed + 1 },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: ENDED, playingMs },
  );
  return sessionReport(record, ENDED);
}

const act = (
  street: ActionRecord['street'],
  seat: SeatNumber,
  type: ActionRecord['type'],
): ActionRecord => ({ street, seat, type, amount: 0, added: 0 });

/** A 6-seat hand with the user on seat 1 and no decisions, so the report adds only `style` (A-6). */
const HAND: ReportHand = {
  userSeat: 1,
  seats: [1, 2, 3, 4, 5, 6].map((seat) => ({ seat })),
  actions: [
    act('preflop', 2, 'small-blind'),
    act('preflop', 3, 'big-blind'),
    act('preflop', 1, 'fold'),
  ],
  board: [],
  result: {
    endedBy: 'fold',
    showdown: [],
    awards: [{ pot: 12, amount: 12, winners: [{ seat: 3, amount: 12 }] }],
  },
};

const time = (value: string) => ({ key: 'time', label: 'Playing time', value });
const pace = (value: string) => ({ key: 'pace', label: 'Hands per hour', value });

describe('session report time', () => {
  it('playingTimeText floors to whole minutes with an hours part from 1 h', () => {
    const cases: readonly [number, string][] = [
      [5_400_000, '1 h 30 min'],
      [3_600_000, '1 h 0 min'],
      [3_659_999, '1 h 0 min'],
      [2_700_000, '45 min'],
      [59_999, '0 min'],
      [0, '0 min'],
      [-5, '0 min'],
      [36_000_000, '10 h 0 min'],
      [7_500_000, '2 h 5 min'],
    ];
    for (const [ms, text] of cases) expect(playingTimeText(ms)).toBe(text);
  });

  it('timeTiles omits the row without playingMs and the pace below 10 hands or at 0 ms', () => {
    const plain = report(300, undefined);
    expect('playingMs' in plain).toBe(false);
    expect(timeTiles(plain)).toEqual([]);
    expect(timeTiles(report(9, 300_000))).toEqual([time('5 min')]);
    expect(timeTiles(report(10, 300_000))).toEqual([time('5 min'), pace('120')]);
    expect(timeTiles(report(12, 0))).toEqual([time('0 min')]);
    expect(timeTiles(report(60, 3_600_000))).toEqual([time('1 h 0 min'), pace('60')]);

    // A sit-and-go report carries playingMs like a cash one.
    const sng = report(30, 1_800_000, { gameType: 'sit-and-go' });
    expect(sng.cash).toBeNull();
    expect(sng.playingMs).toBe(1_800_000);
    expect(timeTiles(sng)).toEqual([time('30 min'), pace('60')]);

    // The field sits before the optional per-hand sections (D-3).
    expect(Object.keys(report(300, 5_400_000)).at(-1)).toBe('playingMs');
    // TASK-13.15 AC#3: with a stored hand, so `style` exists and a swapped order fails.
    const record = sessionRecord(
      { ...seatSession(), handNumber: 301 },
      { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: ENDED, playingMs: 5_400_000 },
    );
    const keys = Object.keys(sessionReport(record, ENDED, [HAND]));
    expect(keys).toContain('style');
    expect(keys.indexOf('playingMs')).toBeGreaterThanOrEqual(0);
    expect(keys.indexOf('playingMs')).toBeLessThan(keys.indexOf('style'));
    expect(keys.slice(-2)).toEqual(['playingMs', 'style']);
  });

  it('parseSessionReport validates playingMs', () => {
    const valid = report(300, 5_400_000);
    const bad: readonly unknown[] = [
      -1,
      1.5,
      '5400000',
      null,
      Number.NaN,
      Number.MAX_SAFE_INTEGER + 1,
    ];
    for (const playingMs of bad) {
      expect(() => parseSessionReport({ ...valid, playingMs })).toThrow(
        new RangeError('Invalid session report: playingMs'),
      );
    }
    for (const playingMs of [0, Number.MAX_SAFE_INTEGER]) {
      const value = { ...valid, playingMs };
      expect(parseSessionReport(value)).toBe(value);
    }
    const plain = report(300, undefined);
    expect(parseSessionReport(plain)).toBe(plain);
  });
});
