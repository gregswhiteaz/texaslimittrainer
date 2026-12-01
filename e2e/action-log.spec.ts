import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';
import {
  box,
  checkOrCall,
  enabledActions,
  handOver,
  header,
  nextTurnPaused,
  tableSection,
} from './support/table-locators';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const WIDTH = 1280;
const HEIGHT = 720;

const FLOP_BET_LOG = [
  'Ava posts small blind $2',
  'Ben posts big blind $4',
  'Cal folds',
  'Dee folds',
  'You raise to $8',
  'Eli calls $8',
  'Ava folds',
  'Ben calls $4',
  'Flop: K♠ 9♦ 4♣ (pot $26)',
  'Ben bets $4',
];

const actionLog = (page: Page) => page.getByRole('region', { name: 'Action log' });
const entries = (page: Page) => actionLog(page).getByRole('listitem');
const entryList = (page: Page) => actionLog(page).getByRole('list');

async function expectNoPageScroll(page: Page): Promise<void> {
  const size = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  expect(size.width).toBeLessThanOrEqual(size.clientWidth);
  expect(size.height).toBeLessThanOrEqual(HEIGHT);
}

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test('the action log sits beside the table, scrolls, clears for the next hand and is axe clean', async ({
  page,
}) => {
  expect(page.viewportSize()).toEqual({ width: WIDTH, height: HEIGHT });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  // (a) Beside the table, in the 400 px right column, with the AC#1 entries.
  await openTableScene(page, scenes, 'flop-bet');
  await expect(actionLog(page)).toBeVisible();
  await expect(entries(page)).toHaveText(FLOP_BET_LOG);
  const logBox = await box(actionLog(page));
  const tableBox = await box(tableSection(page));
  expect(logBox.x).toBeGreaterThanOrEqual(0);
  expect(logBox.y).toBeGreaterThanOrEqual(0);
  expect(logBox.x + logBox.width).toBeLessThanOrEqual(WIDTH);
  expect(logBox.y + logBox.height).toBeLessThanOrEqual(HEIGHT);
  expect(logBox.x).toBeGreaterThanOrEqual(tableBox.x + tableBox.width);
  expect(Math.abs(logBox.width - 400)).toBeLessThanOrEqual(1);
  expect(Math.abs((await box(page.locator('.table-main'))).width - 832)).toBeLessThanOrEqual(1);
  await expect(entryList(page)).not.toHaveAttribute('tabindex');
  await expectNoSeriousAxeViolations(page);

  // (b) A 10-seat check-down overflows the list: it scrolls inside the column to its newest entry.
  await openTableScene(page, scenes, 'ten-seat-nine-rows');
  const list = entryList(page);
  const size = await list.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(size.scrollHeight).toBeGreaterThan(size.clientHeight);
  await expect(list).toHaveAttribute('tabindex', '0');
  const last = await box(entries(page).last());
  const listBox = await box(list);
  expect(last.y).toBeGreaterThanOrEqual(listBox.y - 0.5);
  expect(last.y + last.height).toBeLessThanOrEqual(listBox.y + listBox.height + 0.5);
  const tenBox = await box(actionLog(page));
  expect(tenBox.y + tenBox.height).toBeLessThanOrEqual(HEIGHT - 24);
  await expectNoPageScroll(page);
  await expectNoSeriousAxeViolations(page);

  // (c) An open review takes the column.
  await openTableScene(page, scenes, 'ten-seat-review');
  await expect(page.getByRole('complementary')).toBeVisible();
  await expect(actionLog(page)).toHaveCount(0);

  // (d) Sit-and-go amounts are chips.
  await openTableScene(page, scenes, 'sit-and-go-dealt');
  await expect(entries(page).nth(0)).toHaveText('Ava posts small blind 10');
  await expect(entries(page).nth(1)).toHaveText('Ben posts big blind 20');

  // (e) The live app: after hand 1, hand 2's log starts with its own blind posts.
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await runUntil(page, async () => {
    if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
    return (await handOver(page).count()) > 0;
  });
  const close = page.getByRole('button', { name: 'Close review' });
  if ((await close.count()) > 0) await close.click();
  await page.getByRole('button', { name: 'Deal next hand' }).click();
  await expect(header(page)).toHaveText(/Hand #2$/);
  expect(await nextTurnPaused(page)).toBe('user');
  await expect(entries(page).nth(0)).toHaveText(/^(\S+ posts|You post) small blind \$\d+$/);
  await expect(entries(page).nth(1)).toHaveText(/^(\S+ posts|You post) big blind \$\d+$/);
  expect(await actionLog(page).locator('li[data-log-entry="action"]').count()).toBe(
    Number(await tableSection(page).getAttribute('data-action-count')),
  );
  await axeWithPausedClock(page);

  // (f) Nothing but the app's own files.
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
