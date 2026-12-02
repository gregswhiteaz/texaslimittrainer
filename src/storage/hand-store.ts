import {
  chunkOf,
  parseTrendSummary,
  rowHand,
  summaryKey,
  summaryRow,
  withRows,
  type TrendSummaryChunk,
  type TrendSummaryRow,
} from '../stats/trend-summary';
import { trendHand, type TrendData, type TrendHand, type TrendReader } from '../stats/trends';
import { findLatestReport, type LatestReportReader } from '../table/home-snapshot';
import { parseHandRecord, type HandRecord, type HandStore } from '../table/hand-record';
import {
  LAST_CONFIG_KEY,
  parseLastConfig,
  type LastConfigReader,
  type LastConfigWriter,
} from '../table/last-config';
import {
  findPausedSession,
  isEnded,
  parseSessionRecord,
  withLeftFinishingPosition,
  type SessionRecord,
} from '../table/session-record';
import {
  parseSessionReport,
  sessionReport,
  type SessionEnder,
  type SessionReport,
} from '../table/session-report';
import {
  ACTION_LOG_KEY,
  parseActionLogPreference,
  type ActionLogPreferenceReader,
  type ActionLogPreferenceWriter,
} from './action-log-preference';
import {
  APP_VERSION_KEY,
  parseAppVersionRecord,
  type AppVersionReader,
  type AppVersionWriter,
} from './app-version-record';
import {
  parsePersistentStorage,
  type PersistentStorageReader,
  type PersistentStorageWriter,
} from './persistent-storage';
import {
  DEFAULT_SETTINGS,
  parseSettings,
  type SettingsReader,
  type SettingsWriter,
} from '../table/settings';
import {
  APP_SCHEMA,
  HANDS_STORE,
  META_STORE,
  REPORTS_STORE,
  SESSIONS_STORE,
  SETTINGS_KEY,
  SETTINGS_STORE,
  MigrationError,
  checkSchema,
  migrationFailure,
  runMigrations,
  schemaVersions,
  type Schema,
  type SchemaVersions,
} from './migrations';

export const DB_NAME = 'tlh-trainer';
/** The schema version of every logical store (TASK-13.6 D-1). v2 added SESSIONS_STORE, v3 REPORTS_STORE,
 *  v4 SETTINGS_STORE, v5 META_STORE, v6 marked legacy hands unreviewable (APP_SCHEMA). */
export const DB_VERSION = APP_SCHEMA.version;
export { HANDS_STORE, SESSIONS_STORE, REPORTS_STORE, SETTINGS_STORE, SETTINGS_KEY, META_STORE };
/** The META_STORE key of the persistent-storage record, { granted: boolean }. */
export const PERSISTENT_STORAGE_KEY = 'persistentStorage';
/** The META_STORE key of the last-configuration record (TASK-2.10 D-1), validated by parseLastConfig. */
export { LAST_CONFIG_KEY };
/** The META_STORE key of the action-log preference record (TASK-4.3 D-1), { collapsed: boolean }. */
export { ACTION_LOG_KEY };
/** The META_STORE key of the last-run version record (TASK-13.8 D-1), { version: string }. */
export { APP_VERSION_KEY };

/** An open blocked by another connection that did not close on `versionchange` (e.g. an older app build). */
export class UpgradeBlockedError extends Error {
  override name = 'UpgradeBlockedError';
  constructor() {
    super('The database upgrade is blocked by another open connection');
  }
}

/** How long a store call waits for a still-pending blocked open to finish (e.g. its blocker just closed). */
const BLOCKED_GRACE_MS = 100;

/** How long an open waits for its first answer (blocked, upgradeneeded, success or error). A request queued behind
 *  another tab's blocked upgrade gets none; first answers normally take ~1 ms, so 10 s only catches that case. */
export const OPEN_TIMEOUT_MS = 10_000;

/** Opens the database at `schema.version`, running every due migration step (TASK-13.6). If the open is
 *  blocked, or gets no answer within `timeoutMs`, it rejects with UpgradeBlockedError, and `onBlocked` gets a
 *  promise that resolves when that request finally settles (until then, a new open would queue behind it). A
 *  failed upgrade rejects with MigrationError naming the failing step and its cause (TASK-13.7); one whose steps
 *  did not all finish rejects with MigrationError('Migration did not finish: step N→N+1') (13.6 A-4). */
