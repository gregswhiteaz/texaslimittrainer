import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  DB_NAME,
  REPORTS_STORE,
  SESSIONS_STORE,
  openHandStore,
} from '../../src/storage/hand-store';
import { seatSession } from '../../src/table/session';
import { handWrite, parseSessionRecord, sessionRecord } from '../../src/table/session-record';
import { cloneSitAndGo, sitAndGoPool } from '../support/stat-records';
import { sitAndGoFinished } from '../support/table-scenarios';

const A = 'a'.repeat(32);
const CASH = 'c'.repeat(32);
const SNG = '5'.repeat(32);
const INVALID = '6'.repeat(32);
const EMPTY = '7'.repeat(32);
const STARTED = new Date('2026-11-30T10:00:00.000Z');
const UPDATED = new Date('2026-11-30T11:00:00.000Z');
const NOW = new Date('2026-11-30T11:00:01.000Z');

type Store = ReturnType<typeof openHandStore>;

/** Every raw value in `store` of `factory`'s database. */
function raw(factory: IDBFactory, store: string): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const request = open.result.transaction(store, 'readonly').objectStore(store).getAll();
      request.onsuccess = () => {
        open.result.close();
        resolve(request.result as unknown[]);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

/** A store holding only (a): a 6-player sit-and-go finished 3rd of 6 at hand 1, unended. */
async function finishedOnly(): Promise<{ factory: IDBFactory; store: Store }> {
  const factory = new IDBFactory();
  const store = openHandStore(factory);
  const start = { ...seatSession({ gameType: 'sit-and-go' }), handNumber: 1 };
  await store.putSession(
    sessionRecord(start, { sessionId: A, startedAt: STARTED, updatedAt: STARTED }),
  );
  const { record, session } = handWrite(sitAndGoFinished([0, 0, 0, 4210, 0, 4790]), {
    sessionId: A,
    startedAt: STARTED,
    completedAt: UPDATED,
  });
  expect(session.finishingPosition).toBe(3);
  await store.add(record, session);
  return { factory, store };
}

/** Stores the SPEC-05 left-over sit-and-go (3 hands, 4th of 6, updatedAt 2026-11-20T09:00:03Z). */
async function storeLeftOver(store: Store): Promise<void> {
  const { records, session } = cloneSitAndGo(
    sitAndGoPool(3),
    { sessionId: SNG, startedAt: new Date('2026-11-20T09:00:00.000Z'), hands: 3, ended: false },
    4,
  );
  expect(session.updatedAt).toBe('2026-11-20T09:00:03.000Z');
  for (const record of records) await store.add(record);
  await store.putSession(session);
}

describe('endFinishedSessions', () => {
  it('concurrent ends of a finished sit-and-go store exactly one report', async () => {
    const twice = await finishedOnly();
    const [one, two] = await Promise.allSettled([
      twice.store.endFinishedSessions(),
      twice.store.endFinishedSessions(),
    ]);
    if (one.status !== 'fulfilled' || two.status !== 'fulfilled') throw new Error('rejected');
    expect(one.value.rejected).toEqual([]);
    expect(two.value.rejected).toEqual([]);
    expect(one.value.reports.length + two.value.reports.length).toBe(1);
    expect(await raw(twice.factory, REPORTS_STORE)).toHaveLength(1);

    const { factory, store } = await finishedOnly();
    const [finished, ended] = await Promise.allSettled([
      store.endFinishedSessions(),
      store.endSession(A, NOW),
    ]);
    if (finished.status !== 'fulfilled') throw new Error('endFinishedSessions rejected');
    expect(finished.value.rejected).toEqual([]);
    const reports = (await raw(factory, REPORTS_STORE)) as { sessionId: string; endedAt: string }[];
    expect(reports).toHaveLength(1);
    expect(reports[0]?.sessionId).toBe(A);
    const endedAt = (await store.getSession(A))?.endedAt;
    expect([UPDATED.toISOString(), NOW.toISOString()]).toContain(endedAt);
    expect(reports[0]?.endedAt).toBe(endedAt);
    if (ended.status === 'rejected') {
      expect(ended.reason).toBeInstanceOf(DOMException);
      expect((ended.reason as DOMException).name).toBe('ConstraintError');
    }
  });

  it('a left-over finished sit-and-go is ended at its last hand and invalid or 0-hand records are untouched', async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    const cashEnded = new Date('2026-11-21T10:00:00.000Z');
    await store.putSession(
      sessionRecord(
        { ...seatSession(), handNumber: 3 },
        { sessionId: CASH, startedAt: STARTED, updatedAt: STARTED },
      ),
    );
    const cashReport = await store.endSession(CASH, cashEnded);
    await storeLeftOver(store);
    const invalid = {
      ...sessionRecord(seatSession({ gameType: 'sit-and-go' }), {
        sessionId: INVALID,
        startedAt: STARTED,
        updatedAt: STARTED,
      }),
      handsPlayed: 2,
      finishingPosition: 0,
    };
    expect(() => parseSessionRecord(invalid)).toThrow(RangeError);
    await store.putSession(invalid as never);
    const empty = {
      ...sessionRecord(seatSession({ gameType: 'sit-and-go' }), {
        sessionId: EMPTY,
        startedAt: STARTED,
        updatedAt: STARTED,
      }),
      finishingPosition: 2,
    };
    await store.putSession(empty);
    expect(await store.getSession(EMPTY)).toEqual(empty);

    const result = await store.endFinishedSessions();

    expect(result.rejected).toEqual([]);
    expect(result.reports).toHaveLength(1);
    expect(result.reports[0]).toMatchObject({
      sessionId: SNG,
      endedAt: '2026-11-20T09:00:03.000Z',
      handsPlayed: 3,
      finishingPosition: 4,
    });
    expect((await store.latestReport()).report).toEqual(cashReport);
    const sessions = (await raw(factory, SESSIONS_STORE)) as { sessionId: string }[];
    expect(sessions.find((s) => s.sessionId === INVALID)).toEqual(invalid);
    expect(await store.getSession(EMPTY)).toEqual(empty);
    expect(await store.getReport(EMPTY)).toBeNull();

    const alone = openHandStore(new IDBFactory());
    await storeLeftOver(alone);
    await alone.endFinishedSessions();
    expect((await alone.latestReport()).report?.sessionId).toBe(SNG);
  });
});
