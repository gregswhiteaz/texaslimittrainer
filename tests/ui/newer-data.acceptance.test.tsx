// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb';
import v8 from 'node:v8';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DB_VERSION, openHandStore } from '../../src/storage/hand-store';
import { NewerDataError } from '../../src/storage/migrations';
import { AppRoot } from '../../src/ui/AppRoot';
import {
  NEWER_DATA_ACTION,
  NEWER_DATA_HEADING,
  NEWER_DATA_MESSAGE,
  NewerDataScreen,
} from '../../src/ui/error/NewerDataScreen';
import { launchReady } from '../../src/ui/splash/launch';
import { rawStores, v1Fixture } from '../support/schema-fixture';

// TASK-13.8 (AC#7): a database newer than this build (VersionError on open) shows the newer-data screen, never
// Home over failing storage, and writes nothing. App is a stub and launchReady is the real one bound to a
// fixture store, as in tests/ui/migration-error.acceptance.test.tsx.

type AppStore = ReturnType<typeof openHandStore>;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const launchStore = vi.hoisted(() => ({ current: null as AppStore | null }));

vi.mock('../../src/ui/splash/launch', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/ui/splash/launch')>();
  return {
    launchReady: (...args: Parameters<typeof actual.launchReady>) =>
      args.length > 0
        ? actual.launchReady(...args)
        : actual.launchReady(
            () => Promise.resolve(),
            () => (launchStore.current as AppStore).ready(),
          ),
  };
});

vi.mock('../../src/ui/App', () => ({ default: () => <h1>TLH Trainer</h1> }));

const CONTROLS =
  'button, a, input, select, textarea, form, dialog, [role="button"], [role="link"], [role="dialog"], [role="alertdialog"], [tabindex]:not([tabindex="-1"])';

const roots: { root: Root; container: HTMLElement }[] = [];

afterEach(() => {
  for (const { root, container } of roots.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.restoreAllMocks();
});

/** A database at DB_VERSION + 1 with a record in every store. */
function seedNewer(factory: IDBFactory): Promise<void> {
  const { records, sessions, reports } = v1Fixture();
  return new Promise((resolve, reject) => {
    const open = factory.open('tlh-trainer', DB_VERSION + 1);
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
      const db = open.result;
      const transaction = db.transaction(
        ['hands', 'sessions', 'reports', 'settings', 'meta'],
        'readwrite',
      );
      for (const record of records.slice(0, 20)) transaction.objectStore('hands').add(record);
      for (const session of sessions) transaction.objectStore('sessions').add(session);
      for (const report of reports) transaction.objectStore('reports').add(report);
      transaction.objectStore('settings').put({ futureSetting: true }, 'settings');
      transaction.objectStore('meta').put({ version: '9.9.9' }, 'appVersion');
      transaction.objectStore('meta').put({ granted: true }, 'persistentStorage');
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Mounts AppRoot with launch bound to `store` and waits until the splash has gone. */
async function mountApp(store: AppStore): Promise<HTMLElement> {
  launchStore.current = store;
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });
  act(() => root.render(<AppRoot />));
  for (let i = 0; i < 500 && container.querySelector('.splash-screen') !== null; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  return container;
}

const headings = (container: HTMLElement): string[] =>
  [...container.querySelectorAll('h1')].map((h) => h.textContent ?? '');

describe('Newer data acceptance (TASK-13.8)', () => {
  it('a newer database shows the reload screen, not Home, and writes nothing', async () => {
    const factory = new IDBFactory();
    await seedNewer(factory);
    const before = await rawStores(factory, 'tlh-trainer');
    expect(before.version).toBe(DB_VERSION + 1);
    expect(before.stores.every(({ values }) => values.length > 0)).toBe(true);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const container = await mountApp(openHandStore(factory));
    expect(headings(container)).toEqual([NEWER_DATA_HEADING]);
    expect([...container.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Your data was saved by a newer version of TLH Trainer than this one.',
      'Nothing was changed. Close TLH Trainer and open it again, or reload the page, to get the latest version.',
    ]);
    expect(container.querySelector('.splash-screen')).toBeNull();
    expect(document.activeElement).toBe(container.querySelector('h1'));
    expect(container.querySelectorAll(CONTROLS)).toHaveLength(0);

    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toBe('Stored data is newer than this version');
    expect(log.mock.calls[0]?.[1]).toMatchObject({ name: 'VersionError' });

    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    const after = await rawStores(factory, 'tlh-trainer');
    expect(Buffer.compare(v8.serialize(after), v8.serialize(before))).toBe(0);

    expect(renderToString(<NewerDataScreen />)).toBe(
      `<main class="screen error-screen"><h1>${NEWER_DATA_HEADING}</h1><p class="error-message">${NEWER_DATA_MESSAGE}</p><p class="error-message">${NEWER_DATA_ACTION}</p></main>`,
    );
  }, 30_000);

  it('the newer-data error wins over a failed strategy load', async () => {
    const factory = new IDBFactory();
    await seedNewer(factory);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rejected = await launchReady(
      () => Promise.reject(new Error('strategy failed')),
      () => openHandStore(factory).ready(),
    ).then(
      () => null,
      (error: unknown) => error,
    );
    expect(rejected).toBeInstanceOf(NewerDataError);
    expect(rejected).toMatchObject({
      message: 'Stored data is newer than this version',
      cause: { name: 'VersionError' },
    });
  });

  it('any other storage error still lets launch go on', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = new Error('disk unavailable');
    await expect(
      launchReady(
        () => Promise.resolve(),
        () => Promise.reject(error),
      ),
    ).resolves.toBeUndefined();
    expect(log.mock.calls).toEqual([['Stored data could not be opened', error]]);
  });
});
