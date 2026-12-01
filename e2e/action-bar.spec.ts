import { expect, test, type Page } from '@playwright/test';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import {
  actionCount,
  checkOrCall,
  clickAction,
  expectToAct,
  handOver,
  nextTurn,
  tableSection,
  yourActions,
} from './support/table-locators';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 000000b8. With Game Config's Mixed bots (TASK-2.5
 *  Q-3) the user calls preflop, then the flop and turn are checked to the user. */
const WORDS = [0x9e3779b9, 1, 2, 0xb8];
const IDLE = ['Fold', 'Call', 'Raise'];

async function openApp(page: Page): Promise<void> {
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
}

const actionButtons = (page: Page) => yourActions(page).getByRole('button');

async function buttonTexts(page: Page): Promise<string[]> {
  return actionButtons(page).allTextContents();
}

async function expectAll(page: Page, state: 'enabled' | 'disabled'): Promise<void> {
  const buttons = await actionButtons(page).all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    if (state === 'enabled') await expect(button).toBeEnabled();
    else await expect(button).toBeDisabled();
  }
}

async function forceClickEvery(page: Page): Promise<void> {
  for (const button of await actionButtons(page).all()) await button.click({ force: true });
}

async function expectMinimumSize(page: Page, count: number): Promise<void> {
  const buttons = await actionButtons(page).all();
  expect(buttons).toHaveLength(count);
  for (const button of buttons) {
    const box = await button.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
}

test('my action bar shows exact amounts at each decision', async ({ page }) => {
  await openApp(page);
  const seen: Record<string, string[]> = {};

  while ((await nextTurn(page)) === 'user') {
    const street = (await tableSection(page).getAttribute('data-street')) ?? '';
    await expectAll(page, 'enabled');
    seen[street] ??= await buttonTexts(page);
    await checkOrCall(page);
  }

  expect(seen.preflop).toEqual(['Fold', 'Call $4', 'Raise to $8']);
  expect(seen.flop).toEqual(['Check', 'Bet $4']);
  expect(seen.turn).toEqual(['Check', 'Bet $8']);
});

test('the bar is disabled and submits nothing off-turn or after the hand', async ({
  page,
  browser,
}) => {
  await installPausedClock(page);
  await openApp(page);
  await runUntilMyTurn(page);
  await expectToAct(page, '5');
  expect(await actionCount(page)).toBe(4);

  await clickAction(page, 'Call $4');
  expect(await actionCount(page)).toBe(5);
  await expectToAct(page, '6');
  expect(await buttonTexts(page)).toEqual(IDLE);
  await expectAll(page, 'disabled');
  await forceClickEvery(page);
  expect(await actionCount(page)).toBe(5);
  await expectToAct(page, '6');
  expect(await buttonTexts(page)).toEqual(IDLE);

  // Second context on its own paused clock.
  const context = await browser.newContext({
    baseURL: ORIGIN,
    viewport: { width: 1280, height: 720 },
  });
  const real = await context.newPage();
  await installPausedClock(real);
  await openApp(real);
  await runUntilMyTurn(real);
  await expectToAct(real, '5');
  await clickAction(real, 'Fold');
  await runUntil(real, async () => (await handOver(real).count()) > 0);
  await expect(handOver(real)).toBeVisible();
  const finalCount = await actionCount(real);
  expect(await buttonTexts(real)).toEqual(IDLE);
  await expectAll(real, 'disabled');
  await forceClickEvery(real);
  await real.waitForTimeout(500);
  expect(await actionCount(real)).toBe(finalCount);
  await expectToAct(real, '');
  await expectAll(real, 'disabled');
  await context.close();
});

test('single key presses take no action', async ({ page }) => {
  await openApp(page);
  expect(await nextTurn(page)).toBe('user');
  const texts = await buttonTexts(page);
  const count = await actionCount(page);

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  for (const key of ['f', 'c', 'r', 'h', 'k', 'b', 'Space']) await page.keyboard.press(key);
  await page.waitForTimeout(500);

  expect(await actionCount(page)).toBe(count);
  await expectToAct(page, '5');
  expect(await buttonTexts(page)).toEqual(texts);
  await expectAll(page, 'enabled');
});

test('every action button is at least 44 by 44 px', async ({ page }) => {
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  await installPausedClock(page);
  await openApp(page);
  await runUntilMyTurn(page);
  await expect(tableSection(page)).toHaveAttribute('data-street', 'preflop');
  await expectAll(page, 'enabled');
  await expectMinimumSize(page, 3);

  await clickAction(page, 'Call $4');
  await expectAll(page, 'disabled');
  await expectMinimumSize(page, 3);

  await runUntilMyTurn(page);
  await expect(tableSection(page)).toHaveAttribute('data-street', 'flop');
  await expectToAct(page, '5');
  await expectAll(page, 'enabled');
  await expectMinimumSize(page, 2);
});

test('action bar is axe clean and makes no outside requests', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await openApp(page);
  await runUntilMyTurn(page);
  await expectAll(page, 'enabled');
  await axeWithPausedClock(page);

  await clickAction(page, 'Call $4');
  await expectAll(page, 'disabled');
  await axeWithPausedClock(page);
  expect(await actionCount(page)).toBe(5);
  await expectToAct(page, '6');

  const enabled = page.locator('[aria-label="Your actions"] button:not(:disabled)');
  await runUntil(page, async () => {
    if ((await enabled.count()) > 0) await checkOrCall(page);
    return (await handOver(page).count()) > 0;
  });
  await expect(handOver(page)).toBeVisible();
  await expectAll(page, 'disabled');
  await axeWithPausedClock(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
