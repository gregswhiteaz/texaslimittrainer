import { describe, expect, it } from 'vitest';
import { seatSession, type SessionConfig } from '../../src/table/session';
import {
  parseSessionRecord,
  sessionRecord,
  type SessionRecord,
} from '../../src/table/session-record';
import {
  finishingPositionText,
  ordinal,
  parseSessionReport,
  reportView,
  sessionReport,
  type SessionReport,
} from '../../src/table/session-report';

const STARTED = new Date('2026-11-23T10:00:00Z');
const ENDED = new Date('2026-11-23T14:30:00Z');

function record(config: Partial<SessionConfig>, extra: object = {}): SessionRecord {
  const base = sessionRecord(seatSession(config), {
    sessionId: '0123456789abcdef0123456789abcdef',
    startedAt: STARTED,
    updatedAt: STARTED,
  });
  return { ...base, handsPlayed: 47, ...extra };
}

const SNG: SessionReport = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: '2026-11-23T10:00:00.000Z',
  endedAt: '2026-11-23T14:30:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
};
const CASH: SessionReport = {
  ...SNG,
  gameType: 'cash',
  stake: { smallBet: 4, bigBet: 8 },
  cash: { buyIn: 160, rebuys: 0, finalStack: 120, result: -40, bbPer100: -10.6 },
};

describe('finishing position', () => {
  it('ordinal and finishingPositionText', () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '10th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
    ]);
    expect(finishingPositionText(2, 2)).toBe('2nd of 2');
    expect(finishingPositionText(6, 6)).toBe('6th of 6');
    expect(finishingPositionText(10, 10)).toBe('10th of 10');
  });

  it('parseSessionReport validates finishingPosition', () => {
    const error = new RangeError('Invalid session report: finishingPosition');
    for (const bad of [0, 7, 2.5, '3', null]) {
      expect(() => parseSessionReport({ ...SNG, finishingPosition: bad })).toThrow(error);
    }
    expect(parseSessionReport(CASH)).toBe(CASH);
    expect(() => parseSessionReport({ ...CASH, finishingPosition: 1 })).toThrow(error);
    for (const ok of [1, 6]) {
      const report = { ...SNG, finishingPosition: ok };
      expect(parseSessionReport(report)).toBe(report);
    }
    expect(parseSessionReport(SNG)).toBe(SNG);
    expect(reportView(SNG).tiles).toEqual([]);

    const without = sessionReport(record({ gameType: 'sit-and-go' }), ENDED);
    expect('finishingPosition' in without).toBe(false);
    expect(reportView(without).tiles).toEqual([]);
    const cash = sessionReport(record({}, { finishingPosition: 1 }), ENDED);
    expect('finishingPosition' in cash).toBe(false);
  });

  it('parseSessionRecord validates finishingPosition', () => {
    const sng = record({ gameType: 'sit-and-go', players: 6 });
    expect(sng.seats.every((s) => s.stack >= 1)).toBe(true);
    const error = new RangeError('Invalid session record: finishingPosition');
    for (const bad of [0, 7, 2.5, '3']) {
      expect(() => parseSessionRecord({ ...sng, finishingPosition: bad })).toThrow(error);
    }
    const cash = record({});
    expect(parseSessionRecord(cash)).toBe(cash);
    expect(() => parseSessionRecord({ ...cash, finishingPosition: 1 })).toThrow(error);
    for (const ok of [1, 6]) {
      for (const endedAt of [undefined, '2026-11-23T14:30:00.000Z']) {
        const value = { ...sng, finishingPosition: ok, ...(endedAt ? { endedAt } : {}) };
        expect(parseSessionRecord(value)).toBe(value);
      }
    }
    expect(parseSessionRecord(sng)).toBe(sng);
  });
});
