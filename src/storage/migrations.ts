import { legacyHandRecord } from '../table/hand-record';
import { DEFAULT_SETTINGS } from '../table/settings';

// TASK-13.6: the database schema as an ordered list of one-version migration steps (REQ-054). Every due step
// runs inside the one versionchange transaction, so a failure anywhere rolls back every change and the version.

export const HANDS_STORE = 'hands';
export const SESSIONS_STORE = 'sessions';
export const REPORTS_STORE = 'reports';
export const SETTINGS_STORE = 'settings';
/** The out-of-line key of the one settings record in SETTINGS_STORE. */
export const SETTINGS_KEY = 'settings';
/** App metadata records under out-of-line keys (TASK-13.2). */
export const META_STORE = 'meta';

export interface MigrationContext {
  /** The upgrading connection. */
  readonly db: IDBDatabase;
  /** The versionchange transaction. */
  readonly transaction: IDBTransaction;
}

export interface MigrationStep {
  /** Upgrades stored data from version `from` to `from + 1`. */
  readonly from: number;
  /** Makes its requests in `context.transaction` and calls `done()` once they have all succeeded
   *  (synchronously when it makes none). A throw aborts the whole upgrade. */
  readonly run: (context: MigrationContext, done: () => void) => void;
}

export interface Schema {
  /** A whole number >= 1. */
  readonly version: number;
  /** One step per version: `from` is 0, 1, …, version - 1, in order (checkSchema). */
  readonly steps: readonly MigrationStep[];
}

/** RangeError('Invalid schema: steps') unless the steps' froms are exactly 0, 1, …, version - 1 in order (A-5). */
export function checkSchema(schema: Schema): void {
  const { version, steps } = schema;
  if (
    !Number.isInteger(version) ||
    version < 1 ||
    steps.length !== version ||
    steps.some((step, i) => step.from !== i)
  ) {
    throw new RangeError('Invalid schema: steps');
  }
}

/** A failed upgrade (TASK-13.7 D-1): the step from `from` to `to` failed with `cause`, and the whole upgrade was
 *  rolled back. */
export class MigrationError extends Error {
  override name = 'MigrationError';
  readonly from: number;
  readonly to: number;

  constructor(
    from: number,
    cause?: unknown,
    message = `Migration failed: step ${from}→${from + 1}`,
  ) {
    super(message, { cause });
    this.from = from;
    this.to = from + 1;
  }
}

/** The stored database is newer than this build: its open failed with `cause`, a VersionError (TASK-13.8 A-6). */
export class NewerDataError extends Error {
  override name = 'NewerDataError';

  constructor(cause: unknown) {
    super('Stored data is newer than this version', { cause });
  }
}

const failures = new WeakMap<IDBTransaction, unknown>();

/** Records `error` as the upgrade's failure cause (first call per transaction wins) and aborts it once (A-3). */
export function failMigration(transaction: IDBTransaction, error: unknown): void {
  if (failures.has(transaction)) return;
  failures.set(transaction, error);
  try {
    transaction.abort();
  } catch (abortError) {
    // The transaction already finished (e.g. a later step's request failure aborted it).
    if (!(abortError instanceof DOMException && abortError.name === 'InvalidStateError')) {
      throw abortError;
    }
  }
}

/** The error recorded by failMigration for `transaction`, or undefined. */
export function migrationFailure(transaction: IDBTransaction): unknown {
  return failures.get(transaction);
}

/** Runs steps[oldVersion..version-1] in order, each started only from the previous one's first done() (A-1,
 *  A-4), and calls onFinished() after the last one's done(). A step that throws fails the upgrade with its error
 *  (failMigration).
 *  Returns a reader of the `from` of the step not yet done (schema.version once every step is done). */
export function runMigrations(
  context: MigrationContext,
  schema: Schema,
  oldVersion: number,
  onFinished: () => void,
): () => number {
  let current = oldVersion;
  const run = (index: number): void => {
    current = index;
    if (index === schema.version) {
      onFinished();
      return;
    }
    let called = false;
    try {
      (schema.steps[index] as MigrationStep).run(context, () => {
        if (called) return;
        called = true;
        run(index + 1);
      });
    } catch (error) {
      failMigration(context.transaction, error);
    }
  };
  run(oldVersion);
  return () => current;
}

/** Visits every record of `store` with a cursor. When change(value) returns a value other than undefined, the
 *  record is replaced with it (cursor.update). Calls done() after the last record. A throw fails the upgrade
 *  with its error (failMigration). */
export function rewriteRecords(
  store: IDBObjectStore,
  change: (value: unknown) => unknown,
  done: () => void,
): void {
  const request = store.openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (cursor === null) {
      done();
      return;
    }
    try {
      const next = change(cursor.value);
      if (next !== undefined) cursor.update(next);
    } catch (error) {
      failMigration(store.transaction, error);
      return;
    }
    cursor.continue();
  };
}

/** The logical stores of REQ-054.1, in this order. */
export const SCHEMA_STORES = [
  'settings',
  'lastConfig',
  'sessions',
  'hands',
  'reports',
  'uiPreferences',
  'meta',
] as const;

export type SchemaVersions = Readonly<Record<(typeof SCHEMA_STORES)[number], number>>;

/** Every logical store's schema version: the database version (D-1). */
export function schemaVersions(db: IDBDatabase): SchemaVersions {
  return Object.fromEntries(SCHEMA_STORES.map((store) => [store, db.version])) as SchemaVersions;
}

/** The app's schema. A new version appends one step; earlier steps never change. */
export const APP_SCHEMA: Schema = {
  version: 6,
  steps: [
    {
      from: 0,
      run: ({ db }, done) => {
        db.createObjectStore(HANDS_STORE, { keyPath: ['sessionId', 'handNumber'] });
        done();
      },
    },
    {
      from: 1,
      run: ({ db }, done) => {
        db.createObjectStore(SESSIONS_STORE, { keyPath: 'sessionId' });
        done();
      },
    },
    {
      from: 2,
      run: ({ db }, done) => {
        db.createObjectStore(REPORTS_STORE, { keyPath: 'sessionId' });
        done();
      },
    },
    {
      from: 3,
      run: ({ db }, done) => {
        db.createObjectStore(SETTINGS_STORE).put({ ...DEFAULT_SETTINGS }, SETTINGS_KEY);
        done();
      },
    },
    {
      // No record: its absence means persistent storage has not been requested yet.
      from: 4,
      run: ({ db }, done) => {
        db.createObjectStore(META_STORE);
        done();
      },
    },
    {
      // D-2: a hand stored before decisions were recorded (TASK-3.12) becomes an unreviewable record.
      from: 5,
      run: ({ transaction }, done) => {
        rewriteRecords(
          transaction.objectStore(HANDS_STORE),
          (value) => legacyHandRecord(value) ?? undefined,
          done,
        );
      },
    },
  ],
};
