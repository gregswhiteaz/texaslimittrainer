import { formatCard } from '../../src/engine/cards';
import type { ReplayCode } from '../../src/engine/deck';
import type { Action, SeatNumber } from '../../src/engine/hand';
import type { SeatPolicy } from '../../src/engine/player-view';
import { playHand, type GameType } from '../../src/playtest/runner';
import { DB_NAME, openHandStore } from '../../src/storage/hand-store';
import { ALL_TRENDS, filteredStatisticsView, type TrendFilter } from '../../src/stats/trends';
import { restoreSession } from '../../src/table/session-record';
import { hintTile, rateTiles, reportView, timeTiles } from '../../src/table/session-report';

// TASK-16.11 (D-4): the deal and stored-data reads shared by the v1.1.0 compatibility tests and the one-off
// fixture capture at tag v1.1.0. No test-runner imports, and only APIs present at both v1.1.0 and today.

export interface DealCase {
  readonly replayCode: ReplayCode;
  readonly game: GameType;
  readonly size: number;
  readonly button: SeatNumber;
  readonly level?: number;
}

/** Every seat checks when it can, else calls. */
export const checkOrCall: SeatPolicy = (view) =>
  view.legalActions.find((a) => a.type === 'check') ??
  (view.legalActions.find((a) => a.type === 'call') as Action);

/** Deals `c` and plays it to the river with every seat checking or calling: each seat's hole cards ("Jd 9h") in
 *  seat order and the five-card board. */
export function dealToRiver(c: DealCase): {
  holeCards: [seat: number, cards: string][];
  board: string;
} {
  const { final } = playHand(
    c.replayCode,
    c.size,
    c.button,
    1,
    { makePolicy: () => checkOrCall },
    { game: c.game, ...(c.level === undefined ? {} : { level: c.level }) },
  );
  return {
    holeCards: final.players.map((p) => [p.seat, p.holeCards.map(formatCard).join(' ')]),
    board: final.board.map(formatCard).join(' '),
  };
}

type AppStore = ReturnType<typeof openHandStore>;

const FILTERS: readonly (readonly [string, TrendFilter])[] = [
  ['all', ALL_TRENDS],
  ['6-max', { ...ALL_TRENDS, tableSize: '6-max' }],
  ['cash', { ...ALL_TRENDS, gameType: 'cash' }],
  ['sit-and-go', { ...ALL_TRENDS, gameType: 'sit-and-go' }],
  ['Mixed', { ...ALL_TRENDS, lineUp: 'Mixed' }],
];
const GROUPINGS = ['hands', 'session', 'day'] as const;

/** A JSON round trip with every Map as its entry array. */
const plain = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_key, v: unknown) => (v instanceof Map ? [...v.entries()] : v)),
  ) as unknown;

/** Everything the app reads from `store` at launch and on its screens, with the views the UI derives from it. */
export async function storedReads(
  store: AppStore,
  hands: readonly (readonly [sessionId: string, handNumber: number])[],
  sessions: readonly string[],
): Promise<unknown> {
  const count = await store.count();
  const handValues = [];
  for (const [sessionId, handNumber] of hands) {
    handValues.push(await store.get(sessionId, handNumber));
  }
  const sessionValues = [];
  for (const sessionId of sessions) {
    sessionValues.push({
      session: await store.getSession(sessionId),
      report: await store.getReport(sessionId),
    });
  }
  const latest = await store.latestReport();
  const { report } = latest;
  const paused = await store.pausedSession();
  const trend = await store.trendData();
  const statistics = GROUPINGS.flatMap((grouping) =>
    FILTERS.map(([name, filter]) => ({
      grouping,
      filter: name,
      view: filteredStatisticsView(trend, filter, grouping),
    })),
  );
  return plain({
    count,
    hands: handValues,
    sessions: sessionValues,
    latestReport: {
      report,
      rejected: latest.rejected.length,
      view: report && reportView(report),
      tiles: report && rateTiles(report),
      hint: report && hintTile(report),
      times: report && timeTiles(report),
    },
    pausedSession: {
      session: paused.session,
      rejected: paused.rejected.length,
      restored: paused.session && restoreSession(paused.session),
    },
    trend,
    statistics,
    settings: await store.readSettings(),
    persistentStorage: await store.readPersistentStorage(),
    lastConfig: await store.readLastConfig(),
    actionLogCollapsed: await store.readActionLogCollapsed(),
    lastRunVersion: await store.readLastRunVersion(),
  });
}

export interface StoreDump {
  readonly version: number;
  readonly stores: readonly {
    readonly name: string;
    readonly keyPath: string | string[] | null;
    readonly autoIncrement: boolean;
    readonly entries: readonly { readonly key: unknown; readonly value: unknown }[];
  }[];
}

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });

const opened = (request: IDBOpenDBRequest): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });

/** A raw read of every object store of `DB_NAME` in one readonly transaction. */
export async function dumpStores(factory: IDBFactory): Promise<StoreDump> {
  const db = await opened(factory.open(DB_NAME));
  try {
    const names = Array.from(db.objectStoreNames);
    const transaction = db.transaction(names, 'readonly');
    const stores = await Promise.all(
      names.map(async (name) => {
        const store = transaction.objectStore(name);
        const [keys, values] = await Promise.all([done(store.getAllKeys()), done(store.getAll())]);
        return {
          name,
          keyPath: store.keyPath,
          autoIncrement: store.autoIncrement,
          entries: keys.map((key, i) => ({ key, value: values[i] as unknown })),
        };
      }),
    );
    return plain({ version: db.version, stores }) as StoreDump;
  } finally {
    db.close();
  }
}

/** Creates `DB_NAME` at `dump.version` with exactly `dump`'s stores and entries. Throws on any error. */
export async function seedStores(factory: IDBFactory, dump: StoreDump): Promise<void> {
  const request = factory.open(DB_NAME, dump.version);
  request.onupgradeneeded = () => {
    for (const { name, keyPath, autoIncrement } of dump.stores) {
      request.result.createObjectStore(name, { keyPath, autoIncrement });
    }
  };
  const db = await opened(request);
  try {
    const transaction = db.transaction(
      dump.stores.map((s) => s.name),
      'readwrite',
    );
    const written = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Seeding failed'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Seeding aborted'));
    });
    for (const { name, keyPath, entries } of dump.stores) {
      const store = transaction.objectStore(name);
      for (const { key, value } of entries) {
        if (keyPath === null) store.put(value, key as IDBValidKey);
        else store.put(value);
      }
    }
    await written;
  } finally {
    db.close();
  }
}
