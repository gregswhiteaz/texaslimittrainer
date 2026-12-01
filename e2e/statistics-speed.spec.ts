import { expect, test, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import { mixedGrades, nineSessions, statRecords } from '../tests/support/stat-records';
import {
  scalePoolKey,
  scalePools,
  scaleSessionRecord,
  slowStatsOpens,
  STATS_OPEN_SAMPLES,
  statsOpenLimitMs,
  statsOpenReport,
  statsScaleLayout,
} from '../tests/support/statistics-speed';
import { seedStoredRecords, seedStoredSessions } from './support/hand-records';

// TASK-11.1 (A-11): with 3,000 stored hands over 9 sessions, the 6th trend point shows within 1,000 ms of
// clicking Statistics on Home. Opt-in timing check: npm run e2e:slow.

const SLOW = process.env.TLH_SLOW_TESTS !== '1';
const SLOW_REASON = 'timing check: run npm run e2e:slow';
const BUDGET_MS = 1000;

test('3,000 stored hands open the Statistics trend within 1 second', async ({ page }) => {
  test.skip(SLOW, SLOW_REASON);
  const menu = page.getByRole('navigation', { name: 'Main menu' });
  await page.goto('/');
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');
  const { records, sessions } = statRecords(nineSessions(3000), mixedGrades);
  await page.evaluate(seedStoredSessions, sessions);
  await page.evaluate(seedStoredRecords, records);
  await page.reload();
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');

  const sixth = page.locator('circle[data-point]').nth(5);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('nav[aria-label="Main menu"] button')].find((b) =>
      b.textContent?.startsWith('Statistics'),
    );
    let started = 0;
    // Stops at the first moment the 6th point is visible (TASK-11.13 A-6): present, not visibility:hidden, and
    // a non-empty box. Checked on every DOM mutation and on every animation frame until then.
    (window as { __statsShown?: Promise<number> }).__statsShown = new Promise((resolve) => {
      let done = false;
      const visible = (): boolean => {
        const sixth = document.querySelectorAll('circle[data-point]')[5];
        if (sixth === undefined || !sixth.checkVisibility({ visibilityProperty: true }))
          return false;
        const box = sixth.getBoundingClientRect();
        return box.width > 0 && box.height > 0;
      };
      const check = (): void => {
        if (done || !visible()) return;
        done = true;
        observer.disconnect();
        resolve(performance.now() - started);
      };
      const observer = new MutationObserver(check);
      const frame = (): void => {
        check();
        if (!done) requestAnimationFrame(frame);
      };
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });
      requestAnimationFrame(frame);
    });
    started = performance.now();
    (button as HTMLButtonElement).click();
  });
  await expect(sixth).toBeVisible();
  const elapsed = await page.evaluate(
    () => (window as { __statsShown?: Promise<number> }).__statsShown,
  );
  expect(elapsed).toBeLessThanOrEqual(BUDGET_MS);
});

// TASK-11.12 (REQ-055.5): with 100,000 stored hands over 400 sessions, Statistics opens within 2.0 s at the 95th
// percentile over 200 opens. Opt-in timing check: npm run e2e:slow (STATS_OPEN_LIMIT_MS overrides the limit).
const ORIGIN = 'http://localhost:4173';

interface ScaleSeed {
  readonly sessionId: string;
  readonly startedAt: number;
  readonly hands: number;
  readonly pool: string;
}

/** Runs in the page: clones each session's hands from its pool (as cloneRecords does: pool[i % length], hand i + 1,
 *  completedAt startedAt + (i + 1) s) and adds them raw to tlh-trainer/hands, one transaction per session. */
