import { IDBDatabase, IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { replayCodeFromWords, type ReplayCode } from '../../src/engine/deck';
import { DB_NAME, META_STORE, openHandStore } from '../../src/storage/hand-store';
import { seatSession } from '../../src/table/session';
import { handWrite, sessionRecord } from '../../src/table/session-record';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { playSession } from '../support/session-play';

// TASK-12.4 SPEC-09, SPEC-10: deleteAllData clears every store in one transaction, all or nothing.

const ENDED = 'a'.repeat(32);
const PAUSED = 'b'.repeat(32);
const STARTED = new Date('2026-11-20T08:00:00.000Z');
const STORES = ['hands', 'meta', 'reports', 'sessions', 'settings'];
const codeFor = (hand: number): ReplayCode => replayCodeFromWords([0x9e3779b9, hand, 2, 3]);

type Store = ReturnType<typeof openHandStore>;

/** Writes the start record and `hands` hands of session `sessionId`, as the app does. */
async function play(store: Store, sessionId: string, hands: number): Promise<void> {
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

/** A store holding data in every store: an ended session with its report, a paused session, changed settings
 *  and every meta record (persistent storage, last configuration, action log, trend summary). */
async function seeded(): Promise<{ factory: IDBFactory; store: Store }> {
  const factory = new IDBFactory();
  const store = openHandStore(factory);
  await play(store, ENDED, 3);
  await store.endSession(ENDED, new Date(STARTED.getTime() + 3_600_000));
  await play(store, PAUSED, 2);
  await store.writeSettings({
    defaultSpeed: 'realistic',
    autoOpenReview: false,
    showOpponentStyles: false,
    fourColourDeck: true,
    botBanter: false,
    cardBack: 'blue',
  });
  await store.writePersistentStorage(true);
  await store.writeLastConfig({
    gameType: 'cash',
    players: 9,
    stake: { smallBet: 10, bigBet: 20 },
    preset: 'Tough',
    styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
  });
  await store.writeActionLogCollapsed(true);
  return { factory, store };
}

/** Every store's `[key, value]` pairs, read with a cursor. */
function allEntries(factory: IDBFactory): Promise<Record<string, [IDBValidKey, unknown][]>> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const names = Array.from(db.objectStoreNames);
      const transaction = db.transaction(names, 'readonly');
      const all: Record<string, [IDBValidKey, unknown][]> = {};
      for (const name of names) {
        const entries: [IDBValidKey, unknown][] = [];
        all[name] = entries;
        const cursor = transaction.objectStore(name).openCursor();
        cursor.onsuccess = () => {
          const at = cursor.result;
          if (at === null) return;
          entries.push([at.key, at.value]);
          at.continue();
        };
      }
      transaction.oncomplete = () => {
        db.close();
        resolve(all);
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('deleteAllData (TASK-12.4)', () => {
  it('deleteAllData empties every store in one transaction', async () => {
    const { factory, store } = await seeded();
    const before = await allEntries(factory);
    expect(Object.keys(before).sort()).toEqual(STORES);
    for (const name of STORES) expect(before[name]?.length, name).toBeGreaterThan(0);
    const metaKeys = (before[META_STORE] ?? []).map(([key]) => key);
    expect(metaKeys).toEqual(
      expect.arrayContaining(['persistentStorage', 'lastConfig', 'actionLog']),
    );
    expect(metaKeys.some((key) => Array.isArray(key))).toBe(true);

    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    await store.deleteAllData();
    const writes = transaction.mock.calls.filter(([, mode]) => mode === 'readwrite');
    expect(writes).toHaveLength(1);
    expect(Array.from(writes[0]?.[0] ?? []).sort()).toEqual(STORES);
    expect(writes[0]?.[2]).toEqual({ durability: 'strict' });
    transaction.mockRestore();

    const after = await allEntries(factory);
    expect(after).toEqual(Object.fromEntries(STORES.map((name) => [name, []])));
    await expect(store.readSettings()).resolves.toEqual(DEFAULT_SETTINGS);
    await expect(store.readLastConfig()).resolves.toBeNull();
    await expect(store.readActionLogCollapsed()).resolves.toBeNull();
    await expect(store.readPersistentStorage()).resolves.toBeNull();
    expect((await store.pausedSession()).session).toBeNull();
    expect((await store.latestReport()).report).toBeNull();
    await expect(store.count()).resolves.toBe(0);
  });

  it('a failure part-way through deletes nothing', async () => {
    const { factory, store } = await seeded();
    const before = await allEntries(factory);
    const clear = IDBObjectStore.prototype.clear;
    // Aborts the transaction once the meta clear has succeeded, after hands was cleared too.
    vi.spyOn(IDBObjectStore.prototype, 'clear').mockImplementation(function (this: IDBObjectStore) {
      const request = clear.call(this);
      if (this.name === META_STORE)
        request.addEventListener('success', () => this.transaction.abort());
      return request;
    });
    await expect(store.deleteAllData()).rejects.toMatchObject({ name: 'AbortError' });
    vi.restoreAllMocks();

    expect(await allEntries(factory)).toEqual(before);
  });
});
