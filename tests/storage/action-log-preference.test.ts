import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { parseActionLogPreference } from '../../src/storage/action-log-preference';
import {
  ACTION_LOG_KEY,
  DB_NAME,
  LAST_CONFIG_KEY,
  META_STORE,
  PERSISTENT_STORAGE_KEY,
  openHandStore,
} from '../../src/storage/hand-store';

// TASK-4.3 (REQ-023.4): the action log's collapsed flag is one { collapsed } record in the `meta` store.

/** Opens `DB_NAME` at its current version, runs `body` and closes it. */
function withDb<T>(factory: IDBFactory, body: (db: IDBDatabase) => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME);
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

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

const rawMeta = (factory: IDBFactory, key: string): Promise<unknown> =>
  withDb(factory, (db) =>
    request(db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(key)),
  );

const putMeta = (factory: IDBFactory, key: string, value: unknown): Promise<unknown> =>
  withDb(factory, (db) =>
    request(db.transaction(META_STORE, 'readwrite').objectStore(META_STORE).put(value, key)),
  );

describe('action log preference (TASK-4.3)', () => {
  it('parseActionLogPreference accepts only a boolean collapsed', () => {
    expect(ACTION_LOG_KEY).toBe('actionLog');
    expect(parseActionLogPreference({ collapsed: true })).toBe(true);
    expect(parseActionLogPreference({ collapsed: false, extra: 1 })).toBe(false);
    for (const value of [undefined, null, [], {}, { collapsed: 'yes' }, { collapsed: 1 }, true]) {
      expect(parseActionLogPreference(value), JSON.stringify(value)).toBeNull();
    }
  });

  it('the meta store keeps the collapsed flag across store instances', async () => {
    const factory = new IDBFactory();
    const first = openHandStore(factory);
    await expect(first.readActionLogCollapsed()).resolves.toBeNull();
    expect(await rawMeta(factory, ACTION_LOG_KEY)).toBeUndefined();
    await first.writePersistentStorage(true);
    const lastConfig = { gameType: 'cash', untouched: true };
    await putMeta(factory, LAST_CONFIG_KEY, lastConfig);

    await first.writeActionLogCollapsed(true);
    await expect(openHandStore(factory).readActionLogCollapsed()).resolves.toBe(true);
    expect(await rawMeta(factory, ACTION_LOG_KEY)).toEqual({ collapsed: true });

    await first.writeActionLogCollapsed(false);
    await expect(openHandStore(factory).readActionLogCollapsed()).resolves.toBe(false);
    expect(await rawMeta(factory, ACTION_LOG_KEY)).toEqual({ collapsed: false });

    await putMeta(factory, ACTION_LOG_KEY, { collapsed: 1 });
    await expect(openHandStore(factory).readActionLogCollapsed()).resolves.toBeNull();

    expect(await rawMeta(factory, PERSISTENT_STORAGE_KEY)).toEqual({ granted: true });
    expect(await rawMeta(factory, LAST_CONFIG_KEY)).toEqual(lastConfig);
  });
});