async function seedScaleHands({
  pools,
  sessions,
}: {
  pools: Record<string, unknown[]>;
  sessions: ScaleSeed[];
}): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  for (const { sessionId, startedAt, hands, pool } of sessions) {
    const records = pools[pool] as object[];
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('hands', 'readwrite');
      const store = transaction.objectStore('hands');
      for (let i = 0; i < hands; i++) {
        store.add({
          ...structuredClone(records[i % records.length]),
          sessionId,
          handNumber: i + 1,
          completedAt: new Date(startedAt + (i + 1) * 1000).toISOString(),
        });
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
  db.close();
}

/** Clicks Statistics on Home and returns the ms from just before the click to the first DOM mutation or frame where
 *  the totals, both charts' points, 3 style blocks, the sit-and-go table and the G-2 verdict are all present (A-3). */
async function timedStatsOpen(page: Page): Promise<number> {
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('nav[aria-label="Main menu"] button')].find((b) =>
      b.textContent?.startsWith('Statistics'),
    );
    let started = 0;
    (window as { __statsShown?: Promise<number> }).__statsShown = new Promise((resolve) => {
      let done = false;
      const rendered = (): boolean =>
        document.querySelector('.stats-totals') !== null &&
        document.querySelector('circle[data-point]') !== null &&
        document.querySelector('circle[data-bb100-point]') !== null &&
        document.querySelectorAll('.stats-style-block').length === 3 &&
        document.querySelector('.stats-table') !== null &&
        document.querySelector('.stats-g2-verdict') !== null;
      const check = (): void => {
        if (done || !rendered()) return;
        done = true;
        observer.disconnect();
        resolve(performance.now() - started);
      };
      const observer = new MutationObserver(check);
      const frame = (): void => {
        check();
        if (!done) requestAnimationFrame(frame);
      };
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });
      requestAnimationFrame(frame);
    });
    started = performance.now();
    (button as HTMLButtonElement).click();
  });
  return page.evaluate(
    () => (window as { __statsShown?: Promise<number> }).__statsShown as Promise<number>,
  );
}

test('100,000 stored hands open Statistics within 2.0 s at the 95th percentile over 200 opens', async ({
  page,
  browserName,
}) => {
  test.skip(SLOW, SLOW_REASON);
  test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)');
  test.setTimeout(1_800_000);
  const limit = statsOpenLimitMs(process.env);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const menu = page.getByRole('navigation', { name: 'Main menu' });
  await page.goto('/');
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');

  const layout = statsScaleLayout();
  const pools: Record<string, readonly HandRecord[]> = { ...scalePools() };
  await page.evaluate(seedStoredSessions, layout.map(scaleSessionRecord));
  await page.evaluate(seedScaleHands, {
    pools: pools as Record<string, unknown[]>,
    sessions: layout.map((s) => ({
      sessionId: s.sessionId,
      startedAt: s.startedAt.getTime(),
      hands: s.hands,
      pool: scalePoolKey(s),
    })),
  });
  await page.reload();
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');

  const home = page.getByRole('button', { name: '← Home' });
  const back = async (): Promise<void> => {
    await home.click();
    await expect(menu).not.toHaveAttribute('data-paused', 'loading');
  };

  // Warm-up (A-1): builds and saves the summaries of the raw-seeded hands; not one of the samples.
  const first = await timedStatsOpen(page);
  await expect(page.locator('.stats-totals')).toHaveText('100,000 hands over 400 sessions');
  await expect(page.locator('.stats-style-block')).toHaveCount(3);
  await expect(page.locator('.stats-table')).toBeVisible();
  await expect(page.locator('.stats-g2-verdict')).toBeVisible();
  console.log(`Statistics first open (summaries built): ${first.toFixed(0)} ms`);
  await back();

  const times: number[] = [];
  for (let i = 0; i < STATS_OPEN_SAMPLES; i++) {
    times.push(await timedStatsOpen(page));
    await back();
  }
  const sorted = [...times].sort((a, b) => a - b);
  console.log(statsOpenReport(times, limit));
  console.log(
    `Statistics open: median ${(sorted[STATS_OPEN_SAMPLES / 2 - 1] as number).toFixed(2)} ms, min ${(sorted[0] as number).toFixed(2)} ms, max ${(sorted.at(-1) as number).toFixed(2)} ms`,
  );
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
  expect(slowStatsOpens(times, limit)).toEqual([]);
});
