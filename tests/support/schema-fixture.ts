import { rewriteRecords, type MigrationStep, type Schema } from '../../src/storage/migrations';
import type { HandRecord } from '../../src/table/hand-record';
import type { SessionRecord } from '../../src/table/session-record';
import { sessionReport, type SessionReport } from '../../src/table/session-report';
import { mixedGrades, statRecords, type StatSession } from './stat-records';

// TASK-13.6: a fixture "test build" schema at versions 1 → 2 → 3, and version-1 data for it: 1,000 hand records
// in 5 sessions (4 ended, 1 paused) and one report per ended session.

export const FIXTURE_SESSIONS: readonly StatSession[] = [300, 250, 200, 150, 100].map(
  (hands, i) => ({
    sessionId: String(i + 1).repeat(32),
    startedAt: new Date(Date.UTC(2026, 9, 1 + i)),
    hands,
    ended: i < 4,
  }),
);

export interface Fixture {
  readonly records: HandRecord[];
  readonly sessions: SessionRecord[];
  readonly reports: SessionReport[];
}

export function v1Fixture(): Fixture {
  const { records, sessions } = statRecords(FIXTURE_SESSIONS, mixedGrades);
  const reports = sessions.flatMap((session) =>
    session.endedAt === undefined || session.endedAt === null
      ? []
      : [
          sessionReport(
            session,
            new Date(session.endedAt),
            records.filter((r) => r.sessionId === session.sessionId),
          ),
        ],
  );
  return { records, sessions, reports };
}

/** The app's object stores, all created at fixture version 1. */
function createStores(db: IDBDatabase): void {
  db.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
  db.createObjectStore('sessions', { keyPath: 'sessionId' });
  db.createObjectStore('reports', { keyPath: 'sessionId' });
  db.createObjectStore('settings');
  db.createObjectStore('meta');
}

/** The fixture schema (v3): 0→1 creates the stores, 1→2 adds `fixtureV2: true` to every hand record, 2→3 throws
 *  on a hand record without it and otherwise deletes it. Each pushes its label to `log` as it calls done. */
export function testSchema(log: string[]): Schema {
  const steps: MigrationStep[] = [
    {
      from: 0,
      run: ({ db }, done) => {
        createStores(db);
        log.push('0→1');
        done();
      },
    },
    {
      from: 1,
      run: ({ transaction }, done) => {
        rewriteRecords(
          transaction.objectStore('hands'),
          (value) => ({ ...(value as object), fixtureV2: true }),
          () => {
            log.push('1→2');
            done();
          },
        );
      },
    },
    {
      from: 2,
      run: ({ transaction }, done) => {
        rewriteRecords(
          transaction.objectStore('hands'),
          (value) => {
            const { fixtureV2, ...rest } = value as Record<string, unknown>;
            if (fixtureV2 !== true) throw new Error('Hand record not migrated to v2');
            return rest;
          },
          () => {
            log.push('2→3');
            done();
          },
        );
      },
    },
  ];
  return { version: 3, steps };
}

/** testSchema with step 2→3 replaced by `run` (TASK-13.7: shared by the migration tests). */
export function failingAt2(run: MigrationStep['run'], log: string[] = []): Schema {
  const { steps } = testSchema(log);
  return {
    version: 3,
    steps: [steps[0] as MigrationStep, steps[1] as MigrationStep, { from: 2, run }],
  };
}

/** The broken test build: step 1→2 rewrites every hand, step 2→3 throws `error` synchronously. */
export function throwingAt2(error: Error): Schema {
  return failingAt2(() => {
    throw error;
  });
}

export function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** Opens `name` at its current version (no upgrade), runs `body` and closes it. */
export function withRawDb<T>(
  factory: IDBFactory,
  name: string,
  body: (db: IDBDatabase) => Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = factory.open(name);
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

export interface RawContents {
  readonly version: number;
  readonly names: string[];
  readonly hands: unknown[];
  readonly sessions: unknown[];
  readonly reports: unknown[];
}

/** The raw database version, store names and every hand, session and report value. */
export function rawContents(factory: IDBFactory, name: string): Promise<RawContents> {
  return withRawDb(factory, name, async (db) => {
    const transaction = db.transaction(['hands', 'sessions', 'reports'], 'readonly');
    return {
      version: db.version,
      names: [...db.objectStoreNames],
      hands: await request(transaction.objectStore('hands').getAll()),
      sessions: await request(transaction.objectStore('sessions').getAll()),
      reports: await request(transaction.objectStore('reports').getAll()),
    };
  });
}

/** Creates `name` at fixture version 1 holding `fixture`. */
export function seedV1(factory: IDBFactory, name: string, fixture: Fixture): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = factory.open(name, 1);
    open.onupgradeneeded = () => createStores(open.result);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction(['hands', 'sessions', 'reports'], 'readwrite');
      for (const record of fixture.records) transaction.objectStore('hands').add(record);
      for (const session of fixture.sessions) transaction.objectStore('sessions').add(session);
      for (const report of fixture.reports) transaction.objectStore('reports').add(report);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

export interface RawStores {
  readonly version: number;
  /** Every object store in name order, with all its keys and values. */
  readonly stores: {
    readonly name: string;
    readonly keys: IDBValidKey[];
    readonly values: unknown[];
  }[];
}

/** The raw database version and every key and value of every object store, read without upgrading. */
export function rawStores(factory: IDBFactory, name: string): Promise<RawStores> {
  return withRawDb(factory, name, async (db) => {
    const names = [...db.objectStoreNames].sort();
    const transaction = db.transaction(names, 'readonly');
    const stores = [];
    for (const storeName of names) {
      const store = transaction.objectStore(storeName);
      const [keys, values] = await Promise.all([
        request(store.getAllKeys()),
        request(store.getAll()),
      ]);
      stores.push({ name: storeName, keys, values });
    }
    return { version: db.version, stores };
  });
}
