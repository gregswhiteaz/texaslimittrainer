import { expect, test, type Page } from '@playwright/test';
import { mixedGrades, statRecords } from '../tests/support/stat-records';
import { readStore } from './support/hand-records';

// TASK-13.6 (REQ-054): the built app upgrades stored data to schema version 6 before Home shows, and a hand stored
// before decisions were recorded (TASK-3.12) survives the 5 → 6 upgrade as an unreviewable record.

const ORIGIN = 'http://localhost:4173';
/** A blank page on the app's origin, so the database can be seeded before the app first opens it. */
const BLANK = `${ORIGIN}/schema-migration-seed`;
const STORES = ['hands', 'meta', 'reports', 'sessions', 'settings'];

interface MigrationWindow {
  __tlhOpenSuccessAt?: number;
  __tlhHomeAt?: number;
}

/** Init script: records when the first open of tlh-trainer succeeds and when Home's "TLH Trainer" h1 first
 *  enters the DOM (performance.now()). The app's `onsuccess` handler for that open runs `delayMs` after the
 *  event, as after a slow migration, so the check fails if Home does not wait for the open. */
function recordLaunchTimes(delayMs: number): void {
  const times = window as MigrationWindow;
  const realOpen = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (this: IDBFactory, name: string, version?: number) {
    const request = realOpen.call(this, name, version);
    if (name !== 'tlh-trainer') return request;
    let handler: IDBOpenDBRequest['onsuccess'] = null;
    Object.defineProperty(request, 'onsuccess', {
      configurable: true,
      get: () => handler,
      set: (value: IDBOpenDBRequest['onsuccess']) => {
        handler = value;
      },
    });
    request.addEventListener('success', (event) => {
      setTimeout(() => {
        times.__tlhOpenSuccessAt ??= performance.now();
        handler?.call(request, event);
      }, delayMs);
    });
    return request;
  };
  new MutationObserver((_, observer) => {
    const heading = document.querySelector('h1');
    if (heading?.textContent === 'TLH Trainer') {
      times.__tlhHomeAt = performance.now();
      observer.disconnect();
    }
  }).observe(document, { childList: true, subtree: true });
}

/** Runs in the page: creates tlh-trainer at version 5 as the v5 app did and adds `records` to its hands. */
function seedV5(records: unknown[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 5);
    open.onupgradeneeded = () => {
      const db = open.result;
      db.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      db.createObjectStore('sessions', { keyPath: 'sessionId' });
      db.createObjectStore('reports', { keyPath: 'sessionId' });
      db.createObjectStore('settings').put(
        {
          defaultSpeed: 'rapid',
          autoOpenReview: true,
          showOpponentStyles: true,
          fourColourDeck: false,
          botBanter: true,
        },
        'settings',
      );
      db.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('hands', 'readwrite');
      for (const record of records) transaction.objectStore('hands').add(record);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Runs in the page: the version and store names of tlh-trainer, opened at its current version. */
function databaseShape(): Promise<{ version: number; names: string[] }> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const shape = { version: db.version, names: [...db.objectStoreNames] };
      db.close();
      resolve(shape);
    };
  });
}

const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });

/** Opens a blank page on the app's origin and seeds a version 5 database holding `records`. */
async function seedBeforeLoad(page: Page, records: unknown[]): Promise<void> {
  await page.route(BLANK, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }),
  );
  await page.goto(BLANK);
  await page.evaluate(seedV5, records);
}

/** One session's 3 hand records from a real handWrite. */
const threeHands = () =>
  statRecords(
    [
      {
        sessionId: 'd'.repeat(32),
        startedAt: new Date('2026-10-01T00:00:00Z'),
        hands: 3,
        ended: false,
      },
    ],
    mixedGrades,
  ).records;

test('home appears only after the database upgrade has finished', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await seedBeforeLoad(page, threeHands());
  await page.addInitScript(recordLaunchTimes, 1000);
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();

  const times = await page.evaluate(() => {
    const { __tlhOpenSuccessAt, __tlhHomeAt } = window as MigrationWindow;
    return { openSuccess: __tlhOpenSuccessAt, home: __tlhHomeAt };
  });
  expect(times.openSuccess).toEqual(expect.any(Number));
  expect(times.home).toEqual(expect.any(Number));
  expect(times.openSuccess as number).toBeLessThan(times.home as number);
  expect((await page.evaluate(databaseShape)).version).toBe(6);

  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) {
    expect(url.startsWith('blob:') || new URL(url).origin === ORIGIN, url).toBe(true);
  }
});

test('a fresh install opens home at schema version 6', async ({ page }) => {
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  expect(await page.evaluate(databaseShape)).toEqual({ version: 6, names: STORES });
});

test('a hand stored before decisions survives the upgrade', async ({ page }) => {
  const records = threeHands();
  const [first, second, third] = records as [object, object, object];
  const legacy: Record<string, unknown> = { ...second };
  delete legacy.decisions;
  await seedBeforeLoad(page, [first, legacy, third]);
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();

  expect(await page.evaluate(readStore, 'hands')).toEqual([
    first,
    { ...legacy, decisions: [], unreviewable: true },
    third,
  ]);
  expect((await page.evaluate(databaseShape)).version).toBe(6);
});