function opened(
  factory: IDBFactory,
  name: string,
  onBlocked: (settled: Promise<void>) => void,
  timeoutMs: number,
  schema: Schema,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, schema.version);
    let unfinished: (() => number) | null = null;
    let upgrade: IDBTransaction | null = null;
    let finished = false;
    let settle: (() => void) | null = null;
    const giveUp = (): void => {
      if (settle !== null) return;
      onBlocked(new Promise((done) => (settle = done)));
      reject(new UpgradeBlockedError());
    };
    const timer = setTimeout(giveUp, timeoutMs);
    request.onblocked = () => {
      clearTimeout(timer);
      giveUp();
    };
    request.onupgradeneeded = (event) => {
      clearTimeout(timer);
      upgrade = request.transaction as IDBTransaction;
      const context = { db: request.result, transaction: upgrade };
      unfinished = runMigrations(context, schema, event.oldVersion, () => {
        finished = true;
      });
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      const db = request.result;
      // The caller already got UpgradeBlockedError; a late open must not hold the database.
      if (settle !== null) {
        db.close();
        settle();
        return;
      }
      if (unfinished !== null && !finished) {
        db.close();
        const from = unfinished();
        reject(
          new MigrationError(from, undefined, `Migration did not finish: step ${from}→${from + 1}`),
        );
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      clearTimeout(timer);
      settle?.();
      if (unfinished === null || upgrade === null) {
        reject(request.error);
        return;
      }
      // TASK-13.7 A-1, A-2: a failure after every step's done() is the commit of the last step.
      const from = finished ? schema.version - 1 : unfinished();
      reject(new MigrationError(from, migrationFailure(upgrade) ?? upgrade.error ?? request.error));
    };
  });
}

function requested<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolves when `transaction` completes; rejects with `request`'s error, else the transaction's. */
function completed(transaction: IDBTransaction, request: IDBRequest): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(request.error ?? transaction.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = fail;
    transaction.onabort = fail;
  });
}

/** Ends `sessionId` in `db` (SessionEnder.endSession): every step runs in request callbacks of one strict
 *  transaction, so a failure anywhere changes nothing. An already-ended session rejects with a
 *  'ConstraintError' DOMException and writes nothing (TASK-2.21 D-1). The report's style counts come from
 *  the session's stored hand records; a missing or invalid record is skipped (TASK-10.3 A-7). A sit-and-go
 *  with no finishing position gets one from its stored stacks, in the record and the report (TASK-5.11 D-1). */
function ended(db: IDBDatabase, sessionId: string, endedAt: Date): Promise<SessionReport | null> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([SESSIONS_STORE, REPORTS_STORE, HANDS_STORE], 'readwrite', {
      durability: 'strict',
    });
    const sessions = transaction.objectStore(SESSIONS_STORE);
    let report: SessionReport | null = null;
    let failure: unknown = null;
    let failed: IDBRequest | null = null;
    const read = sessions.get(sessionId);
    read.onsuccess = () => {
      const value: unknown = read.result;
      if (value === undefined) return;
      let session: SessionRecord;
      try {
        session = parseSessionRecord(value);
      } catch (error) {
        failure = error;
        transaction.abort();
        return;
      }
      // Checked in this transaction, so no other tab can end the session between the check and the writes.
      if (isEnded(session)) {
        failure = new DOMException('Session already ended', 'ConstraintError');
        transaction.abort();
        return;
      }
      if (session.handsPlayed === 0) {
        sessions.delete(sessionId);
        return;
      }
      const hands = transaction.objectStore(HANDS_STORE);
      const records: (HandRecord | null)[] = [];
      let pending = session.handsPlayed;
      for (let n = 1; n <= session.handsPlayed; n++) {
        const get = hands.get([sessionId, n]);
        get.onsuccess = () => {
          try {
            records[n - 1] = get.result === undefined ? null : parseHandRecord(get.result);
          } catch {
            records[n - 1] = null;
          }
          if (--pending === 0) write(value as object, session, records);
        };
        get.onerror = () => {
          failed = get;
        };
      }
    };
    const write = (value: object, session: SessionRecord, records: (HandRecord | null)[]) => {
      const final = withLeftFinishingPosition(session);
      try {
        report = sessionReport(
          final,
          endedAt,
          records.filter((r) => r !== null),
        );
      } catch (error) {
        failure = error;
        transaction.abort();
        return;
      }
      sessions.put({
        ...value,
        endedAt: report.endedAt,
        ...(final === session ? {} : { finishingPosition: final.finishingPosition }),
      });
      const add = transaction.objectStore(REPORTS_STORE).add(report);
      add.onerror = () => {
        failed = add;
      };
    };
    read.onerror = () => {
      failed = read;
    };
    const fail = () => reject(failure ?? failed?.error ?? transaction.error);
    transaction.oncomplete = () => resolve(report);
    transaction.onerror = fail;
    transaction.onabort = fail;
  });
}

