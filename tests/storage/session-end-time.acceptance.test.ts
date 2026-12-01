import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openHandStore } from '../../src/storage/hand-store';
import { seatSession } from '../../src/table/session';
import { handWrite, sessionRecord } from '../../src/table/session-record';
import { timeTiles, type SessionReport } from '../../src/table/session-report';
import { sitAndGoFinished, userTableAfter } from '../support/table-scenarios';

// TASK-10.11: every report write path copies the session record's playingMs onto the stored report.

const A = 'a'.repeat(32);
const B = 'b'.repeat(32);
const C = 'c'.repeat(32);
const D = 'd'.repeat(32);
const E = 'e'.repeat(32);
const STARTED = new Date('2026-12-01T10:00:00.000Z');
const C_UPDATED = new Date('2026-12-01T10:30:00.000Z');
const B_UPDATED = new Date('2026-12-01T10:40:00.000Z');
const HAND_DONE = new Date('2026-12-01T10:45:00.000Z');
const ENDED = new Date('2026-12-01T11:00:00.000Z');

/** Cal (seat 3) wins uncontested: a finished hand 1. */
const DONE = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
);

type Store = ReturnType<typeof openHandStore>;

/** A start record (playingMs 0 unless `playingMs` is undefined), then hand 1 written by handWrite. */
async function playOneHand(
  store: Store,
  sessionId: string,
  playingMs: number | undefined,
): Promise<void> {
  await store.putSession(
    sessionRecord(
      { ...seatSession(), handNumber: 1 },
      {
        sessionId,
        startedAt: STARTED,
        updatedAt: STARTED,
        ...(playingMs === undefined ? {} : { playingMs: 0 }),
      },
    ),
  );
  const { record, session } = handWrite(
    { ...DONE, handNumber: 1 },
    { sessionId, startedAt: STARTED, completedAt: HAND_DONE, playingMs },
  );
  await store.add(record, session);
}

/** The report `pending` resolves to; fails the test when it is null. */
async function ended(pending: Promise<SessionReport | null>): Promise<SessionReport> {
  const report = await pending;
  expect(report).not.toBeNull();
  return report as SessionReport;
}

/** A paused cash session of 5 hands. */
function paused(sessionId: string, updatedAt: Date, playingMs: number) {
  return sessionRecord(
    { ...seatSession(), handNumber: 6 },
    { sessionId, startedAt: STARTED, updatedAt, playingMs },
  );
}

describe('session end time storage acceptance', () => {
  it("every end path stores the session's playing time on its report", async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);

    // (a) endSession, then getReport and a relaunch.
    await playOneHand(store, A, 2_700_000);
    const a = await ended(store.endSession(A, ENDED));
    expect(a.playingMs).toBe(2_700_000);
    const storedA = await ended(store.getReport(A));
    expect(storedA.playingMs).toBe(2_700_000);
    expect(timeTiles(storedA)).toEqual(timeTiles(a));
    expect(timeTiles(a)).toEqual([{ key: 'time', label: 'Playing time', value: '45 min' }]);
    const relaunched = await openHandStore(factory).getReport(A);
    expect(relaunched).toEqual(a);

    // (b) endPausedSessions: B at `now`, the older C at its own updatedAt.
    await store.putSession(paused(B, B_UPDATED, 3_600_000));
    await store.putSession(paused(C, C_UPDATED, 600_000));
    const { report: b, rejected } = await store.endPausedSessions(B, ENDED);
    expect(rejected).toEqual([]);
    expect(b?.playingMs).toBe(3_600_000);
    const c = await store.getReport(C);
    expect(c?.endedAt).toBe(C_UPDATED.toISOString());
    expect(c?.playingMs).toBe(600_000);

    // (c) endFinishedSessions: a sit-and-go whose final hand stored a finishing position.
    await store.putSession(
      sessionRecord(
        { ...seatSession({ gameType: 'sit-and-go' }), handNumber: 1 },
        { sessionId: D, startedAt: STARTED, updatedAt: STARTED, playingMs: 0 },
      ),
    );
    const finished = handWrite(sitAndGoFinished([0, 0, 0, 4210, 0, 4790]), {
      sessionId: D,
      startedAt: STARTED,
      completedAt: HAND_DONE,
      playingMs: 1_800_000,
    });
    await store.add(finished.record, finished.session);
    const { reports } = await store.endFinishedSessions();
    expect(reports).toHaveLength(1);
    expect(reports[0]?.sessionId).toBe(D);
    expect(reports[0]?.playingMs).toBe(1_800_000);
    expect(reports[0]?.finishingPosition).toBe(3);
    expect((await store.getReport(D))?.playingMs).toBe(1_800_000);

    // (d) A record without playingMs gives a report without it, and no Time and pace tiles.
    await playOneHand(store, E, undefined);
    const e = await ended(store.endSession(E, ENDED));
    expect('playingMs' in e).toBe(false);
    expect(timeTiles(e)).toEqual([]);
    expect('playingMs' in (await ended(store.getReport(E)))).toBe(false);
  });
});
