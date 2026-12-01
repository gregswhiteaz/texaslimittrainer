import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { filteredStatisticsView, type TrendGrouping } from '../../src/stats/trends';
import { HANDS_STORE, openHandStore, SESSIONS_STORE } from '../../src/storage/hand-store';
import type { HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import type { SessionRecord } from '../../src/table/session-record';
import {
  cashPool,
  cloneRecords,
  cloneSitAndGo,
  shuffled,
  sitAndGoPool,
} from '../support/stat-records';
import { pinTimeZone } from '../support/time-zone';

pinTimeZone('Pacific/Kiritimati');

vi.setConfig({ testTimeout: 30_000 });

// TASK-11.9 AC#4: 3,000 stored hands with 12 ended sit-and-gos, recomputed from the stored records. A correctness
// check that runs in the normal suite.

const DB = 'sit-and-go-results-3000';
const CASH = cashPool(CASH_STAKES[1] as Stake, 3);
const POOLS = { 2: sitAndGoPool(3, 2), 6: sitAndGoPool(3, 6), 9: sitAndGoPool(3, 9) };

/** [hands, players, finish]: players 0 is a cash session, finish null a paused sit-and-go. */
const LAYOUT: readonly (readonly [number, 0 | 2 | 6 | 9, number | null])[] = [
  [400, 0, null],
  [120, 2, 1],
  [150, 6, 3],
  [300, 0, null],
  [130, 9, 6],
  [140, 6, 2],
  [250, 0, null],
  [160, 9, 5],
  [90, 2, 2],
  // Starts 23:55 local and ends after midnight.
  [400, 6, 4],
  [110, 9, null],
  [220, 0, null],
  [100, 6, 1],
  [80, 9, 3],
  [100, 0, null],
  [70, 2, 1],
  [90, 6, 6],
  // The last session: under Sit-and-go its last hand is in the trailing remainder (1,730 hands).
  [90, 9, 2],
];

const getAll = <T>(db: IDBDatabase, store: string): Promise<T[]> =>
  new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error);
  });

interface Row {
  readonly count: number;
  readonly average: number | null;
}

/** Rows recomputed from the raw stored values, without the trends grouping code. */
function expectedRows(
  rawHands: readonly HandRecord[],
  rawSessions: readonly SessionRecord[],
  grouping: TrendGrouping,
  sitAndGoOnly: boolean,
): Row[] {
  const start = new Map(rawSessions.map((s) => [s.sessionId, Date.parse(s.startedAt)]));
  const finish = new Map<string, number>();
  for (const s of rawSessions) {
    if (s.finishingPosition !== undefined) finish.set(s.sessionId, s.finishingPosition);
  }
  const hands = rawHands
    .filter((h) => !sitAndGoOnly || h.gameType !== 'cash')
    .sort(
      (a, b) =>
        (start.get(a.sessionId) as number) - (start.get(b.sessionId) as number) ||
        a.handNumber - b.handNumber,
    );
  const isLast = new Set(hands.filter((h, i) => hands[i + 1]?.sessionId !== h.sessionId));
  let groups: HandRecord[][];
  if (grouping === 'hands') {
    groups = [];
    for (let i = 0; i + 500 <= hands.length; i += 500) groups.push(hands.slice(i, i + 500));
  } else {
    const keyOf = (h: HandRecord): string => {
      if (grouping === 'session') return String(start.get(h.sessionId)).padStart(16, '0');
      const d = new Date(h.completedAt);
      return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
        .map((n) => String(n).padStart(2, '0'))
        .join('-');
    };
    const byKey = new Map<string, HandRecord[]>();
    for (const h of hands) byKey.set(keyOf(h), [...(byKey.get(keyOf(h)) ?? []), h]);
    groups = [...byKey.keys()].sort().map((k) => byKey.get(k) as HandRecord[]);
  }
  return groups.map((group) => {
    const positions = group
      .filter((h) => isLast.has(h))
      .flatMap((h) => finish.get(h.sessionId) ?? []);
    const sum = positions.reduce((a, b) => a + b, 0);
    const count = positions.length;
    return { count, average: count === 0 ? null : Math.round((sum * 10) / count) / 10 };
  });
}

it('AC#4 3,000 hands with 12 ended sit-and-gos match the stored session records', async () => {
  const records: HandRecord[] = [];
  const sessions: SessionRecord[] = [];
  LAYOUT.forEach(([hands, players, finish], i) => {
    const session = {
      sessionId: (i + 1).toString(16).padStart(32, '0'),
      startedAt: new Date(Date.UTC(2026, 10, 12, i, i === 9 ? 55 : 0)),
      hands,
      ended: players === 0 || finish !== null,
    };
    const cloned =
      players === 0
        ? cloneRecords(CASH, session)
        : cloneSitAndGo(POOLS[players], session, finish ?? undefined, players);
    records.push(...cloned.records);
    sessions.push(cloned.session);
  });
  expect(records).toHaveLength(3000);
  const finishes = sessions.flatMap((s) => s.finishingPosition ?? []);
  expect(finishes).toHaveLength(12);
  expect(new Set(finishes)).toEqual(new Set([1, 2, 3, 4, 5, 6]));

  const factory = new IDBFactory();
  const store = openHandStore(factory, DB);
  await store.count();
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = factory.open(DB);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([HANDS_STORE, SESSIONS_STORE], 'readwrite');
    for (const session of shuffled(sessions)) transaction.objectStore(SESSIONS_STORE).put(session);
    for (const record of shuffled(records)) transaction.objectStore(HANDS_STORE).add(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  const rawHands = await getAll<HandRecord>(db, HANDS_STORE);
  const rawSessions = await getAll<SessionRecord>(db, SESSIONS_STORE);
  db.close();

  const data = await store.trendData();
  expect(data.finishes?.size).toBe(12);
  for (const grouping of ['hands', 'session', 'day'] as const) {
    for (const gameType of ['all', 'sit-and-go'] as const) {
      const view = filteredStatisticsView(data, { tableSize: 'all', gameType }, grouping);
      const rows = view.sitAndGo?.map(({ count, average }) => ({ count, average }));
      expect(rows).toEqual(expectedRows(rawHands, rawSessions, grouping, gameType !== 'all'));
      if (grouping === 'session') expect(rows?.reduce((s, r) => s + r.count, 0)).toBe(12);
    }
  }
  // The trailing remainder under Sit-and-go per 500 drops the last sit-and-gos; Day has two days.
  const sngHands = filteredStatisticsView(
    data,
    { tableSize: 'all', gameType: 'sit-and-go' },
    'hands',
  );
  expect(sngHands.sitAndGo?.reduce((s, r) => s + r.count, 0)).toBeLessThan(12);
  expect(
    filteredStatisticsView(data, { tableSize: 'all', gameType: 'all' }, 'day').sitAndGo,
  ).toHaveLength(2);
});
