import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { styleCounts, styleStats } from '../../src/stats/style-stats';
import {
  bb100Value,
  majorErrorPoints,
  orderHands,
  trendHand,
  type TrendData,
} from '../../src/stats/trends';
import { DB_VERSION, OPEN_TIMEOUT_MS, openHandStore } from '../../src/storage/hand-store';
import { parseHandRecord, type HandRecord } from '../../src/table/hand-record';
import { launchReady } from '../../src/ui/splash/launch';
import {
  rawContents,
  request,
  seedV1,
  testSchema,
  v1Fixture,
  withRawDb,
} from '../support/schema-fixture';

// TASK-13.6 (REQ-054): stored data is migrated in order, one version at a time, when a new build changes the
// schema. The fixture "test build" is openHandStore with testSchema (v3) over version-1 data (A-7).

const STORES = ['hands', 'meta', 'reports', 'sessions', 'settings'];
const versionsOf = (v: number) => ({
  settings: v,
  lastConfig: v,
  sessions: v,
  hands: v,
  reports: v,
  uiPreferences: v,
  meta: v,
});

/** Every stored hand of `store`'s fixture sessions, read through the store. */
async function storedHands(
  store: ReturnType<typeof openHandStore>,
  records: readonly HandRecord[],
): Promise<HandRecord[]> {
  return Promise.all(
    records.map(async ({ sessionId, handNumber }) => {
      const hand = await store.get(sessionId, handNumber);
      if (hand === null) throw new Error(`Missing hand ${sessionId}/${handNumber}`);
      return hand;
    }),
  );
}

