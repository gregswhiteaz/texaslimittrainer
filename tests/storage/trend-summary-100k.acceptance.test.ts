import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import {
  filteredStatisticsView,
  GAME_TYPE_OPTIONS,
  GROUPING_OPTIONS,
  LINE_UP_OPTIONS,
  TABLE_SIZE_OPTIONS,
  trendHand,
  type TrendData,
  type TrendHand,
} from '../../src/stats/trends';
import { HANDS_STORE, openHandStore, SESSIONS_STORE } from '../../src/storage/hand-store';
import { parseHandRecord } from '../../src/table/hand-record';
import {
  scalePoolKey,
  scalePools,
  scaleSessionRecord,
  statsScaleLayout,
} from '../support/statistics-speed';
import { cloneRecords } from '../support/stat-records';

// TASK-11.12 SPEC-05 (AC#2): the A-2 seed, 100,000 hands put raw (no summaries), read through the stored trend
// summaries equals the recompute from the full records for every filter and grouping. Opt-in slow
// (TLH_SLOW_TESTS=1, npm run test:slow).

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const DB = 'trend-summary-100k';

function openRaw(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

function written(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

it.runIf(SLOW)(
  'AC#2 100,000 stored hands plot the values recomputed from the full records',
  { timeout: 900_000 },
  async () => {
    const factory = new IDBFactory();
    const store = openHandStore(factory, DB);
    await store.count();
    const layout = statsScaleLayout();
    const pools = scalePools();
    const sessions = layout.map(scaleSessionRecord);

    // Seeded raw, one session per transaction, as an older build would have left them.
    const db = await openRaw(factory);
    const sessionWrite = db.transaction(SESSIONS_STORE, 'readwrite');
    for (const s of sessions) sessionWrite.objectStore(SESSIONS_STORE).put(s);
    await written(sessionWrite);
    for (const s of layout) {
      const transaction = db.transaction(HANDS_STORE, 'readwrite');
      for (const record of cloneRecords(pools[scalePoolKey(s)] ?? [], s).records) {
        transaction.objectStore(HANDS_STORE).add(record);
      }
      await written(transaction);
    }

    // Recomputed from the full records, session by session in key order.
    const hands: TrendHand[] = [];
    for (const s of [...layout].sort((a, b) => (a.sessionId < b.sessionId ? -1 : 1))) {
      const values = await new Promise<unknown[]>((resolve, reject) => {
        const request = db
          .transaction(HANDS_STORE, 'readonly')
          .objectStore(HANDS_STORE)
          .getAll(IDBKeyRange.bound([s.sessionId, -Infinity], [s.sessionId, Infinity]));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      for (const value of values) hands.push(trendHand(parseHandRecord(value)));
    }
    db.close();
    expect(hands).toHaveLength(100_000);
    const finishes = new Map<string, number>();
    for (const s of sessions) {
      if (s.finishingPosition !== undefined) finishes.set(s.sessionId, s.finishingPosition);
    }
    const expected: TrendData = {
      hands,
      sessionStarts: new Map(sessions.map((s) => [s.sessionId, s.startedAt])),
      finishes,
    };

    const filters = TABLE_SIZE_OPTIONS.flatMap(([tableSize]) =>
      GAME_TYPE_OPTIONS.flatMap(([gameType]) =>
        LINE_UP_OPTIONS.map(([lineUp]) => ({ tableSize, gameType, lineUp })),
      ),
    );
    const compare = (read: TrendData): void => {
      for (const filter of filters) {
        for (const [grouping] of GROUPING_OPTIONS) {
          expect(filteredStatisticsView(read, filter, grouping)).toEqual(
            filteredStatisticsView(expected, filter, grouping),
          );
        }
      }
    };

    const first = await store.trendData();
    expect(first.hands).toHaveLength(100_000);
    compare(first);
    // The second read uses the summaries the first one saved.
    let second = await store.trendData();
    expect(second).toEqual(first);
    compare(second);
    second = await store.trendData();
    expect(second).toEqual(first);

    const view = filteredStatisticsView(
      first,
      { tableSize: 'all', gameType: 'all', lineUp: 'all' },
      'hands',
    );
    expect(view.totals).toBe('100,000 hands over 400 sessions');
    expect(view.chart.kind === 'points' && view.chart.points).toHaveLength(200);
    expect(view.style?.kind === 'blocks' && view.style.blocks).toHaveLength(3);
    expect(view.g2Verdict).toBeDefined();
    expect(view.sitAndGo).toBeDefined();
  },
);
