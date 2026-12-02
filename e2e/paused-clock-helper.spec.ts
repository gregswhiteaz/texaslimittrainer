import { expect, test, type Page } from '@playwright/test';
import {
  delayWorkerReplies,
  installPausedClock,
  runUntilMyTurn,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { clickAction, handOver, header } from './support/table-locators';

/** TASK-3.1's pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
/** A slow CI runner: each check takes this long in real time after reading the DOM. */
const CHECK_LAG_MS = 100;

interface CounterWindow {
  __workerRequestsInFlight: () => number;
  __silent: Worker;
}

const pageNow = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const inFlight = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as CounterWindow).__workerRequestsInFlight());

/** Home under the paused clock, with a blob Worker that never replies and has been posted one message. */
async function silentWorker(page: Page): Promise<void> {
  await installPausedClock(page);
  await page.goto('/');
  // The app's own advice-worker ready request must have been posted and answered first:
  // the Home menu stops loading only once that reply has landed.
  await expect(page.getByRole('navigation', { name: 'Main menu' })).not.toHaveAttribute(
    'data-paused',
    'loading',
  );
  await expect.poll(() => inFlight(page)).toBe(0);
  await page.evaluate(() => {
    const url = URL.createObjectURL(
      new Blob(['onmessage = () => {};'], { type: 'text/javascript' }),
    );
    const worker = new Worker(url);
    (window as unknown as CounterWindow).__silent = worker;
    worker.postMessage('ping');
  });
}

test('slicesUntil sees a late worker reply at the fake time it lands', async ({ page }) => {
  await page.addInitScript(delayWorkerReplies, 20);
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main menu' })).not.toHaveAttribute(
    'data-paused',
    'loading',
  );
  await page
    .getByRole('navigation', { name: 'Main menu' })
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/ · Hand #1$/);

  await clickAction(page, 'Fold');
  const laggedHandOver = async () => {
    const seen = (await handOver(page).count()) > 0;
    await new Promise((resolve) => setTimeout(resolve, CHECK_LAG_MS));
    return seen;
  };
  expect(await slicesUntil(page, laggedHandOver)).toBe(true);

  await slices(page, 29);
  await expect(header(page)).toHaveText(/ · Hand #1$/);
  expect(
    await slicesUntil(
      page,
      async () => /Hand #2$/.test((await header(page).textContent()) ?? ''),
      2,
    ),
  ).toBe(true);
});

test('slicesUntil gives up waiting for a silent worker after 2 s real', async ({ page }) => {
  await silentWorker(page);
  expect(await inFlight(page)).toBe(1);
  const fakeBefore = await pageNow(page);
  const start = Date.now();
  expect(await slicesUntil(page, async () => true)).toBe(true);
  const real = Date.now() - start;
  expect(real).toBeGreaterThanOrEqual(2000);
  expect(real).toBeLessThan(3000);
  expect(await pageNow(page)).toBe(fakeBefore);
});

test('a terminated worker no longer holds slicesUntil', async ({ page }) => {
  await silentWorker(page);
  await page.evaluate(() => (window as unknown as CounterWindow).__silent.terminate());
  expect(await inFlight(page)).toBe(0);
  const start = Date.now();
  expect(await slicesUntil(page, async () => true)).toBe(true);
  expect(Date.now() - start).toBeLessThan(500);
});
