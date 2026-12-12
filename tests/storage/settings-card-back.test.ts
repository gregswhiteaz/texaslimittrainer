import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { DB_NAME, SETTINGS_KEY, SETTINGS_STORE, openHandStore } from '../../src/storage/hand-store';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { cardBackOf } from '../../src/ui/settings/SettingsScreen';

// TASK-14.3 (REQ-101.5, REQ-101.6, D-2): the stored card back, its default and records saved before it.

const OLD_RECORD = {
  defaultSpeed: 'realistic',
  autoOpenReview: false,
  showOpponentStyles: true,
  fourColourDeck: true,
  botBanter: true,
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

const readRaw = (factory: IDBFactory) =>
  withDb(factory, (db) =>
    request(
      db.transaction(SETTINGS_STORE, 'readonly').objectStore(SETTINGS_STORE).get(SETTINGS_KEY),
    ),
  );

const putRaw = (factory: IDBFactory, value: unknown) =>
  withDb(factory, async (db) => {
    await request(
      db
        .transaction(SETTINGS_STORE, 'readwrite')
        .objectStore(SETTINGS_STORE)
        .put(value, SETTINGS_KEY),
    );
  });

describe('settings card back', () => {
  it('a fresh install stores Card back Blue', async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    expect(await store.count()).toBe(0);

    expect(await readRaw(factory)).toStrictEqual({
      defaultSpeed: 'rapid',
      autoOpenReview: true,
      showOpponentStyles: true,
      fourColourDeck: false,
      botBanter: true,
      cardBack: 'blue',
    });
    const settings = await store.readSettings();
    expect(settings.cardBack).toBe('blue');
    expect(cardBackOf(settings)).toBe('blue');
  });

  it('an old record without a card back loads as Blue and keeps its values', async () => {
    const factory = new IDBFactory();
    expect(await openHandStore(factory).count()).toBe(0);
    await putRaw(factory, OLD_RECORD);

    const store = openHandStore(factory);
    const settings = await store.readSettings();
    expect(settings).toStrictEqual({ ...OLD_RECORD, cardBack: 'blue' });
    expect(cardBackOf(settings)).toBe('blue');
    expect(await readRaw(factory)).toStrictEqual(OLD_RECORD);

    await store.writeSettings({ ...settings, botBanter: false });
    expect(await readRaw(factory)).toStrictEqual({
      ...OLD_RECORD,
      botBanter: false,
      cardBack: 'blue',
    });
  });

  it('Reset data turns a Logo card back into Blue', async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory);
    await store.writeSettings({ ...DEFAULT_SETTINGS, cardBack: 'logo' });
    const logo = await store.readSettings();
    expect(logo.cardBack).toBe('logo');
    expect(cardBackOf(logo)).toBe('logo');

    await store.deleteAllData();
    const reset = await store.readSettings();
    expect(reset).toEqual(DEFAULT_SETTINGS);
    expect(reset.cardBack).toBe('blue');
    expect(cardBackOf(reset)).toBe('blue');
    expect(cardBackOf(undefined)).toBe('blue');
  });
});
