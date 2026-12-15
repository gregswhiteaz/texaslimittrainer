import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { DB_NAME, DB_VERSION, OPEN_TIMEOUT_MS, openHandStore } from '../../src/storage/hand-store';
import { APP_SCHEMA, type Schema } from '../../src/storage/migrations';
import { pinTimeZone } from '../support/time-zone';
import { dumpStores, seedStores, storedReads, type StoreDump } from '../support/v110-compat';

/** Captured once at tag v1.1.0 (4254c346) by scripted play on the worker path; never regenerated (A-6). */
const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/v1.1.0/stored-data.json', import.meta.url), 'utf8'),
) as {
  readonly capturedAt: string;
  readonly timeZone: string;
  readonly hands: [string, number][];
  readonly sessions: string[];
  readonly dump: StoreDump;
  readonly shown: Record<string, unknown>;
};

pinTimeZone('America/Phoenix');

const factory = new IDBFactory();
/** The `from` of every migration step the app ran. */
const stepsRun: number[] = [];
const spySchema: Schema = {
  ...APP_SCHEMA,
  steps: APP_SCHEMA.steps.map((step) => ({
    from: step.from,
    run: (context, done) => {
      stepsRun.push(step.from);
      step.run(context, done);
    },
  })),
};

let store: Promise<ReturnType<typeof openHandStore>> | undefined;
/** The fixture's v1.1.0 database, opened once by the app's store. */
const opened = () =>
  (store ??= seedStores(factory, fixture.dump).then(async () => {
    const appStore = openHandStore(factory, DB_NAME, OPEN_TIMEOUT_MS, spySchema);
    await appStore.ready();
    return appStore;
  }));

let reads: Promise<Record<string, unknown>> | undefined;
const shown = () =>
  (reads ??= opened().then(
    (s) => storedReads(s, fixture.hands, fixture.sessions) as Promise<Record<string, unknown>>,
  ));

const pick = (values: Record<string, unknown>, keys: readonly string[]) =>
  Object.fromEntries(keys.map((key) => [key, values[key]]));

const STORED = [
  'count',
  'hands',
  'sessions',
  'settings',
  'persistentStorage',
  'lastConfig',
  'actionLogCollapsed',
  'lastRunVersion',
] as const;
const VIEWS = ['statistics', 'latestReport', 'trend', 'pausedSession'] as const;

describe('TASK-16.11 v1.1.0 stored data', () => {
  it('v1.1.0 stored data opens without running a migration step', async () => {
    expect(fixture.capturedAt).toBe('4254c346');
    expect(fixture.timeZone).toBe('America/Phoenix');
    expect(fixture.dump.version).toBe(6);
    const appStore = await opened();
    expect(fixture.dump.version).toBe(DB_VERSION);
    expect(stepsRun).toEqual([]);
    const versions = await appStore.schemaVersions();
    expect(Object.keys(versions).length).toBeGreaterThan(0);
    for (const version of Object.values(versions)) expect(version).toBe(fixture.dump.version);
  });

  it('every stored hand, session, report and setting reads back with the v1.1.0 values', async () => {
    const now = await shown();
    expect(fixture.hands).toHaveLength(24);
    expect(fixture.sessions).toHaveLength(2);
    expect(now.count).toBe(24);
    expect(now.settings).toMatchObject({ cardBack: 'green', fourColourDeck: true });
    expect(now.lastRunVersion).toBe('1.1.0');
    expect(pick(now, STORED)).toEqual(pick(fixture.shown, STORED));
  });

  it('the statistics, session report and resume views show the v1.1.0 values', async () => {
    const now = await shown();
    expect(now.statistics).toHaveLength(15);
    const latest = now.latestReport as { tiles: { label: string; value: string }[] };
    expect(latest.tiles[0]).toMatchObject({ label: 'Hands played', value: '16' });
    expect((now.pausedSession as { session: unknown }).session).not.toBeNull();
    expect(pick(now, VIEWS)).toEqual(pick(fixture.shown, VIEWS));
  });

  it('loading v1.1.0 data leaves every stored record unchanged', async () => {
    await shown();
    expect(await dumpStores(factory)).toEqual(fixture.dump);
  });
});