/** The chunk stored under `key`, or null when it is missing, invalid or not the chunk that key names. */
const parsedChunk = (value: unknown, key: unknown): TrendSummaryChunk | null => {
  try {
    if (value === undefined) return null;
    const chunk = parseTrendSummary(value);
    const expected = summaryKey(chunk.sessionId, chunk.chunk);
    const matches =
      Array.isArray(key) &&
      key.length === expected.length &&
      expected.every((part, i) => key[i] === part);
    return matches ? chunk : null;
  } catch {
    return null;
  }
};

/** A failed summary request must not abort its transaction, which may also hold the hand write (D-3). */
const contained = (request: IDBRequest): void => {
  request.onerror = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
};

/** In `transaction` (readwrite over META_STORE): merges `rows` into the stored chunk `n` of `sessionId`. */
function putRows(
  transaction: IDBTransaction,
  sessionId: string,
  n: number,
  rows: readonly TrendSummaryRow[],
): void {
  const meta = transaction.objectStore(META_STORE);
  const key = summaryKey(sessionId, n);
  const read = meta.get(key);
  contained(read);
  read.onsuccess = () => {
    try {
      contained(meta.put(withRows(parsedChunk(read.result, key), sessionId, n, rows), key));
    } catch {
      // A throw here would abort the transaction, and with it the hand write (D-3); the next read rebuilds it.
    }
  };
}

/** Saves the backfilled rows in their own transaction; a failure is ignored and retried on the next read (A-6). */
function saveSummaries(db: IDBDatabase, built: readonly TrendHand[]): void {
  const chunks = new Map<string, Map<number, TrendSummaryRow[]>>();
  for (const hand of built) {
    const byChunk = chunks.get(hand.sessionId) ?? new Map<number, TrendSummaryRow[]>();
    chunks.set(hand.sessionId, byChunk);
    const n = chunkOf(hand.handNumber);
    byChunk.set(n, [...(byChunk.get(n) ?? []), summaryRow(hand)]);
  }
  try {
    const transaction = db.transaction(META_STORE, 'readwrite', { durability: 'strict' });
    transaction.onerror = (event) => event.preventDefault();
    for (const [sessionId, byChunk] of chunks) {
      for (const [n, rows] of byChunk) putRows(transaction, sessionId, n, rows);
    }
  } catch {
    // Retried on the next read (A-6).
  }
}

/** Every valid stored hand as a TrendHand and every valid session's startedAt and finishingPosition (TASK-11.9),
 *  from one read-only transaction; invalid values are skipped (TASK-11.1 A-3). A hand comes from its stored
 *  trend summary (TASK-11.12 D-1); only hands without a valid one are read in full, and their summaries are then
 *  saved. */
