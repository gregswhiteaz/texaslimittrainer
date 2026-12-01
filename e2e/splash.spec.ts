import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { buttonTabKey } from './support/keyboard';
import { delayWorkerReplies } from './support/paused-clock';

// TASK-2.12: the launch splash (REQ-001, REQ-060.3, REQ-061.3). The text is copied from
// src/ui/splash/SplashScreen.tsx, which Node cannot import (it imports the logo image).

const ORIGIN = 'http://localhost:4173';
const DIST_ASSETS = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const LOGO = readFileSync(fileURLToPath(new URL('../src/assets/tlh-logo.jpg', import.meta.url)));
const SPLASH_LOGO_ALT = 'TLH Trainer';
const SPLASH_TAGLINE = "Practise fixed-limit Hold'em. Learn from every hand.";
const SPLASH_LOADING = 'Loading rules engine and strategy charts…';
const SPLASH_ERROR = 'TLH Trainer could not load its rules engine and strategy charts.';

interface StrategyWindow {
  __tlhStrategyUnloadable?: boolean;
  __tlhAdviceWorkers?: number;
}

/**
 * Init script (A-4): counts advice-worker constructions in `__tlhAdviceWorkers`. While
 * `__tlhStrategyUnloadable` is true, each advice worker runs a blob script that throws on load, as a chart
 * failing to parse on import would; its `error` event is not re-reported to `window`.
 */
function installUnloadableStrategy(): void {
  const strategy = window as StrategyWindow;
  strategy.__tlhStrategyUnloadable = true;
  strategy.__tlhAdviceWorkers = 0;
  const failing = URL.createObjectURL(
    new Blob(["throw new Error('Injected strategy data failure');"], { type: 'text/javascript' }),
  );
  const RealWorker = window.Worker;
  class UnloadableWorker extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      const advice = String(url).includes('advice.worker');
      const unloadable = advice && strategy.__tlhStrategyUnloadable === true;
      super(unloadable ? failing : url, options);
      if (advice) strategy.__tlhAdviceWorkers = (strategy.__tlhAdviceWorkers ?? 0) + 1;
      if (unloadable) this.addEventListener('error', (event) => event.preventDefault());
    }
  }
  window.Worker = UnloadableWorker;
}

const logo = (page: Page) => page.getByRole('img', { name: SPLASH_LOGO_ALT, exact: true });
const progress = (page: Page) => page.getByRole('progressbar');
const status = (page: Page) => page.getByRole('status');
const alert = (page: Page) => page.getByRole('alert');
const retry = (page: Page) => page.getByRole('button', { name: 'Retry', exact: true });
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const newGame = (page: Page) => page.getByRole('button', { name: /^New game/ });
const adviceWorkers = (page: Page) =>
  page.evaluate(() => (window as StrategyWindow).__tlhAdviceWorkers ?? 0);
const setUnloadable = (page: Page, unloadable: boolean) =>
  page.evaluate((value) => {
    (window as StrategyWindow).__tlhStrategyUnloadable = value;
  }, unloadable);

function recordRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  return requests;
}

function expectOwnRequests(requests: readonly string[]): void {
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) {
    expect(url.startsWith('blob:') || new URL(url).origin === ORIGIN, url).toBe(true);
  }
}

async function expectFailedSplash(page: Page): Promise<void> {
  await expect(alert(page)).toHaveText(SPLASH_ERROR);
  await expect(retry(page)).toBeVisible();
  await expect(logo(page)).toBeVisible();
  await expect(progress(page)).toHaveCount(0);
  await expect(menu(page)).toHaveCount(0);
}

async function openFailedSplash(page: Page): Promise<string[]> {
  const requests = recordRequests(page);
  await page.addInitScript(installUnloadableStrategy);
  await page.goto('/');
  await expectFailedSplash(page);
  return requests;
}