describe('Schema migration acceptance (TASK-13.6)', () => {
  it('a fresh install records the current schema version for every store', async () => {
    expect(DB_VERSION).toBe(6);
    const factory = new IDBFactory();
    expect(await openHandStore(factory).schemaVersions()).toEqual(versionsOf(6));
    const raw = await withRawDb(factory, 'tlh-trainer', async (db) => ({
      version: db.version,
      names: [...db.objectStoreNames],
    }));
    expect(raw).toEqual({ version: 6, names: STORES });

    const log: string[] = [];
    const fixture = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log));
    expect(await fixture.schemaVersions()).toEqual(versionsOf(3));
    expect(log).toEqual(['0→1', '1→2', '2→3']);
  });

  it('version 1 data migrates through 1→2 then 2→3, each exactly once', async () => {
    const factory = new IDBFactory();
    const data = v1Fixture();
    expect(data.records).toHaveLength(1000);
    expect(data.sessions).toHaveLength(5);
    expect(data.reports).toHaveLength(4);
    await seedV1(factory, 'fixture', data);

    const log: string[] = [];
    const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log));
    expect(await store.count()).toBe(1000);
    expect(log).toEqual(['1→2', '2→3']);
    expect(await store.schemaVersions()).toEqual(versionsOf(3));
    const raw = await rawContents(factory, 'fixture');
    expect(raw.version).toBe(3);
    expect(raw.hands).toEqual(data.records);
  });

  it('migrated fixture keeps record counts and recomputed statistics', async () => {
    const factory = new IDBFactory();
    const data = v1Fixture();
    const userSeat = (data.records[0] as HandRecord).userSeat;
    const before: TrendData = {
      hands: data.records.map((r) => trendHand(parseHandRecord(r))),
      sessionStarts: new Map(data.sessions.map((s) => [s.sessionId, s.startedAt])),
      finishes: new Map(),
    };
    await seedV1(factory, 'fixture', data);

    const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema([]));
    expect(await store.count()).toBe(1000);
    const raw = await rawContents(factory, 'fixture');
    expect(raw.sessions).toEqual(data.sessions);
    expect(raw.reports).toHaveLength(4);
    for (const report of data.reports) {
      expect(await store.getReport(report.sessionId)).toEqual(report);
    }
    expect(await store.getReport((data.sessions[4] as { sessionId: string }).sessionId)).toBeNull();

    const hands = await storedHands(store, data.records);
    expect(styleStats(styleCounts(hands, userSeat))).toEqual(
      styleStats(styleCounts(data.records, userSeat)),
    );
    const after = await store.trendData();
    expect(after.hands).toHaveLength(1000);
    expect(after.sessionStarts).toEqual(before.sessionStarts);
    expect(bb100Value(orderHands(after))).toEqual(bb100Value(orderHands(before)));
    const points = majorErrorPoints(orderHands(after));
    expect(points).toHaveLength(2);
    expect(points).toEqual(majorErrorPoints(orderHands(before)));
  });

  it('stores at the current version run no migration and launch completes', async () => {
    const factory = new IDBFactory();
    await seedV1(factory, 'fixture', v1Fixture());
    const log: string[] = [];
    await openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log)).ready();
    expect(log).toEqual(['1→2', '2→3']);
    const migrated = await rawContents(factory, 'fixture');

    const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log));
    await store.ready();
    expect(log).toEqual(['1→2', '2→3']);
    expect(log).toHaveLength(2);
    await expect(
      launchReady(
        () => Promise.resolve(),
        () => store.ready(),
      ),
    ).resolves.toBeUndefined();
    expect(log).toHaveLength(2);
    expect(await rawContents(factory, 'fixture')).toEqual(migrated);
  });

  it('a hand stored without decisions becomes an unreviewable record and stays in history', async () => {
    const factory = new IDBFactory();
    const sessionId = 'c'.repeat(32);
    const { records } = v1Fixture();
    const [valid, original, base] = records
      .slice(0, 3)
      .map((r, i): HandRecord => ({ ...r, sessionId, handNumber: i + 1 })) as [
      HandRecord,
      HandRecord,
      HandRecord,
    ];
    const legacy: Record<string, unknown> = { ...original };
    delete legacy.decisions;
    const corrupt: Record<string, unknown> = { ...base, replayCode: 'bad' };
    delete corrupt.decisions;
    // A raw version 5 database, built with the v5 store ladder.
    await new Promise<void>((resolve, reject) => {
      const open = factory.open('tlh-trainer', 5);
      open.onupgradeneeded = () => {
        const db = open.result;
        db.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
        db.createObjectStore('sessions', { keyPath: 'sessionId' });
        db.createObjectStore('reports', { keyPath: 'sessionId' });
        db.createObjectStore('settings');
        db.createObjectStore('meta');
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const transaction = open.result.transaction('hands', 'readwrite');
        for (const value of [valid, legacy, corrupt]) transaction.objectStore('hands').add(value);
        transaction.oncomplete = () => {
          open.result.close();
          resolve();
        };
        transaction.onerror = () => reject(transaction.error);
      };
    });

    const store = openHandStore(factory);
    const marked = { ...legacy, decisions: [], unreviewable: true };
    expect(await store.get(sessionId, 2)).toEqual(marked);
    expect(await store.get(sessionId, 1)).toEqual(valid);
    await expect(store.get(sessionId, 3)).rejects.toThrow(
      new RangeError('Invalid hand record: replayCode'),
    );
    expect(await store.count()).toBe(3);
    const raw = await withRawDb(factory, 'tlh-trainer', async (db) => ({
      version: db.version,
      hands: await request(db.transaction('hands', 'readonly').objectStore('hands').getAll()),
    }));
    expect(raw).toEqual({ version: 6, hands: [valid, marked, corrupt] });

    const { hands } = await store.trendData();
    expect(hands.map((h) => h.handNumber)).toEqual([1, 2]);
    const expected = trendHand({ ...original, decisions: [] });
    expect(original.decisions.length).toBeGreaterThan(0);
    expect(hands[1]?.unhintedMajors).toBe(0);
    expect(hands[1]?.style).toEqual(expected.style);
    expect(hands[1]?.cash).toEqual(expected.cash);
  });
});
