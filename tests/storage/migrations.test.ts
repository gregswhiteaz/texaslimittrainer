import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { OPEN_TIMEOUT_MS, openHandStore } from '../../src/storage/hand-store';
import {
  APP_SCHEMA,
  checkSchema,
  type MigrationStep,
  type Schema,
} from '../../src/storage/migrations';
import {
  rawContents,
  seedV1,
  testSchema,
  v1Fixture,
  type Fixture,
} from '../support/schema-fixture';

// TASK-13.6: the migration runner — atomic upgrades (A-2), schema checks (A-5) and step chaining (A-1, A-4).

const step = (from: number, run: MigrationStep['run'] = (_, done) => done()): MigrationStep => ({
  from,
  run,
});

/** testSchema with step 2→3 replaced by `run`. */
function failingAt2(run: MigrationStep['run'], log: string[] = []): Schema {
  const { steps } = testSchema(log);
  return {
    version: 3,
    steps: [steps[0] as MigrationStep, steps[1] as MigrationStep, step(2, run)],
  };
}

async function expectV1(factory: IDBFactory, data: Fixture): Promise<void> {
  expect(await rawContents(factory, 'fixture')).toEqual({
    version: 1,
    names: ['hands', 'meta', 'reports', 'sessions', 'settings'],
    hands: data.records,
    sessions: data.sessions,
    reports: data.reports,
  });
}

describe('migrations (TASK-13.6)', () => {
  it('a failing step aborts the whole upgrade', async () => {
    const data = v1Fixture();
    const [first] = data.records as [Fixture['records'][number]];
    const failures: Record<string, Schema> = {
      throws: failingAt2(() => {
        throw new Error('step 2→3 failed');
      }),
      'put violating the key path': failingAt2(({ transaction }, done) => {
        transaction.objectStore('hands').put({ note: 'no key' });
        done();
      }),
      'failed request': failingAt2(({ transaction }, done) => {
        transaction.objectStore('hands').add(first).onsuccess = () => done();
      }),
      'change that throws': {
        version: 3,
        steps: [...testSchema([]).steps.slice(0, 1), step(1), ...testSchema([]).steps.slice(2)],
      },
    };
    for (const [name, schema] of Object.entries(failures)) {
      const factory = new IDBFactory();
      await seedV1(factory, 'fixture', data);
      const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, schema);
      await expect(store.ready(), name).rejects.toBeDefined();
      await expect(store.count(), name).rejects.toBeDefined();
      await expectV1(factory, data);

      const log: string[] = [];
      const working = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log));
      expect(await working.schemaVersions(), name).toMatchObject({ hands: 3 });
      expect(log, name).toEqual(['1→2', '2→3']);
      const raw = await rawContents(factory, 'fixture');
      expect(raw.version).toBe(3);
      expect(raw.hands).toEqual(data.records);
    }
    // Four upgrades of the 1,000-hand fixture and their rollbacks: ~2 s alone, more on a loaded machine.
  }, 30_000);

  it('schema checks and step chaining', async () => {
    const invalid = new RangeError('Invalid schema: steps');
    const malformed: [number, number[]][] = [
      [2, [0, 2]],
      [3, [0, 1, 1]],
      [2, [1, 0]],
      [3, [0, 1]],
      [3, [0, 1, 2, 3]],
    ];
    for (const [version, froms] of malformed) {
      const schema = { version, steps: froms.map((from) => step(from)) };
      expect(() => checkSchema(schema), String(froms)).toThrow(invalid);
    }
    expect(() => checkSchema({ version: 0, steps: [] })).toThrow(invalid);
    expect(() =>
      checkSchema({ version: 3, steps: [0, 1, 2].map((from) => step(from)) }),
    ).not.toThrow();
    expect(() => checkSchema(APP_SCHEMA)).not.toThrow();
    expect(() =>
      openHandStore(new IDBFactory(), 'bad', OPEN_TIMEOUT_MS, { version: 2, steps: [step(0)] }),
    ).toThrow(invalid);

    // A second done() is ignored: the next step runs once.
    const runs: string[] = [];
    const twice: Schema = {
      version: 3,
      steps: [
        step(0, ({ db }, done) => {
          db.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
          done();
        }),
        step(1, (_, done) => {
          done();
          done();
        }),
        step(2, (_, done) => {
          runs.push('2→3');
          done();
          done();
        }),
      ],
    };
    const factory = new IDBFactory();
    expect(await openHandStore(factory, 'twice', OPEN_TIMEOUT_MS, twice).count()).toBe(0);
    expect(runs).toEqual(['2→3']);

    // A step that never calls done() and makes no request: the open rejects.
    const later: string[] = [];
    const stuck: Schema = {
      version: 3,
      steps: [
        step(0),
        step(1, () => undefined),
        step(2, (_, done) => {
          later.push('2→3');
          done();
        }),
      ],
    };
    const store = openHandStore(factory, 'stuck', OPEN_TIMEOUT_MS, stuck);
    await expect(store.ready()).rejects.toThrow(new Error('Migration did not finish: step 1→2'));
    expect(later).toEqual([]);
  });
});
