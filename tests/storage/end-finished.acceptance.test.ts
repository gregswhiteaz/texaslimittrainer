import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { DB_NAME, REPORTS_STORE, openHandStore } from '../../src/storage/hand-store';
import { seatSession } from '../../src/table/session';
import { handWrite, sessionRecord } from '../../src/table/session-record';
import { reportView } from '../../src/table/session-report';
import { sitAndGoFinished } from '../support/table-scenarios';

// TASK-5.12: Home ends a sit-and-go whose final hand stored a finishing position but whose end never ran.

const A = 'a'.repeat(32);
const B = 'b'.repeat(32);
const C = 'c'.repeat(32);
const D = 'd'.repeat(32);
const STARTED = new Date('2026-11-30T10:00:00.000Z');
const D_ENDED = new Date('2026-11-30T10:30:00.000Z');
const B_UPDATED = new Date('2026-11-30T10:40:00.000Z');
const C_UPDATED = new Date('2026-11-30T10:50:00.000Z');
const A_UPDATED = new Date('2026-11-30T11:00:00.000Z');

type Store = ReturnType<typeof openHandStore>;

/** Puts `stacks`' sit-and-go start record as `sessionId`, then adds its hand 1 with the session after it. */
async function storeSitAndGo(
  store: Store,
  sessionId: string,
  stacks: number[],
  completedAt: Date,
): Promise<void> {
  const finished = sitAndGoFinished(stacks);
  const start = { ...seatSession({ gameType: 'sit-and-go' }), handNumber: 1 };
  await store.putSession(
    sessionRecord(start, { sessionId, startedAt: STARTED, updatedAt: STARTED }),
  );
  const { record, session } = handWrite(finished, { sessionId, startedAt: STARTED, completedAt });
  await store.add(record, session);
}

/** Every value in the raw reports store. */
function rawReports(factory: IDBFactory): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const request = open.result
        .transaction(REPORTS_STORE, 'readonly')
        .objectStore(REPORTS_STORE)
        .getAll();
      request.onsuccess = () => {
        open.result.close();
        resolve(request.result as unknown[]);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

describe('end finished sessions storage acceptance', () => {
  it('ending finished sit-and-gos writes one report each and a second call writes nothing', async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    // (a) finished, unended: the user busted 3rd of 6.
    await storeSitAndGo(store, A, [0, 0, 0, 4210, 0, 4790], A_UPDATED);
    // (b) a paused cash session with 2 hands.
    await store.putSession(
      sessionRecord(
        { ...seatSession(), handNumber: 3 },
        { sessionId: B, startedAt: STARTED, updatedAt: B_UPDATED },
      ),
    );
    // (c) a running sit-and-go: the user still has chips.
    await storeSitAndGo(store, C, [0, 1979, 1500, 1500, 1500, 2521], C_UPDATED);
    // (d) an ended sit-and-go, 2nd of 6, with its report.
    await storeSitAndGo(store, D, [0, 0, 0, 0, 0, 9000], D_ENDED);
    await store.endSession(D, D_ENDED);

    const a = await store.getSession(A);
    const b = await store.getSession(B);
    const c = await store.getSession(C);
    const d = await store.getSession(D);
    expect(a?.finishingPosition).toBe(3);
    expect(a?.endedAt).toBeUndefined();
    expect(c?.finishingPosition).toBeUndefined();
    expect(d?.finishingPosition).toBe(2);
    expect(d?.endedAt).toBe(D_ENDED.toISOString());
    const trendBefore = await store.trendData();
    expect(trendBefore.finishes?.get(A)).toBe(3);

    const first = await store.endFinishedSessions();

    expect(first.rejected).toEqual([]);
    expect(first.reports).toHaveLength(1);
    const report = first.reports[0];
    expect(report).toMatchObject({
      sessionId: A,
      finishingPosition: 3,
      players: 6,
      cash: null,
      endedAt: a?.updatedAt,
    });
    expect(a?.updatedAt).toBe(A_UPDATED.toISOString());
    expect(reportView(report as NonNullable<typeof report>).tiles).toEqual([
      { key: 'finish', label: 'Result', value: '3rd of 6' },
    ]);
    expect(await store.getSession(A)).toEqual({ ...a, endedAt: a?.updatedAt });
    expect(await store.getReport(A)).toEqual(report);
    expect(await store.getSession(B)).toEqual(b);
    expect(await store.getSession(C)).toEqual(c);
    expect(await store.getSession(D)).toEqual(d);
    // The latest of (b) and (c) by updatedAt; (a) is never resumable.
    expect((await store.pausedSession()).session?.sessionId).toBe(C);
    expect((await store.latestReport()).report?.sessionId).toBe(A);
    const trendAfter = await store.trendData();
    expect(trendAfter.finishes?.get(A)).toBe(3);
    expect(trendAfter.sessionStarts.size).toBe(trendBefore.sessionStarts.size);

    const sessionsAfter = await Promise.all([A, B, C, D].map((id) => store.getSession(id)));
    const reportsAfter = [await store.getReport(A), await store.getReport(D)];
    const rawAfter = await rawReports(factory);
    expect(rawAfter).toHaveLength(2);

    expect(await store.endFinishedSessions()).toEqual({ reports: [], rejected: [] });

    expect(await Promise.all([A, B, C, D].map((id) => store.getSession(id)))).toEqual(
      sessionsAfter,
    );
    expect([await store.getReport(A), await store.getReport(D)]).toEqual(reportsAfter);
    expect(await rawReports(factory)).toEqual(rawAfter);
  });
});
