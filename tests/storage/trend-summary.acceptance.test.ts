import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import type { LineUpPreset } from '../../src/bots/lineup';
import { summaryKey, summaryRow } from '../../src/stats/trend-summary';
import {
  filteredStatisticsView,
  GAME_TYPE_OPTIONS,
  GROUPING_OPTIONS,
  LINE_UP_OPTIONS,
  TABLE_SIZE_OPTIONS,
  trendHand,
  type TrendData,
} from '../../src/stats/trends';
import {
  ACTION_LOG_KEY,
  HANDS_STORE,
  LAST_CONFIG_KEY,
  META_STORE,
  openHandStore,
  PERSISTENT_STORAGE_KEY,
} from '../../src/storage/hand-store';
import { parseHandRecord, type HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import type { SessionRecord } from '../../src/table/session-record';
import {
  cashPool,
  cloneRecords,
  cloneSitAndGo,
  shuffled,
  sitAndGoPool,
  type StatSession,
} from '../support/stat-records';
import { pinTimeZone } from '../support/time-zone';

pinTimeZone('Pacific/Kiritimati');

vi.setConfig({ testTimeout: 60_000 });

// TASK-11.12 (D-1, D-2): stored trend summaries are written with each hand, backfilled on the Statistics read, and
// never change the plotted values (SPEC-04, SPEC-06, SPEC-07).

const DB = 'trend-summary';
const STAKE = CASH_STAKES[1] as Stake;

function openRaw(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

/** Puts raw values straight into a store, bypassing validation; `key` only for the out-of-line META_STORE. */
async function putRaw(
  factory: IDBFactory,
  store: string,
  entries: readonly { value: unknown; key?: IDBValidKey }[],
): Promise<void> {
  const db = await openRaw(factory);
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    for (const { value, key } of entries) transaction.objectStore(store).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

/** Every [key, value] of `store` in key order. */
async function entriesOf(factory: IDBFactory, store: string): Promise<[IDBValidKey, unknown][]> {
  const db = await openRaw(factory);
  const result = await new Promise<[IDBValidKey, unknown][]>((resolve, reject) => {
    const objects = db.transaction(store, 'readonly').objectStore(store);
    const keys = objects.getAllKeys();
    const values = objects.getAll();
    values.onsuccess = () =>
      resolve(keys.result.map((key, i) => [key, values.result[i]] as [IDBValidKey, unknown]));
    values.onerror = () => reject(values.error);
  });
  db.close();
  return result;
}

const summaryChunks = async (factory: IDBFactory) =>
  new Map(
    (await entriesOf(factory, META_STORE))
      .filter(([key]) => Array.isArray(key))
      .map(([key, value]) => [JSON.stringify(key), value]),
  );

/** trendData recomputed from every stored full hand value in key order, with the given sessions. */
async function recomputed(
  factory: IDBFactory,
  sessions: readonly SessionRecord[],
): Promise<TrendData> {
  const hands = [];
  for (const [, value] of await entriesOf(factory, HANDS_STORE)) {
    try {
      hands.push(trendHand(parseHandRecord(value)));
    } catch {
      // Skipped, as the store read does (TASK-11.1 A-3).
    }
  }
  const finishes = new Map<string, number>();
  for (const s of sessions) {
    if (s.finishingPosition !== undefined) finishes.set(s.sessionId, s.finishingPosition);
  }
  return {
    hands,
    sessionStarts: new Map(sessions.map((s) => [s.sessionId, s.startedAt])),
    finishes,
  };
}

const FILTERS = TABLE_SIZE_OPTIONS.flatMap(([tableSize]) =>
  GAME_TYPE_OPTIONS.flatMap(([gameType]) =>
    LINE_UP_OPTIONS.map(([lineUp]) => ({ tableSize, gameType, lineUp })),
  ),
);

function expectSameViews(read: TrendData, expected: TrendData): void {
  expect(FILTERS).toHaveLength(60);
  for (const filter of FILTERS) {
    for (const [grouping] of GROUPING_OPTIONS) {
      expect(filteredStatisticsView(read, filter, grouping)).toEqual(
        filteredStatisticsView(expected, filter, grouping),
      );
    }
  }
}

const at = (i: number) => new Date(Date.UTC(2026, 10, 20 + i, 9));
const session = (id: string, i: number, hands: number, ended = true): StatSession => ({
  sessionId: id.repeat(32),
  startedAt: at(i),
  hands,
  ended,
});

it('the store read equals the full-record recompute for every filter and grouping', async () => {
  const factory = new IDBFactory();
  const store = openHandStore(factory, DB);
  const cash = (players: number, preset: LineUpPreset) => cashPool(STAKE, 8, players, preset);
  const added = [
    cloneRecords(cash(6, 'Mixed'), session('a', 0, 300)),
    cloneSitAndGo(sitAndGoPool(3, 2), session('b', 1, 200), 1, 2),
  ];
  const raw = [
    cloneRecords(cash(10, 'Tough'), session('c', 2, 300)),
    cloneRecords(cash(2, 'Soft'), session('d', 3, 250)),
    cloneSitAndGo(sitAndGoPool(3, 10), session('e', 4, 200), 4, 10),
    cloneRecords(cash(6, 'Soft'), session('f', 5, 250, false)),
  ];
  const sessions = [...added, ...raw].map((s) => s.session);
  expect([...added, ...raw].reduce((n, s) => n + s.records.length, 0)).toBe(1500);

  for (const s of sessions) await store.putSession(s);
  for (const record of shuffled(added.flatMap((s) => s.records))) await store.add(record);
  await putRaw(
    factory,
    HANDS_STORE,
    shuffled(raw.flatMap((s) => s.records)).map((value) => ({ value })),
  );
  expect((await summaryChunks(factory)).size).toBe(2);

  const expected = await recomputed(factory, sessions);
  const first = await store.trendData();
  expect(first).toEqual(expected);
  expectSameViews(first, expected);

  // After the backfill every session has its chunk, and the second read is the same.
  await vi.waitFor(async () => expect((await summaryChunks(factory)).size).toBe(6));
  const second = await store.trendData();
  expect(second).toEqual(first);
  expectSameViews(second, expected);
});

it('a saved hand carries its summary and a summarised read skips the full records', async () => {
  const factory = new IDBFactory();
  const store = openHandStore(factory, DB);
  const pool = cashPool(STAKE, 4);
  const { records, session: stored } = cloneRecords(pool, session('1', 0, 1));
  const record: HandRecord = { ...(records[0] as HandRecord), handNumber: 501 };
  const sid = record.sessionId;
  await store.add(record, { ...stored, handsPlayed: 501 });
  const key = JSON.stringify(summaryKey(sid, 1));
  const chunk = { version: 1, sessionId: sid, chunk: 1, hands: [summaryRow(trendHand(record))] };
  expect(await summaryChunks(factory)).toEqual(new Map([[key, chunk]]));

  const duplicate = { ...record, completedAt: at(9).toISOString() };
  await expect(store.add(duplicate)).rejects.toMatchObject({ name: 'ConstraintError' });
  expect(await summaryChunks(factory)).toEqual(new Map([[key, chunk]]));

  // Hands 1–3 and 499–502 of two sessions, all saved with summaries; then every full record is made invalid.
  const saved = [session('2', 1, 502), session('3', 2, 3)].flatMap(
    (s) => cloneRecords(pool, s).records,
  );
  const kept = saved.filter((r) => r.handNumber <= 3 || r.handNumber >= 499);
  for (const r of kept) await store.add(r);
  const all = [record, ...kept];
  await putRaw(
    factory,
    HANDS_STORE,
    all.map(({ sessionId, handNumber }) => ({ value: { sessionId, handNumber, junk: true } })),
  );
  const keyOf = (h: { sessionId: string; handNumber: number }) => `${h.sessionId}:${h.handNumber}`;
  const byKey = <T extends { sessionId: string; handNumber: number }>(hands: readonly T[]) =>
    [...hands].sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : 1));
  expect((await store.trendData()).hands).toEqual(byKey(all.map(trendHand)));

  // A raw-seeded hand without a summary gets its chunk once the read's backfill has completed.
  const late = cloneRecords(pool, session('4', 3, 2)).records;
  await putRaw(
    factory,
    HANDS_STORE,
    late.map((value) => ({ value })),
  );
  const lateKey = JSON.stringify(summaryKey(late[0]?.sessionId as string, 0));
  expect((await summaryChunks(factory)).has(lateKey)).toBe(false);
  expect((await store.trendData()).hands).toHaveLength(all.length + 2);
  await vi.waitFor(async () =>
    expect((await summaryChunks(factory)).get(lateKey)).toEqual({
      version: 1,
      sessionId: late[0]?.sessionId,
      chunk: 0,
      hands: late.map((r) => summaryRow(trendHand(r))),
    }),
  );
});

it('invalid or outdated summaries are rebuilt from the full records', async () => {
  const factory = new IDBFactory();
  const store = openHandStore(factory, DB);
  const layout = [session('5', 0, 40), session('6', 1, 30), session('7', 2, 20)];
  const cloned = layout.map((s) => cloneRecords(cashPool(STAKE, 4), s));
  const sessions = cloned.map((c) => c.session);
  for (const s of sessions) await store.putSession(s);
  for (const record of cloned.flatMap((c) => c.records)) await store.add(record);
  const others = [
    { key: PERSISTENT_STORAGE_KEY, value: { granted: true } },
    { key: LAST_CONFIG_KEY, value: { config: 'kept as stored' } },
    { key: ACTION_LOG_KEY, value: { collapsed: false } },
  ];
  await putRaw(factory, META_STORE, others);

  const [k5, k6, k7] = layout.map((s) => summaryKey(s.sessionId, 0));
  const chunks = await summaryChunks(factory);
  const valid7 = chunks.get(JSON.stringify(k7)) as { hands: object[] };
  const orphan = { ...(valid7.hands[0] as object), handNumber: 21, unhintedMajors: 7 };
  await putRaw(factory, META_STORE, [
    { key: k5, value: { ...(chunks.get(JSON.stringify(k5)) as object), version: 2 } },
    { key: k6, value: 'garbage' },
    { key: k7, value: { ...valid7, hands: [...valid7.hands, orphan] } },
  ]);

  const expected = await recomputed(factory, sessions);
  expect(await store.trendData()).toEqual(expected);
  expectSameViews(await store.trendData(), expected);

  await vi.waitFor(async () => {
    const rebuilt = await summaryChunks(factory);
    for (const [i, key] of [k5, k6].entries()) {
      expect(rebuilt.get(JSON.stringify(key))).toEqual({
        version: 1,
        sessionId: layout[i]?.sessionId,
        chunk: 0,
        hands: (cloned[i]?.records ?? []).map((r) => summaryRow(trendHand(r))),
      });
    }
  });
  const meta = new Map(
    (await entriesOf(factory, META_STORE)).filter(([key]) => typeof key === 'string'),
  );
  expect(meta).toEqual(new Map(others.map(({ key, value }) => [key, value])));
});
