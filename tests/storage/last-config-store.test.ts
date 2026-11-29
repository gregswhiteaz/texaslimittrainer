import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  DB_NAME,
  DB_VERSION,
  LAST_CONFIG_KEY,
  META_STORE,
  PERSISTENT_STORAGE_KEY,
  openHandStore,
} from '../../src/storage/hand-store';
import { parseLastConfig, type LastConfig } from '../../src/table/last-config';

// TASK-2.10 SPEC-09: the last configuration lives in the meta store under 'lastConfig'.

const AC1: LastConfig = {
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  preset: 'Tough',
  styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
};
const SIT_AND_GO: LastConfig = {
  gameType: 'sit-and-go',
  players: 4,
  preset: 'Soft',
  styles: ['Calling station', 'Rock', 'Calling station'],
};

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

const readMeta = (factory: IDBFactory, key: string): Promise<unknown> =>
  withDb(factory, (db) =>
    request(db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(key)),
  );
const putMeta = (factory: IDBFactory, key: string, value: unknown): Promise<unknown> =>
  withDb(factory, (db) =>
    request(db.transaction(META_STORE, 'readwrite').objectStore(META_STORE).put(value, key)),
  );

describe('last configuration store (TASK-2.10)', () => {
  it('the last configuration is written to and read from the meta store', async () => {
    expect(DB_VERSION).toBe(5);
    expect(LAST_CONFIG_KEY).toBe('lastConfig');
    const factory = new IDBFactory();
    const store = openHandStore(factory);

    await expect(store.readLastConfig()).resolves.toBeNull();
    const names = await withDb(factory, async (db) => [...db.objectStoreNames]);
    expect(names).toEqual(['hands', 'meta', 'reports', 'sessions', 'settings']);

    await store.writePersistentStorage(true);
    await store.writeLastConfig(AC1);
    expect(await readMeta(factory, LAST_CONFIG_KEY)).toEqual(parseLastConfig(AC1));
    await expect(store.readLastConfig()).resolves.toEqual(parseLastConfig(AC1));

    await store.writeLastConfig(SIT_AND_GO);
    expect(await readMeta(factory, LAST_CONFIG_KEY)).toEqual(SIT_AND_GO);
    await expect(store.readLastConfig()).resolves.toEqual(SIT_AND_GO);
    expect(await readMeta(factory, PERSISTENT_STORAGE_KEY)).toEqual({ granted: true });

    await putMeta(factory, LAST_CONFIG_KEY, {
      ...AC1,
      players: 6,
      styles: AC1.styles.slice(3),
      stake: { smallBet: 5, bigBet: 10 },
    });
    await expect(store.readLastConfig()).resolves.toMatchObject({
      players: 6,
      stake: { smallBet: 4, bigBet: 8 },
    });

    await putMeta(factory, LAST_CONFIG_KEY, { ...AC1, players: 11 });
    await expect(store.readLastConfig()).rejects.toThrow(
      new RangeError('Invalid last configuration: players'),
    );
    await expect(store.readLastConfig()).rejects.toBeInstanceOf(RangeError);
  });
});
