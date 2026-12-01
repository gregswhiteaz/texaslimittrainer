import { expect, test, type Browser, type Page } from '@playwright/test';
import { readStore, storedRecords } from './support/hand-records';
import { installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { checkOrCall, enabledActions, handOver, header } from './support/table-locators';

// TASK-12.8 (SPEC-07, A-6): with Bot banter off a live game shows no bubble, and every action is the one the
// same game makes with banter on. Opt-in slow: run npm run e2e:slow.

test.skip(process.env.TLH_SLOW_TESTS !== '1', 'replay check: run npm run e2e:slow');

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003 (the same deck every hand). */
const WORDS = [0x9e3779b9, 1, 2, 3];
const DEFAULTS = {
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
};

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const bubbles = (page: Page) => page.locator('.banter-bubble');

async function headerHand(page: Page): Promise<number> {
  return Number(/Hand #(\d+)/.exec((await header(page).textContent()) ?? '')?.[1]);
}

/** A fresh browser context (fresh IndexedDB) on Home with the pinned words and a paused clock. */
async function launch(browser: Browser, requests: string[]): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('request', (request) => requests.push(request.url()));
  await page.addInitScript(stubReplayWords, WORDS);
  await installPausedClock(page);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  return page;
}

async function startGame(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
}

/** Checks or calls at each user turn and deals on, until `done` holds; `each` runs at every step. */
async function play(
  page: Page,
  done: () => Promise<boolean>,
  each: () => Promise<void> = async () => undefined,
): Promise<void> {
  const dealNext = page.getByRole('button', { name: 'Deal next hand' });
  await runUntil(
    page,
    async () => {
      await each();
      if (await done()) return true;
      if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
      else if ((await dealNext.count()) > 0) await dealNext.click();
      return null;
    },
    { maxRealMs: 100_000, label: 'game did not reach the target' },
  );
}

const atResultOf = (page: Page, hand: number) => async (): Promise<boolean> =>
  (await headerHand(page)) === hand && (await handOver(page).count()) > 0;

/** The stored `actions` of hands 1..last, by hand number (polled until all are stored). */
async function storedActions(page: Page, last: number): Promise<unknown[]> {
  let records: Record<string, unknown>[] = [];
  await expect
    .poll(async () => {
      records = await storedRecords(page);
      return records.length;
    })
    .toBeGreaterThanOrEqual(last);
  return records
    .filter((r) => (r.handNumber as number) <= last)
    .sort((a, b) => (a.handNumber as number) - (b.handNumber as number))
    .map((r) => r.actions);
}

test('with Bot banter off a live game shows no bubble and every action matches the same game with banter on', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const requests: string[] = [];

  const on = await launch(browser, requests);
  await startGame(on);
  await play(on, async () => (await bubbles(on).count()) > 0);
  const last = await headerHand(on);
  expect(last).toBeLessThanOrEqual(30);
  await play(on, atResultOf(on, last));
  const actionsOn = await storedActions(on, last);
  expect(actionsOn).toHaveLength(last);
  await on.context().close();

  const off = await launch(browser, requests);
  await menu(off)
    .getByRole('button', { name: /^Settings/ })
    .click();
  const toggle = off
    .getByRole('region', { name: 'Display', exact: true })
    .getByRole('checkbox', { name: 'Bot banter', exact: true });
  await expect(toggle).toBeEnabled();
  await toggle.focus();
  await off.keyboard.press('Space');
  await expect(toggle).not.toBeChecked();
  await expect
    .poll(() => off.evaluate(readStore, 'settings'))
    .toEqual([{ ...DEFAULTS, botBanter: false }]);
  await off.getByRole('button', { name: '← Home' }).click();
  await startGame(off);
  await play(off, atResultOf(off, last), async () => {
    expect(await bubbles(off).count()).toBe(0);
  });
  expect(await storedActions(off, last)).toEqual(actionsOn);
  await off.context().close();

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
