import { IDBFactory } from 'fake-indexeddb';
import v8 from 'node:v8';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPEN_TIMEOUT_MS, openHandStore } from '../../src/storage/hand-store';
import {
  MigrationError,
  rewriteRecords,
  type MigrationStep,
  type Schema,
} from '../../src/storage/migrations';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { launchReady } from '../../src/ui/splash/launch';
import {
  failingAt2,
  rawContents,
  rawStores,
  request,
  seedV1,
  testSchema,
  throwingAt2,
  v1Fixture,
  withRawDb,
  type Fixture,
} from '../support/schema-fixture';

// TASK-13.7 (REQ-054.3): a failed migration rolls back every store, rejects with a MigrationError naming the
// step and its cause, and a working build migrates the same data later.

const STORES = ['hands', 'meta', 'reports', 'sessions', 'settings'];
const ok = (): Promise<void> => Promise.resolve();

afterEach(() => {
  vi.restoreAllMocks();
});

/** seedV1 plus a settings record and a persistent-storage meta record. */
async function seed(factory: IDBFactory, data: Fixture): Promise<void> {
  await seedV1(factory, 'fixture', data);
  await withRawDb(factory, 'fixture', async (db) => {
    const transaction = db.transaction(['settings', 'meta'], 'readwrite');
    await request(transaction.objectStore('settings').put({ ...DEFAULT_SETTINGS }, 'settings'));
    await request(transaction.objectStore('meta').put({ granted: true }, 'persistentStorage'));
  });
}

/** Seeds `data`, runs a launch with the throwingAt2 build and returns the store and its rejection. */
async function failedLaunch(factory: IDBFactory, data: Fixture) {
  await seed(factory, data);
  const before = await rawStores(factory, 'fixture');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const store = openHandStore(
    factory,
    'fixture',
    OPEN_TIMEOUT_MS,
    throwingAt2(new Error('step 2→3 failed')),
  );
  const failure = await launchReady(ok, () => store.ready()).catch((error: unknown) => error);
  return { before, store, failure };
}

describe('Migration failure acceptance (TASK-13.7)', () => {
  it('a failed migration leaves every store byte-identical at version 1', async () => {
    const factory = new IDBFactory();
    const { before, store, failure } = await failedLaunch(factory, v1Fixture());
    expect(failure).toBeInstanceOf(MigrationError);

    const after = await rawStores(factory, 'fixture');
    expect(after.version).toBe(1);
    expect(after.stores.map((s) => s.name)).toEqual(STORES);
    expect(Buffer.compare(v8.serialize(after), v8.serialize(before))).toBe(0);
    const hands = after.stores.find((s) => s.name === 'hands')?.values ?? [];
    expect(hands.length).toBeGreaterThan(0);
    expect(hands.some((hand) => 'fixtureV2' in (hand as object))).toBe(false);

    await expect(store.count()).rejects.toBe(failure);
    await expect(store.readSettings()).rejects.toBe(failure);
  }, 30_000);

  it('a working build migrates the same data after a failed launch', async () => {
    const factory = new IDBFactory();
    const data = v1Fixture();
    await failedLaunch(factory, data);

    const log: string[] = [];
    const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log));
    await expect(launchReady(ok, () => store.ready())).resolves.toBeUndefined();
    expect(log).toEqual(['1→2', '2→3']);
    expect(Object.values(await store.schemaVersions()).every((v) => v === 3)).toBe(true);
    expect(await rawContents(factory, 'fixture')).toEqual({
      version: 3,
      names: STORES,
      hands: data.records,
      sessions: data.sessions,
      reports: data.reports,
    });
  }, 30_000);

  it('the failing step and its error are logged and not swallowed', async () => {
    const data = v1Fixture();
    const [first] = data.records as [Fixture['records'][number]];
    const e = new Error('step 2→3 failed');
    const e2 = new Error('record rewrite failed');
    const { steps } = testSchema([]);
    const rewriteThrows: MigrationStep = {
      from: 1,
      run: ({ transaction }, done) => {
        rewriteRecords(
          transaction.objectStore('hands'),
          () => {
            throw e2;
          },
          done,
        );
      },
    };
    const cases: [string, Schema, number, (cause: unknown) => void][] = [
      ['step throws', throwingAt2(e), 2, (cause) => expect(cause).toBe(e)],
      [
        'rewrite throws',
        {
          version: 3,
          steps: [steps[0] as MigrationStep, rewriteThrows, steps[2] as MigrationStep],
        },
        1,
        (cause) => expect(cause).toBe(e2),
      ],
      [
        'add fails',
        failingAt2(({ transaction }, done) => {
          transaction.objectStore('hands').add(first).onsuccess = () => done();
        }),
        2,
        (cause) => expect(cause).toMatchObject({ name: 'ConstraintError' }),
      ],
    ];
    for (const [name, schema, from, checkCause] of cases) {
      const factory = new IDBFactory();
      await seedV1(factory, 'fixture', data);
      const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, schema);
      const failure = await store.ready().catch((error: unknown) => error);
      expect(failure, name).toBeInstanceOf(MigrationError);
      const error = failure as MigrationError;
      expect(error, name).toMatchObject({
        name: 'MigrationError',
        from,
        to: from + 1,
        message: `Migration failed: step ${from}→${from + 1}`,
      });
      expect((error.cause as Error).name, name).not.toBe('AbortError');
      checkCause(error.cause);

      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      await expect(
        launchReady(ok, () => store.ready()),
        name,
      ).rejects.toBe(error);
      expect(log, name).toHaveBeenCalledTimes(1);
      expect(log, name).toHaveBeenCalledWith(error.message, error.cause);

      const strategyError = new Error('strategy failed');
      await expect(
        launchReady(
          () => Promise.reject(strategyError),
          () => store.ready(),
        ),
        name,
      ).rejects.toBe(error);
      log.mockRestore();
    }
  }, 30_000);
});
