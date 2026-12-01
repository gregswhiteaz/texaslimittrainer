import { describe, expect, it } from 'vitest';
import { seatSession } from '../../src/table/session';
import { handWrite, sessionRecord } from '../../src/table/session-record';
import {
  parseSessionReport,
  sessionReport,
  timeTiles,
  type SessionReport,
} from '../../src/table/session-report';
import { userTableAfter } from '../support/table-scenarios';

// TASK-10.11: the report shows the session's playing time and hands-per-hour pace (REQ-072.3).

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-12-01T10:00:00Z');
const LAST_HAND = new Date('2026-12-01T11:50:00Z');

/** Cal (seat 3) wins uncontested: a finished hand. */
const DONE = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
);

/** AC#1: 300 hands, 90 min at the table, written at 11:50 after a 20-minute pause. */
function ac1Report(): SessionReport {
  const record = sessionRecord(
    { ...seatSession(), handNumber: 301 },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: LAST_HAND, playingMs: 5_400_000 },
  );
  expect(record.handsPlayed).toBe(300);
  return sessionReport(record, LAST_HAND);
}

describe('session report time acceptance', () => {
  it('AC#1 300 hands over 1 h 30 min at the table with a 20 min pause shows 1 h 30 min and 200 hands per hour', () => {
    const report = ac1Report();
    expect(report.playingMs).toBe(5_400_000);
    expect(parseSessionReport(report)).toBe(report);
    expect(timeTiles(report)).toEqual([
      { key: 'time', label: 'Playing time', value: '1 h 30 min' },
      { key: 'pace', label: 'Hands per hour', value: '200' },
    ]);
    // The 110-minute wall-clock span (with the pause) is not the playing time.
    expect(Date.parse(report.endedAt) - Date.parse(report.startedAt)).toBe(6_600_000);
    expect(report.playingMs).not.toBe(6_600_000);
  });

  it('AC#2 a session closed after 45 min and resumed for 15 min shows 1 h 0 min', () => {
    const closed = sessionRecord(
      { ...seatSession(), handNumber: 20 },
      { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED, playingMs: 2_700_000 },
    );
    expect(closed.playingMs).toBe(2_700_000);
    // Resumed three hours later; the next completed hand carries 45 + 15 min of playing time.
    const resumedAt = new Date(STARTED.getTime() + 3 * 3_600_000);
    const { session } = handWrite(
      { ...DONE, handNumber: 20 },
      { sessionId: SESSION_ID, startedAt: STARTED, completedAt: resumedAt, playingMs: 3_600_000 },
    );
    const report = sessionReport(session, resumedAt);
    expect(report.playingMs).toBe(3_600_000);
    expect(timeTiles(report)[0]).toEqual({
      key: 'time',
      label: 'Playing time',
      value: '1 h 0 min',
    });
  });

  it('AC#3 a stored report reopened later shows the same playing time and hands per hour', () => {
    const report = ac1Report();
    const reopened = parseSessionReport(JSON.parse(JSON.stringify(report)));
    expect(timeTiles(reopened)).toEqual(timeTiles(report));
    expect(timeTiles(reopened).map((t) => t.value)).toEqual(['1 h 30 min', '200']);
  });
});
