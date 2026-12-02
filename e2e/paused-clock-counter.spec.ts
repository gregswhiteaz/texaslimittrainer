import { expect, test, type Page } from '@playwright/test';
import { axeWithPausedClock, installPausedClock, slicesUntil } from './support/paused-clock';

interface CounterWindow {
  __workerRequestsInFlight: () => number;
}

const inFlight = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as CounterWindow).__workerRequestsInFlight());

/** Home under the paused clock, with the app's own advice-worker ready request answered. */
async function pausedHome(page: Page): Promise<void> {
  await installPausedClock(page);
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main menu' })).not.toHaveAttribute(
    'data-paused',
    'loading',
  );
  await expect.poll(() => inFlight(page)).toBe(0);
}

test('an axe scan under the paused clock leaves no worker request in flight', async ({ page }) => {
  await pausedHome(page);
  await axeWithPausedClock(page);
  expect(await inFlight(page)).toBe(0);
  const start = Date.now();
  expect(await slicesUntil(page, async () => true)).toBe(true);
  expect(Date.now() - start).toBeLessThan(500);
});

test('bounded slicesUntil also waits out a silent worker before its check', async ({ page }) => {
  await pausedHome(page);
  await page.evaluate(() => {
    const url = URL.createObjectURL(
      new Blob(['onmessage = () => {};'], { type: 'text/javascript' }),
    );
    new Worker(url).postMessage('ping');
  });
  expect(await inFlight(page)).toBe(1);
  const fakeBefore = await page.evaluate(() => performance.now());
  const start = Date.now();
  expect(await slicesUntil(page, async () => true, 1)).toBe(true);
  const real = Date.now() - start;
  expect(real).toBeGreaterThanOrEqual(2000);
  expect(real).toBeLessThan(3000);
  expect(await page.evaluate(() => performance.now())).toBe(fakeBefore);
});