async function trendData(db: IDBDatabase): Promise<TrendData> {
  const transaction = db.transaction([HANDS_STORE, SESSIONS_STORE, META_STORE], 'readonly');
  const handStore = transaction.objectStore(HANDS_STORE);
  // Every META_STORE value: the few non-summary records fail parseTrendSummary and are ignored. Key ranges are
  // not used, so the store works with any injected IDBFactory.
  const metaStore = transaction.objectStore(META_STORE);
  const [keys, sessionValues, metaKeys, metaValues] = await Promise.all([
    requested(handStore.getAllKeys()),
    requested<unknown[]>(transaction.objectStore(SESSIONS_STORE).getAll()),
    requested(metaStore.getAllKeys()),
    requested<unknown[]>(metaStore.getAll()),
  ]);
  const rows = new Map<unknown, Map<unknown, TrendSummaryRow>>();
  for (const [i, value] of metaValues.entries()) {
    const chunk = parsedChunk(value, metaKeys[i]);
    if (chunk === null) continue;
    const bySession = rows.get(chunk.sessionId) ?? new Map<unknown, TrendSummaryRow>();
    rows.set(chunk.sessionId, bySession);
    for (const row of chunk.hands) bySession.set(row.handNumber, row);
  }
  const handKeys = keys as unknown as [unknown, unknown][];
  const rowOf = ([sessionId, handNumber]: [unknown, unknown]) =>
    rows.get(sessionId)?.get(handNumber);
  // Only hands with no valid summary are read in full (A-5: an invalid one is skipped and read again next time).
  const built: TrendHand[] = [];
  const builtByKey = new Map<[unknown, unknown], TrendHand>();
  await Promise.all(
    handKeys
      .filter((key) => rowOf(key) === undefined)
      .map(async (key) => {
        const value: unknown = await requested(handStore.get(key as unknown as IDBValidKey));
        try {
          const hand = trendHand(parseHandRecord(value));
          builtByKey.set(key, hand);
          built.push(hand);
        } catch {
          // Skipped (A-3).
        }
      }),
  );
  const hands: TrendHand[] = [];
  for (const key of handKeys) {
    const row = rowOf(key);
    const hand = row ? rowHand(key[0] as string, row) : builtByKey.get(key);
    if (hand) hands.push(hand);
  }
  const sessionStarts = new Map<string, string>();
  const finishes = new Map<string, number>();
  for (const value of sessionValues) {
    try {
      const { sessionId, startedAt, finishingPosition } = parseSessionRecord(value);
      sessionStarts.set(sessionId, startedAt);
      if (finishingPosition !== undefined) finishes.set(sessionId, finishingPosition);
    } catch {
      // Skipped (A-3).
    }
  }
  if (built.length > 0) saveSummaries(db, built);
  return { hands, sessionStarts, finishes };
}

type AppStore = HandStore &
  SessionEnder &
  LatestReportReader &
  TrendReader &
  SettingsReader &
  SettingsWriter &
  PersistentStorageReader &
  PersistentStorageWriter &
  LastConfigReader &
  LastConfigWriter &
  ActionLogPreferenceReader &
  ActionLogPreferenceWriter &
  AppVersionReader &
  AppVersionWriter & {
    /** Resolves once the database is open with every due migration step done; rejects as any call does. */
    ready(): Promise<void>;
    /** The schema version of every logical store (D-1). */
    schemaVersions(): Promise<SchemaVersions>;
    /** TASK-12.4 A-1: clears every object store in one strict readwrite transaction. Resolves on commit; on
     *  any failure the transaction aborts, nothing is deleted, and it rejects with the request's or the
     *  transaction's error. */
    deleteAllData(): Promise<void>;
  };

/**
 * An IndexedDB HandStore: add-only hand records, one replaceable record per session and one write-once report
 * per ended session. The database opens on the first call; if opening fails, every call rejects with that
 * error, except that a blocked open, or one that gets no answer within `openTimeoutMs`, rejects with
 * UpgradeBlockedError and is retried on the next call; while that request is still pending, calls reject with
 * UpgradeBlockedError after a short wait. Records are validated by parseHandRecord / parseSessionRecord /
 * parseSessionReport / parseSettings when read. The open upgrades to `schema` (tests pass a fixture schema);
 * a malformed schema throws RangeError('Invalid schema: steps') here (TASK-13.6 A-5).
 */