test('launch shows the logo and a loading indicator until loading completes', async ({
  page,
  context,
}) => {
  const requests = recordRequests(page);
  await page.addInitScript(delayWorkerReplies, 2_000);
  await page.goto('/');

  await expect(logo(page)).toBeVisible();
  expect(await logo(page).getAttribute('src')).toMatch(/\/assets\/tlh-logo-[^/]*\.jpg$/);
  await expect(progress(page)).toBeVisible();
  await expect(progress(page)).not.toHaveAttribute('aria-valuenow');
  await expect(progress(page)).toHaveAccessibleName(SPLASH_LOADING);
  await expect(status(page)).toHaveText(SPLASH_LOADING);
  await expect(page.getByText(SPLASH_TAGLINE, { exact: true })).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
  await expect(retry(page)).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  await expect(homeHeading(page)).toBeVisible({ timeout: 10_000 });
  await expect(newGame(page)).toBeVisible();
  await expect(logo(page)).toHaveCount(0);
  await expect(progress(page)).toHaveCount(0);
  await expect(status(page)).toHaveCount(0);
  expectOwnRequests(requests);

  const normal = await context.newPage();
  await normal.goto('/');
  await expect(homeHeading(normal)).toBeVisible();
  await expect(newGame(normal)).toBeVisible();
});

test('unloadable strategy data shows the error and Retry and never Home', async ({ page }) => {
  const requests = await openFailedSplash(page);
  await expect(retry(page)).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  await page.waitForTimeout(1_000);
  await expect(menu(page)).toHaveCount(0);
  await expect(homeHeading(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toHaveCount(0);
  await expect(alert(page)).toHaveText(SPLASH_ERROR);
  expectOwnRequests(requests);
});

test('retry after the data becomes loadable opens home', async ({ page }) => {
  await openFailedSplash(page);
  const before = await adviceWorkers(page);

  await setUnloadable(page, false);
  await retry(page).click();

  await expect(newGame(page)).toBeVisible();
  expect(await adviceWorkers(page)).toBe(before + 1);
  await expect(alert(page)).toHaveCount(0);
  await expect(retry(page)).toHaveCount(0);

  await newGame(page).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Table' })).toHaveCount(1);
  await expect(
    page.locator('[aria-label="Your actions"] button:not(:disabled)').first(),
  ).toBeVisible({ timeout: 15_000 });
});

test('retry while still unloadable shows the error and retry again', async ({ page }) => {
  await openFailedSplash(page);
  const before = await adviceWorkers(page);

  const tabKey = await buttonTabKey(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(retry(page)).not.toBeFocused();
  // From a blurred page the browser may first step through its own focus stops, so Tab at most three times.
  for (
    let i = 0;
    i < 3 && !(await retry(page).evaluate((b) => b === document.activeElement));
    i++
  ) {
    await page.keyboard.press(tabKey);
  }
  await expect(retry(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => adviceWorkers(page)).toBe(before + 1);
  await expectFailedSplash(page);

  await retry(page).click();
  await expect.poll(() => adviceWorkers(page)).toBe(before + 2);
  await expectFailedSplash(page);
});

test('splash and home show the same single logo asset', async ({ page }) => {
  await page.addInitScript(delayWorkerReplies, 2_000);
  await page.goto('/');
  const splashSrc = await logo(page).evaluate((img: HTMLImageElement) => img.src);
  await expect(homeHeading(page)).toBeVisible({ timeout: 10_000 });
  const homeSrc = await page.locator('main img').evaluate((img: HTMLImageElement) => img.src);
  expect(homeSrc).toBe(splashSrc);

  const jpgs = readdirSync(DIST_ASSETS).filter((name) => name.endsWith('.jpg'));
  expect(jpgs).toHaveLength(1);
  expect(readFileSync(join(DIST_ASSETS, jpgs[0] ?? '')).equals(LOGO)).toBe(true);
  expect(new URL(splashSrc).pathname).toBe(`/assets/${jpgs[0] ?? ''}`);
});
