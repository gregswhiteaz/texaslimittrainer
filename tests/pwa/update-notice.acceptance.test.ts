import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkUpdate } from '../../src/pwa/update-notice';
import { APP_VERSION_KEY, openHandStore } from '../../src/storage/hand-store';
import type { HandRecord } from '../../src/table/hand-record';
import { request, v1Fixture, withRawDb } from '../support/schema-fixture';

// TASK-13.8 (REQ-065.3): the last-run version against real (fake-indexeddb) storage. The first launch of a new
// version reports it once; the same version and a fresh install report nothing (AC#4, AC#5, AC#6).

afterEach(() => {
  vi.restoreAllMocks();
});

const storedVersion = (factory: IDBFactory): Promise<unknown> =>
  withRawDb(factory, 'tlh-trainer', (db) =>
    request(db.transaction('meta', 'readonly').objectStore('meta').get(APP_VERSION_KEY)),
  );

/** A raw version 5 database (the v5 store ladder) holding `hands` and `meta` entries. */
function seedV5(
  factory: IDBFactory,
  hands: readonly HandRecord[],
  meta: readonly [string, unknown][],
): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = factory.open('tlh-trainer', 5);
    open.onupgradeneeded = () => {
      const db = open.result;
      db.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      db.createObjectStore('sessions', { keyPath: 'sessionId' });
      db.createObjectStore('reports', { keyPath: 'sessionId' });
      db.createObjectStore('settings');
      db.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction(['hands', 'meta'], 'readwrite');
      for (const hand of hands) transaction.objectStore('hands').add(hand);
      for (const [key, value] of meta) transaction.objectStore('meta').put(value, key);
      transaction.oncomplete = () => {
        open.result.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

describe('Update notice acceptance (TASK-13.8)', () => {
  it('a fresh install records its version and reports no update', async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    expect(await checkUpdate(store, '1.0.1')).toBeNull();
    expect(await storedVersion(factory)).toEqual({ version: '1.0.1' });
  });

  it('the first launch after an update reports the new version once', async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    await store.writeLastRunVersion('1.0.0');
    expect(await checkUpdate(store, '1.0.1')).toBe('1.0.1');
    expect(await storedVersion(factory)).toEqual({ version: '1.0.1' });

    const put = vi.spyOn(IDBObjectStore.prototype, 'put');
    expect(await checkUpdate(openHandStore(factory), '1.0.1')).toBeNull();
    expect(put).toHaveBeenCalledTimes(0);
    expect(await storedVersion(factory)).toEqual({ version: '1.0.1' });
    // The spy does see this store's writes.
    await store.writeLastRunVersion('1.0.1');
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('runs after every migration of v5 data and leaves the migrated records intact', async () => {
    const factory = new IDBFactory();
    const hands = v1Fixture().records.slice(0, 3);
    await seedV5(factory, hands, [
      ['persistentStorage', { granted: true }],
      [APP_VERSION_KEY, { version: '1.0.0' }],
    ]);
    const store = openHandStore(factory);
    await store.ready();
    expect(await checkUpdate(store, '1.0.1')).toBe('1.0.1');

    const raw = await withRawDb(factory, 'tlh-trainer', async (db) => {
      const transaction = db.transaction(['hands', 'meta'], 'readonly');
      return {
        version: db.version,
        hands: await request(transaction.objectStore('hands').getAll()),
        meta: await request(transaction.objectStore('meta').getAll()),
      };
    });
    expect(raw).toEqual({
      version: 6,
      hands,
      meta: [{ version: '1.0.1' }, { granted: true }],
    });
    expect(await store.count()).toBe(3);
  });
});