export function openHandStore(
  factory: IDBFactory = indexedDB,
  name = DB_NAME,
  openTimeoutMs = OPEN_TIMEOUT_MS,
  schema: Schema = APP_SCHEMA,
): AppStore {
  checkSchema(schema);
  let db: Promise<IDBDatabase> | null = null;
  // Settles when the last blocked (or timed-out) open request finishes; null until an open is blocked.
  let blockedOpen: Promise<void> | null = null;
  const database = async (): Promise<IDBDatabase> => {
    const pending = blockedOpen;
    if (pending !== null) {
      // A new open would queue behind the blocked one and hang, so wait briefly for it, then reject.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const released = await Promise.race([
        pending.then(() => true),
        new Promise<false>((done) => (timer = setTimeout(() => done(false), BLOCKED_GRACE_MS))),
      ]);
      clearTimeout(timer);
      if (!released) throw new UpgradeBlockedError();
    }
    if (db === null) {
      const opening = opened(
        factory,
        name,
        (settled) => {
          blockedOpen = settled;
        },
        openTimeoutMs,
        schema,
      );
      db = opening;
      opening.catch((error: unknown) => {
        if (error instanceof UpgradeBlockedError) db = null;
      });
    }
    return db;
  };
  const readOnly = async (store: string): Promise<IDBObjectStore> =>
    (await database()).transaction(store, 'readonly').objectStore(store);
  return {
    async ready() {
      await database();
    },
    async schemaVersions() {
      return schemaVersions(await database());
    },
    async add(record, session) {
      const transaction = (await database()).transaction(
        session === undefined
          ? [HANDS_STORE, META_STORE]
          : [HANDS_STORE, META_STORE, SESSIONS_STORE],
        'readwrite',
        { durability: 'strict' },
      );
      const request = transaction.objectStore(HANDS_STORE).add(record);
      // The summary is written only after the hand, in the same transaction; a failure to build it never stops
      // the hand write (TASK-11.12 D-3).
      request.onsuccess = () => {
        try {
          const { sessionId, handNumber } = record;
          putRows(transaction, sessionId, chunkOf(handNumber), [summaryRow(trendHand(record))]);
        } catch {
          // The hand is saved without a summary; the next Statistics read builds it.
        }
      };
      if (session !== undefined) transaction.objectStore(SESSIONS_STORE).put(session);
      return completed(transaction, request);
    },
    async putSession(session) {
      const transaction = (await database()).transaction(SESSIONS_STORE, 'readwrite', {
        durability: 'strict',
      });
      return completed(transaction, transaction.objectStore(SESSIONS_STORE).put(session));
    },
    async getSession(sessionId) {
      const value: unknown = await requested((await readOnly(SESSIONS_STORE)).get(sessionId));
      return value === undefined ? null : parseSessionRecord(value);
    },
    async pausedSession() {
      const values: unknown[] = await requested((await readOnly(SESSIONS_STORE)).getAll());
      return findPausedSession(values);
    },
    async get(sessionId, handNumber) {
      const value: unknown = await requested(
        (await readOnly(HANDS_STORE)).get([sessionId, handNumber]),
      );
      return value === undefined ? null : parseHandRecord(value);
    },
    async count() {
      return requested((await readOnly(HANDS_STORE)).count());
    },
    async endSession(sessionId, endedAt) {
      return ended(await database(), sessionId, endedAt);
    },
    async endPausedSessions(sessionId, endedAt) {
      const report = await ended(await database(), sessionId, endedAt);
      const values: unknown[] = await requested((await readOnly(SESSIONS_STORE)).getAll());
      const rejected: Error[] = [];
      for (const value of values) {
        let record: SessionRecord;
        try {
          record = parseSessionRecord(value);
        } catch {
          continue;
        }
        if (isEnded(record) || record.sessionId === sessionId) continue;
        try {
          await ended(await database(), record.sessionId, new Date(record.updatedAt));
        } catch (error) {
          rejected.push(error instanceof Error ? error : new Error(String(error)));
        }
      }
      return { report, rejected };
    },
    async endFinishedSessions() {
      const values: unknown[] = await requested((await readOnly(SESSIONS_STORE)).getAll());
      const finished: SessionRecord[] = [];
      for (const value of values) {
        let record: SessionRecord;
        try {
          record = parseSessionRecord(value);
        } catch {
          continue; // Logged by pausedSession on the same Home load (A-5).
        }
        // handsPlayed ≥ 1 keeps ended's 0-hand delete path out of reach (D-4).
        if (!isEnded(record) && record.finishingPosition !== undefined && record.handsPlayed >= 1) {
          finished.push(record);
        }
      }
      finished.sort(
        (a, b) =>
          Date.parse(a.updatedAt) - Date.parse(b.updatedAt) ||
          (a.sessionId < b.sessionId ? -1 : a.sessionId > b.sessionId ? 1 : 0),
      );
      const reports: SessionReport[] = [];
      const rejected: Error[] = [];
      for (const record of finished) {
        try {
          const report = await ended(
            await database(),
            record.sessionId,
            new Date(record.updatedAt),
          );
          if (report !== null) reports.push(report);
        } catch (error) {
          // Already ended by another tab or an overlapping Home load (A-2).
          if (error instanceof DOMException && error.name === 'ConstraintError') continue;
          rejected.push(error instanceof Error ? error : new Error(String(error)));
        }
      }
      return { reports, rejected };
    },
    async getReport(sessionId) {
      const value: unknown = await requested((await readOnly(REPORTS_STORE)).get(sessionId));
      return value === undefined ? null : parseSessionReport(value);
    },
    async latestReport() {
      const values: unknown[] = await requested((await readOnly(REPORTS_STORE)).getAll());
      return findLatestReport(values);
    },
    async trendData() {
      return trendData(await database());
    },
    async readSettings() {
      const value: unknown = await requested((await readOnly(SETTINGS_STORE)).get(SETTINGS_KEY));
      return value === undefined ? DEFAULT_SETTINGS : parseSettings(value);
    },
    async writeSettings(settings) {
      const record = parseSettings(settings);
      const transaction = (await database()).transaction(SETTINGS_STORE, 'readwrite', {
        durability: 'strict',
      });
      return completed(
        transaction,
        transaction.objectStore(SETTINGS_STORE).put(record, SETTINGS_KEY),
      );
    },
    async readPersistentStorage() {
      const value: unknown = await requested(
        (await readOnly(META_STORE)).get(PERSISTENT_STORAGE_KEY),
      );
      return parsePersistentStorage(value);
    },
    async writePersistentStorage(granted) {
      const transaction = (await database()).transaction(META_STORE, 'readwrite', {
        durability: 'strict',
      });
      return completed(
        transaction,
        transaction.objectStore(META_STORE).put({ granted }, PERSISTENT_STORAGE_KEY),
      );
    },
    async readLastConfig() {
      const value: unknown = await requested((await readOnly(META_STORE)).get(LAST_CONFIG_KEY));
      return value === undefined ? null : parseLastConfig(value);
    },
    async writeLastConfig(last) {
      const record = parseLastConfig(last);
      const transaction = (await database()).transaction(META_STORE, 'readwrite', {
        durability: 'strict',
      });
      return completed(
        transaction,
        transaction.objectStore(META_STORE).put(record, LAST_CONFIG_KEY),
      );
    },
    async readActionLogCollapsed() {
      const value: unknown = await requested((await readOnly(META_STORE)).get(ACTION_LOG_KEY));
      return parseActionLogPreference(value);
    },
    async writeActionLogCollapsed(collapsed) {
      const transaction = (await database()).transaction(META_STORE, 'readwrite', {
        durability: 'strict',
      });
      return completed(
        transaction,
        transaction.objectStore(META_STORE).put({ collapsed }, ACTION_LOG_KEY),
      );
    },
    async readLastRunVersion() {
      const value: unknown = await requested((await readOnly(META_STORE)).get(APP_VERSION_KEY));
      return parseAppVersionRecord(value);
    },
    async writeLastRunVersion(version) {
      const transaction = (await database()).transaction(META_STORE, 'readwrite', {
        durability: 'strict',
      });
      return completed(
        transaction,
        transaction.objectStore(META_STORE).put({ version }, APP_VERSION_KEY),
      );
    },
    async deleteAllData() {
      const db = await database();
      const transaction = db.transaction(Array.from(db.objectStoreNames), 'readwrite', {
        durability: 'strict',
      });
      const requests = Array.from(transaction.objectStoreNames, (store) =>
        transaction.objectStore(store).clear(),
      );
      return new Promise<void>((resolve, reject) => {
        // The first failed clear's error; a pending request's error getter throws, so check readyState. An
        // explicit abort leaves both errors null.
        const fail = () =>
          reject(
            requests.find((request) => request.readyState === 'done' && request.error !== null)
              ?.error ??
              transaction.error ??
              new DOMException('The deletion was aborted.', 'AbortError'),
          );
        transaction.oncomplete = () => resolve();
        transaction.onerror = fail;
        transaction.onabort = fail;
      });
    },
  };
}

let shared: AppStore | null = null;

/** The app-wide store, created on first call (never at module load). */
export function sharedHandStore(): AppStore {
  return (shared ??= openHandStore());
}
