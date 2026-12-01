import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openHandStore } from '../../src/storage/hand-store';
import { dealHand, seatSession, type TableState } from '../../src/table/session';
import {
  PACE_MIN_HANDS,
  clockAt,
  clockText,
  elapsedMs,
  handsCompleted,
  handsPerHour,
  sessionClockText,
  startClock,
  stopClock,
} from '../../src/table/session-clock';
import {
  handWrite,
  parseSessionRecord,
  sessionRecord,
  withLeftFinishingPosition,
} from '../../src/table/session-record';
import { SCENARIO_CODE, userTableAfter } from '../support/table-scenarios';

// TASK-4.9: the session clock's arithmetic and text, and playingMs on the stored session record.

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-12-01T10:00:00Z');
const UPDATED = new Date('2026-12-01T10:20:00Z');
const META = { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: UPDATED };

/** Cal (seat 3) wins uncontested: a finished hand 1. */
const DONE = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
);
const doneAt = (handNumber: number): TableState => ({ ...DONE, handNumber });

const BAD_VALUES: readonly unknown[] = [-1, 1.5, '5', null, Number.NaN];

describe('session clock', () => {
  it('clock arithmetic, hands completed, pace and text', () => {
    // A stopped clock reads its base; a running one adds the time since it started.
    const stopped = clockAt(1_000);
    expect(stopped).toEqual({ baseMs: 1_000, since: null });
    expect(elapsedMs(stopped, 99_999)).toBe(1_000);
    const running = startClock(stopped, 500);
    expect(elapsedMs(running, 2_500)).toBe(3_000);
    // No-ops: starting a running clock, stopping a stopped one.
    expect(startClock(running, 9_000)).toBe(running);
    expect(stopClock(stopped, 9_000)).toBe(stopped);
    // Never below the base when now < since.
    expect(elapsedMs(running, 100)).toBe(1_000);
    // stopClock banks the elapsed time, floored to whole ms.
    expect(stopClock(startClock(clockAt(0), 0.25), 10.9)).toEqual({ baseMs: 10, since: null });
    expect(elapsedMs(startClock(clockAt(0), 0), 10.9)).toBe(10);
    expect(() => clockAt(-1)).toThrow(new RangeError('Invalid playing time'));
    expect(() => clockAt(0.5)).toThrow(new RangeError('Invalid playing time'));
    expect(clockAt(0)).toEqual({ baseMs: 0, since: null });

    // Hands completed (A-2).
    expect(handsCompleted(seatSession())).toBe(0);
    expect(handsCompleted({ ...dealHand(seatSession(), SCENARIO_CODE), handNumber: 10 })).toBe(9);
    expect(handsCompleted(doneAt(10))).toBe(10);
    expect(handsCompleted({ ...seatSession(), handNumber: 31 })).toBe(30);
    expect(handsCompleted({ ...dealHand(seatSession(), SCENARIO_CODE), handNumber: 31 })).toBe(30);
    expect(handsCompleted(doneAt(31))).toBe(31);

    // Pace.
    expect(PACE_MIN_HANDS).toBe(10);
    expect(handsPerHour(10, 300_000)).toBe(120);
    expect(handsPerHour(50, 1_800_000)).toBe(100);
    expect(handsPerHour(9, 300_000)).toBeNull();
    expect(handsPerHour(10, 0)).toBeNull();
    expect(handsPerHour(30, 1_200_000)).toBe(90);
    expect(handsPerHour(11, 360_000)).toBe(110);
    expect(handsPerHour(10, 288_000)).toBe(125);
    expect(handsPerHour(10, 288_001)).toBe(125);
    // 10 hands in 290,909 ms is 123.75… hands/hr.
    expect(handsPerHour(10, 290_909)).toBe(124);

    // Text.
    expect(clockText(0)).toBe('0:00');
    expect(clockText(-5)).toBe('0:00');
    expect(clockText(999)).toBe('0:00');
    expect(clockText(299_999)).toBe('4:59');
    expect(clockText(300_000)).toBe('5:00');
    expect(clockText(3_599_999)).toBe('59:59');
    expect(clockText(3_600_000)).toBe('1:00:00');
    expect(clockText(3_723_000)).toBe('1:02:03');
    expect(clockText(36_000_000)).toBe('10:00:00');
    expect(sessionClockText(300_000, 9)).toBe('Played 5:00');
    expect(sessionClockText(300_000, 10)).toBe('Played 5:00 · 120 hands/hr');
    expect(sessionClockText(0, 10)).toBe('Played 0:00');
    expect(sessionClockText(36_000_000, 80)).toBe('Played 10:00:00 · 8 hands/hr');
  });

  it('playingMs is written when given, validated when read and absent reads as 0', async () => {
    const table = seatSession();
    // Absent unless given: existing records are unchanged.
    const plain = sessionRecord(table, META);
    expect(Object.hasOwn(plain, 'playingMs')).toBe(false);
    expect(sessionRecord(table, { ...META, playingMs: 0 }).playingMs).toBe(0);
    const twenty = sessionRecord(table, { ...META, playingMs: 1_200_000 });
    expect(twenty.playingMs).toBe(1_200_000);
    expect({ ...twenty, playingMs: undefined }).toEqual({ ...plain, playingMs: undefined });

    // handWrite puts it on the session only; the hand record is the same as without it.
    const meta = { sessionId: SESSION_ID, startedAt: STARTED, completedAt: UPDATED };
    const without = handWrite(doneAt(50), meta);
    const withTime = handWrite(doneAt(50), { ...meta, playingMs: 900_000 });
    expect(withTime.session.playingMs).toBe(900_000);
    expect(Object.hasOwn(without.session, 'playingMs')).toBe(false);
    expect(withTime.record).toEqual(without.record);
    expect(Object.hasOwn(withTime.record, 'playingMs')).toBe(false);
    expect(parseSessionRecord(withTime.session)).toBe(withTime.session);

    // Read: absent, 0 and MAX_SAFE_INTEGER pass; anything else is rejected.
    for (const playingMs of [0, Number.MAX_SAFE_INTEGER]) {
      const record = { ...plain, playingMs };
      expect(parseSessionRecord(record)).toBe(record);
    }
    expect(parseSessionRecord(plain)).toBe(plain);
    for (const playingMs of BAD_VALUES) {
      expect(() => parseSessionRecord({ ...plain, playingMs })).toThrow(
        new RangeError('Invalid session record: playingMs'),
      );
      expect(() => sessionRecord(table, { ...META, playingMs: playingMs as number })).toThrow(
        new RangeError('Invalid session record: playingMs'),
      );
      expect(() => handWrite(doneAt(50), { ...meta, playingMs: playingMs as number })).toThrow(
        new RangeError('Invalid session record: playingMs'),
      );
    }

    // A record from before TASK-4.9 resumes at 0 (A-3).
    expect(elapsedMs(clockAt(plain.playingMs ?? 0), 0)).toBe(0);

    // A sit-and-go left early keeps its playing time with its finishing position.
    const sng = sessionRecord(seatSession({ gameType: 'sit-and-go' }), {
      ...META,
      playingMs: 600_000,
    });
    const left = withLeftFinishingPosition(sng);
    expect(left).not.toBe(sng);
    expect(left.playingMs).toBe(600_000);

    // Ending the session keeps the stored field.
    const store = openHandStore(new IDBFactory());
    await store.putSession(sessionRecord(table, { ...META, updatedAt: STARTED, playingMs: 0 }));
    const { record, session } = handWrite(
      { ...DONE, handNumber: 1 },
      { ...meta, playingMs: 45_000 },
    );
    await store.add(record, session);
    await store.endSession(SESSION_ID, new Date('2026-12-01T11:00:00Z'));
    const ended = await store.getSession(SESSION_ID);
    expect(ended?.endedAt).toBe('2026-12-01T11:00:00.000Z');
    expect(ended?.playingMs).toBe(45_000);
    // Eight handWrite calls (~50 ms each alone) plus IndexedDB: took 5.7 s on a loaded CI runner.
  }, 30_000);
});
