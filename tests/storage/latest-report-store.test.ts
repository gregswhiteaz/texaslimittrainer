import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { replayCodeFromWords, type ReplayCode } from '../../src/engine/deck';
import { DB_NAME, DB_VERSION, REPORTS_STORE, openHandStore } from '../../src/storage/hand-store';
import type { HandStore } from '../../src/table/hand-record';
import { seatSession } from '../../src/table/session';
import { handWrite, sessionRecord } from '../../src/table/session-record';
import { playSession } from '../support/session-play';

// TASK-2.16 SPEC-07: latestReport() reads the latest stored report from the reports store.

const SESSION_A = 'a'.repeat(32);
const SESSION_B = 'b'.repeat(32);
const STARTED = new Date('2026-11-20T08:00:00.000Z');
const codeFor = (hand: number): ReplayCode => replayCodeFromWords([0x9e3779b9, hand, 2, 3]);

/** Writes the start record and `hands` hands of session `sessionId`, as the app does. */
async function play(store: HandStore, sessionId: string, hands: number): Promise<void> {
  const start = seatSession();
  await store.putSession(
    sessionRecord(start, { sessionId, startedAt: STARTED, updatedAt: STARTED }),
  );
  for (const done of playSession(start, hands, codeFor)) {
    const { record, session } = handWrite(done, {
      sessionId,
      startedAt: STARTED,
      completedAt: new Date(STARTED.getTime() + done.handNumber * 60_000),
    });
    await store.add(record, session);
  }
}

/** Opens `DB_NAME`, runs `body` and closes it. */
function withDb<T>(factory: IDBFactory, body: (db: IDBDatabase) => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME, DB_VERSION);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      body(open.result).then(
        (value) => {
          open.result.close();
          resolve(value);
        },
        (error: unknown) => {
          open.result.close();
          reject(error instanceof Error ? error : new Error(String(error)));
        },
      );
    };
  });
}

describe('latest report store (TASK-2.16)', () => {
  it('latestReport returns the latest stored session report', async () => {
    expect(DB_VERSION).toBe(6);
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    await expect(store.latestReport()).resolves.toEqual({ report: null, rejected: [] });

    await play(store, SESSION_A, 2);
    await play(store, SESSION_B, 3);
    await store.endSession(SESSION_A, new Date('2026-11-21T10:00:00.000Z'));
    await store.endSession(SESSION_B, new Date('2026-11-20T10:00:00.000Z'));
    const reportA = await store.getReport(SESSION_A);
    expect(reportA).not.toBeNull();

    const latest = await store.latestReport();
    expect(latest.report).toEqual(reportA);
    expect(latest.rejected).toEqual([]);

    await withDb(
      factory,
      (db) =>
        new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(REPORTS_STORE, 'readwrite');
          transaction.objectStore(REPORTS_STORE).put({ sessionId: 'e'.repeat(32) });
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        }),
    );
    const withInvalid = await store.latestReport();
    expect(withInvalid.report).toEqual(reportA);
    expect(withInvalid.rejected).toHaveLength(1);
    expect(withInvalid.rejected[0]).toBeInstanceOf(RangeError);

    const relaunched = await openHandStore(factory).latestReport();
    expect(relaunched.report).toEqual(reportA);
    expect(relaunched.rejected).toHaveLength(1);

    const names = await withDb(factory, async (db) => [...db.objectStoreNames]);
    expect(names).toEqual(['hands', 'meta', 'reports', 'sessions', 'settings']);
  });
});
