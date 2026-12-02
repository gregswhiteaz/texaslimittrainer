import { expect, test, type Page } from '@playwright/test';
import { mixedGrades, statRecords } from '../tests/support/stat-records';
import { seedStoredEntries, seedStoredRecords, seedStoredSessions } from './support/hand-records';
import { axeWithPausedClock, installPausedClock } from './support/paused-clock';

// TASK-13.8 (AC#7): when the stored database is newer than the running build (a VersionError on open), the app
// shows the newer-data screen instead of Home and writes nothing. Text copied from
// src/ui/error/NewerDataScreen.tsx; dumpDatabase is copied from e2e/migration-failure.spec.ts (it opens the
// database without a version, so it never upgrades it or hits the VersionError itself).

const ORIGIN = 'http://localhost:4173';
const HEADING = 'A newer version of TLH Trainer is needed';
const MESSAGE = 'Your data was saved by a newer version of TLH Trainer than this one.';
const ACTION =
  'Nothing was changed. Close TLH Trainer and open it again, or reload the page, to get the latest version.';

interface Dump {
  readonly version: number;
  readonly stores: {
    readonly name: string;
    readonly keys: unknown[];
    readonly values: unknown[];
  }[];
}

/** Runs in the page: tlh-trainer opened at its current version (never upgraded), with every store's keys and
 *  values in store-name order. */
function dumpDatabase(): Promise<Dump> {
  const read = <T>(request: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer');
    open.onerror = () => reject(open.error);
    open.onsuccess = async () => {
      const db = open.result;
      const names = [...db.objectStoreNames].sort();
      const transaction = db.transaction(names, 'readonly');
      const stores = await Promise.all(
        names.map(async (name) => ({
          name,
          keys: (await read(transaction.objectStore(name).getAllKeys())) as unknown[],
          values: await read(transaction.objectStore(name).getAll()),
        })),
      );
      const version = db.version;
      db.close();
      resolve({ version, stores });
    };
  });
}

/** Runs in the page: reopens tlh-trainer at version 7 (the app's connection closes on versionchange). */
function bumpToVersion7(): Promise<number> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 7);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const { version } = open.result;
      open.result.close();
      resolve(version);
    };
  });
}

const heading = (page: Page) => page.getByRole('heading', { level: 1, name: HEADING, exact: true });
const homeHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'TLH Trainer', exact: true });

test('a database newer than this build shows the reload screen and writes nothing', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  const { records, sessions } = statRecords(
    [
      {
        sessionId: 'e'.repeat(32),
        startedAt: new Date('2026-10-01T00:00:00Z'),
        hands: 3,
        ended: false,
      },
    ],
    mixedGrades,
  );
  await page.evaluate(seedStoredSessions, sessions);
  await page.evaluate(seedStoredRecords, records);
  await page.evaluate(seedStoredEntries, [
    [
      'settings',
      'settings',
      {
        defaultSpeed: 'realistic',
        autoOpenReview: false,
        showOpponentStyles: true,
        fourColourDeck: true,
        botBanter: false,
      },
    ],
  ] as [string, string, unknown][]);
  expect(await page.evaluate(bumpToVersion7)).toBe(7);
  const before = await page.evaluate(dumpDatabase);
  expect(before.version).toBe(7);
  for (const store of ['hands', 'sessions', 'settings']) {
    expect(before.stores.find((s) => s.name === store)?.values.length, store).toBeGreaterThan(0);
  }

  await page.reload();
  await expect(heading(page)).toBeVisible();
  await expect(page.getByText(MESSAGE, { exact: true })).toBeVisible();
  await expect(page.getByText(ACTION, { exact: true })).toBeVisible();
  await expect(homeHeading(page)).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toHaveCount(0);
  await expect(page.getByRole('button')).toHaveCount(0);
  await axeWithPausedClock(page);
  const box = await page.locator('main').boundingBox();
  expect(box).not.toBeNull();
  const { x, y, width, height } = box as { x: number; y: number; width: number; height: number };
  expect(x).toBeGreaterThanOrEqual(0);
  expect(y).toBeGreaterThanOrEqual(0);
  expect(x + width).toBeLessThanOrEqual(1280);
  expect(y + height).toBeLessThanOrEqual(720);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);

  await page.clock.runFor(2000);
  const after = await page.evaluate(dumpDatabase);
  expect(after).toEqual(before);
  expect(after.version).toBe(7);
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) {
    expect(url.startsWith('blob:') || new URL(url).origin === ORIGIN, url).toBe(true);
  }
});
