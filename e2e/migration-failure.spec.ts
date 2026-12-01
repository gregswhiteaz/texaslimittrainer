import { expect, test, type Page } from '@playwright/test';
import { mixedGrades, statRecords } from '../tests/support/stat-records';
import { expectNoSeriousAxeViolations } from './support/axe';

// TASK-13.7 (REQ-054.3): when the 5 → 6 upgrade fails in the built app, the migration error screen names the
// step, offers no control, and the version 5 data stays as it was until a working build migrates it. The
// failure is injected by making IDBCursor.prototype.update throw (A-8). Text copied from
// src/ui/error/MigrationErrorScreen.tsx; the seed helpers are copied from e2e/schema-migration.spec.ts.

const ORIGIN = 'http://localhost:4173';
/** A blank page on the app's origin, so the database can be seeded before the app first opens it. */
const BLANK = `${ORIGIN}/migration-failure-seed`;
const MIGRATION_HEADING = 'Your data could not be updated';
const MIGRATION_MESSAGE = 'Could not update your data from version 5 to 6.';
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

/** Init script: every cursor update throws, so step 5→6 fails on the legacy hand. */
function breakCursorUpdate(): void {
  IDBCursor.prototype.update = () => {
    throw new Error('Injected migration failure');
  };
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

/** One session's 3 hand records from a real handWrite; hand 2 has no decisions (a pre-TASK-3.12 hand). */
function threeHands(): [object, Record<string, unknown>, object] {
  const records = statRecords(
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
  const [first, second, third] = records as [object, object, object];
  const legacy: Record<string, unknown> = { ...second };
  delete legacy.decisions;
  return [first, legacy, third];
}

const heading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: MIGRATION_HEADING, exact: true });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });

/** Seeds version 5 data on the app's origin, loads `/` with the broken cursor update and returns the dump
 *  taken before the load. */
async function showMigrationError(page: Page, hands: unknown[]): Promise<Dump> {
  await page.route(BLANK, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }),
  );
  await page.goto(BLANK);
  await page.evaluate(seedV5, hands);
  const before = await page.evaluate(dumpDatabase);
  await page.addInitScript(breakCursorUpdate);
  await page.goto('/');
  await expect(heading(page)).toBeVisible();
  return before;
}

test('a failed upgrade shows the step and keeps the data until a working build migrates it', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const hands = threeHands();
  const before = await showMigrationError(page, hands);
  expect(before.version).toBe(5);

  await expect(page.getByText(MIGRATION_MESSAGE, { exact: true })).toBeVisible();
  await expect(homeHeading(page)).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.tagName ?? 'BODY');
  expect(['H1', 'BODY']).toContain(focused);
  await expectNoSeriousAxeViolations(page);
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) {
    expect(url.startsWith('blob:') || new URL(url).origin === ORIGIN, url).toBe(true);
  }

  await page.waitForTimeout(1000);
  const after = await page.evaluate(dumpDatabase);
  expect(after).toEqual(before);
  expect(after.version).toBe(5);

  // A working build: the same data in a page without the injected failure.
  const fixed = await page.context().newPage();
  await fixed.goto('/');
  await expect(homeHeading(fixed)).toBeVisible();
  const migrated = await fixed.evaluate(dumpDatabase);
  expect(migrated.version).toBe(6);
  const [first, legacy, third] = hands;
  expect(migrated.stores.find((s) => s.name === 'hands')?.values).toEqual([
    first,
    { ...legacy, decisions: [], unreviewable: true },
    third,
  ]);
});

test('the migration error fits 1280x720 with wide fonts', async ({ page }) => {
  await showMigrationError(page, threeHands());
  for (const [label, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    const box = await page.locator('main').boundingBox();
    expect(box, label).not.toBeNull();
    const { x, width } = box as { x: number; width: number };
    expect(x, label).toBeGreaterThanOrEqual(0);
    expect(x + width, label).toBeLessThanOrEqual(1280);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, label).toBeLessThanOrEqual(1280);
    await expect(heading(page), label).toBeVisible();
    await expect(page.getByText(MIGRATION_MESSAGE, { exact: true }), label).toBeVisible();
  }
});
