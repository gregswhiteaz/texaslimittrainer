import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { DB_NAME, SETTINGS_KEY, SETTINGS_STORE, openHandStore } from '../../src/storage/hand-store';
import { DEFAULT_SETTINGS } from '../../src/table/settings';

// TASK-12.5 (SPEC-06, A-4): the Settings Default speed is written through writeSettings and read at the next launch.

/** The settings record exactly as stored, read without parseSettings. */
function rawSettings(factory: IDBFactory): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const get = db.transaction(SETTINGS_STORE).objectStore(SETTINGS_STORE).get(SETTINGS_KEY);
      get.onsuccess = () => {
        db.close();
        resolve(get.result);
      };
      get.onerror = () => {
        db.close();
        reject(get.error);
      };
    };
  });
}

it('writeSettings stores the default speed for the next launch and rejects an unknown speed', async () => {
  const factory = new IDBFactory();
  const store = openHandStore(factory);
  const realistic = { ...DEFAULT_SETTINGS, defaultSpeed: 'realistic' } as const;

  await store.writeSettings(realistic);
  expect(await store.readSettings()).toEqual(realistic);
  expect(await openHandStore(factory).readSettings()).toEqual(realistic);

  await expect(
    store.writeSettings({ ...DEFAULT_SETTINGS, defaultSpeed: 'fast' } as never),
  ).rejects.toThrow(new RangeError('Invalid settings: defaultSpeed'));
  expect(await rawSettings(factory)).toMatchObject({ defaultSpeed: 'realistic' });
});
