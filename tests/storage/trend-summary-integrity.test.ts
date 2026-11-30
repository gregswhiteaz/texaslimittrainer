import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, expect, it, vi } from 'vitest';
import { summaryKey, summaryRow } from '../../src/stats/trend-summary';
import { trendHand } from '../../src/stats/trends';
import { META_STORE, openHandStore, PERSISTENT_STORAGE_KEY } from '../../src/storage/hand-store';
import type { HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import { cashPool, cloneRecords } from '../support/stat-records';

// TASK-11.12 review round 1: a stored summary chunk is used only when it is consistent and stored under its own
// key (SPEC-07, SPEC-08), and a failed summary request never loses the hand write (D-3).

const DB = 'trend-summary-integrity';
const STAKE = CASH_STAKES[1] as Stake;
const SID = 'a'.repeat(32);

afterEach(() => {
  vi.restoreAllMocks();
});

function openRaw(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function putMeta(factory: IDBFactory, key: IDBValidKey, value: unknown): Promise<void> {
  const db = await openRaw(factory);
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(META_STORE, 'readwrite');
    transaction.objectStore(META_STORE).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function getMeta(factory: IDBFactory, key: IDBValidKey): Promise<unknown> {
  const db = await openRaw(factory);
  const value = await new Promise<unknown>((resolve, reject) => {
    const request = db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return value;
}

/** Three hands of one session, saved through the store, so chunk 0 of SID holds their summaries. */
async function seeded() {
  const factory = new IDBFactory();
  const store = openHandStore(factory, DB);
  const { records } = cloneRecords(cashPool(STAKE, 3), {
    sessionId: SID,
    startedAt: new Date(Date.UTC(2026, 10, 20, 9)),
    hands: 3,
    ended: true,
  });
  for (const record of records) await store.add(record);
  const chunk = {
    version: 1,
    sessionId: SID,
    chunk: 0,
    hands: records.map((r) => summaryRow(trendHand(r))),
  };
  expect(await getMeta(factory, summaryKey(SID, 0))).toEqual(chunk);
  return { factory, store, records, chunk };
}

it('a chunk with a WTSD above 100% row is rejected and rebuilt from the full records', async () => {
  const { factory, store, records, chunk } = await seeded();
  const style = {
    handsDealt: 1,
    voluntary: 1,
    preflopRaised: 0,
    postflopAggressive: 0,
    postflopCalls: 0,
    sawFlop: 0,
    showdowns: 1,
    showdownsWon: 1,
  };
  const tampered = { ...chunk, hands: chunk.hands.map((row) => ({ ...row, style })) };
  await putMeta(factory, summaryKey(SID, 0), tampered);

  expect((await store.trendData()).hands).toEqual(records.map(trendHand));
  await vi.waitFor(async () => expect(await getMeta(factory, summaryKey(SID, 0))).toEqual(chunk));
});

it('a chunk stored under another key is not used, and its own key is rebuilt', async () => {
  const { factory, store, records, chunk } = await seeded();
  const moved = { ...chunk, hands: chunk.hands.map((row) => ({ ...row, unhintedMajors: 7 })) };
  await putMeta(factory, summaryKey(SID, 0), 'garbage');
  await putMeta(factory, summaryKey(SID, 9), moved);
  await putMeta(factory, summaryKey('b'.repeat(32), 0), moved);

  expect((await store.trendData()).hands).toEqual(records.map(trendHand));
  await vi.waitFor(async () => expect(await getMeta(factory, summaryKey(SID, 0))).toEqual(chunk));
});

it('a failed summary put or get keeps the hand write and commits', async () => {
  const { factory, store, records } = await seeded();
  const first = records[0] as HandRecord;
  const original = { put: IDBObjectStore.prototype.put, get: IDBObjectStore.prototype.get };
  // `add` over an existing key fails asynchronously with a ConstraintError, after the request is issued.
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ) {
    return this.name === META_STORE ? this.add(value, key) : original.put.call(this, value, key);
  });
  const late = { ...first, handNumber: 4 };
  await store.add(late);
  expect(await store.get(SID, 4)).toEqual(late);

  vi.restoreAllMocks();
  await putMeta(factory, PERSISTENT_STORAGE_KEY, { granted: true });
  vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (
    this: IDBObjectStore,
    key: IDBValidKey | IDBKeyRange,
  ) {
    return this.name === META_STORE
      ? (this.add({}, PERSISTENT_STORAGE_KEY) as IDBRequest)
      : original.get.call(this, key);
  });
  const later = { ...first, handNumber: 5 };
  await store.add(later);
  vi.restoreAllMocks();
  expect(await store.get(SID, 5)).toEqual(later);
  expect(await getMeta(factory, PERSISTENT_STORAGE_KEY)).toEqual({ granted: true });
});
