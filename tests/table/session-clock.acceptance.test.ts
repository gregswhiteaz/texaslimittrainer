import { describe, expect, it } from 'vitest';
import type { TableState } from '../../src/table/session';
import {
  clockAt,
  elapsedMs,
  handsCompleted,
  sessionClockText,
  startClock,
  stopClock,
} from '../../src/table/session-clock';
import { handWrite, parseSessionRecord, restoreSession } from '../../src/table/session-record';
import { userTableAfter } from '../support/table-scenarios';

// TASK-4.9 SPEC-05 (AC#6, AC#2): time paused between two 15-minute spells is left out of the time and the pace.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** A finished hand 50: Cal (seat 3) wins uncontested. */
const HAND_50: TableState = {
  ...userTableAfter(
    {},
    '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
  ),
  handNumber: 50,
};

describe('session clock acceptance', () => {
  it('50 hands in 15 minutes before and 15 minutes after a 1-hour pause read 100 hands per hour', () => {
    // In memory: 15 minutes, a 1-hour pause, 15 more minutes.
    let clock = startClock(clockAt(0), 0);
    clock = stopClock(clock, 15 * MINUTE);
    clock = startClock(clock, 15 * MINUTE + HOUR);
    const total = elapsedMs(clock, 30 * MINUTE + HOUR);
    expect(total).toBe(1_800_000);
    expect(sessionClockText(total, 50)).toBe('Played 30:00 · 100 hands/hr');

    // Through storage: hand 50 ends at 15 minutes of play; the session is resumed an hour later.
    const completedAt = new Date('2026-12-01T10:15:00Z');
    const { session } = handWrite(HAND_50, {
      sessionId: 'a'.repeat(32),
      startedAt: new Date('2026-12-01T10:00:00Z'),
      completedAt,
      playingMs: 15 * MINUTE,
    });
    const stored: unknown = JSON.parse(JSON.stringify(session));
    const record = parseSessionRecord(stored);
    expect(record.playingMs).toBe(900_000);
    const restored = restoreSession(stored);
    expect(handsCompleted(restored)).toBe(50);

    // The monotonic clock of the resumed table starts 1 h after updatedAt; 15 minutes are then played.
    const resumedAt = Date.parse(record.updatedAt) + HOUR;
    const resumed = startClock(clockAt(record.playingMs ?? 0), resumedAt);
    const after = elapsedMs(resumed, resumedAt + 15 * MINUTE);
    expect(after).toBe(1_800_000);
    expect(sessionClockText(after, handsCompleted(restored))).toBe('Played 30:00 · 100 hands/hr');
    expect(Date.parse(record.updatedAt)).toBe(completedAt.getTime());
  });
});
