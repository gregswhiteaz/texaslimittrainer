import { expect, test, type Page } from '@playwright/test';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { countReplayDraws, replayDraws, stubReplayWords } from './support/table-harness-bundle';
import {
  actionCount,
  checkOrCall,
  clickAction,
  enabledActions,
  expectToAct,
  handOver,
  header,
  tableSection,
  winnerLines,
} from './support/table-locators';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003 (the same deck every hand). */
const WORDS = [0x9e3779b9, 1, 2, 3];

interface ResultRecord {
  /** performance.now() each time a [role="status"] appears. */
  statusAt: number[];
  /** Every .table-header-line text change. */
  headers: { text: string; at: number }[];
}

declare global {
  interface Window {
    __result: ResultRecord;
  }
}

/** Init script: records when a result appears and when the header text changes. */
function recordResults(): void {
  const record: ResultRecord = { statusAt: [], headers: [] };
  window.__result = record;
  let hadStatus = false;
  let header: string | null = null;
  new MutationObserver(() => {
    const now = performance.now();
    const hasStatus = document.querySelector('[role="status"]') !== null;
    if (hasStatus && !hadStatus) record.statusAt.push(now);
    hadStatus = hasStatus;
    const text = document.querySelector('.table-header-line')?.textContent ?? null;
    if (text !== null && text !== header) record.headers.push({ text, at: now });
    header = text;
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

async function openApp(page: Page): Promise<void> {
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(countReplayDraws);
  await page.addInitScript(recordResults);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
}

const draws = replayDraws;
const record = (page: Page) => page.evaluate(() => window.__result);

/** Folds at the user's first turn, then runs slices until the result appears. */
async function foldToResult(page: Page): Promise<void> {
  expect(await slicesUntil(page, async () => (await enabledActions(page).count()) > 0)).toBe(true);
  await clickAction(page, 'Fold');
  expect(await slicesUntil(page, async () => (await handOver(page).count()) > 0)).toBe(true);
}

/** Face-up card codes inside (true) or outside (false) the result. */
async function faceUpCards(page: Page, inResult: boolean): Promise<string[]> {
  return tableSection(page)
    .locator('svg[data-card]:not([data-card="back"])')
    .evaluateAll(
      (svgs, inside) =>
        svgs
          .filter((s) => (s.closest('[role="status"]') !== null) === inside)
          .map((s) => s.getAttribute('data-card') ?? ''),
      inResult,
    );
}

async function seatStacks(page: Page): Promise<string[]> {
  return page
    .getByRole('list', { name: 'Seats' })
    .locator('li[data-seat]')
    .evaluateAll((lis) =>
      lis
        .sort((a, b) => Number(a.dataset.seat) - Number(b.dataset.seat))
        .map((li) => li.querySelector('[data-part="stack"]')?.textContent ?? ''),
    );
}

async function dealerSeats(page: Page): Promise<string[]> {
  return page
    .getByRole('list', { name: 'Seats' })
    .locator('li[data-seat]:has([data-part="dealer"])')
    .evaluateAll((lis) => lis.map((li) => li.getAttribute('data-seat') ?? ''));
}

/** From the result just shown: 28 slices with no deal, then the next deal within 4 more slices. */
async function expectNextDeal(page: Page, handNumber: number): Promise<void> {
  const statusAt = (await record(page)).statusAt.at(-1) as number;
  const count = await actionCount(page);
  const drawn = await draws(page);
  await slices(page, 28);
  await expect(header(page)).toHaveText(new RegExp(`Hand #${handNumber - 1}$`));
  await expect(handOver(page)).toBeVisible();
  expect(await actionCount(page)).toBe(count);
  expect(await draws(page)).toBe(drawn);

  const next = `Cash · 6 players · $4/$8 · Hand #${handNumber}`;
  expect(await slicesUntil(page, async () => (await header(page).textContent()) === next, 4)).toBe(
    true,
  );
  const dealtAt = (await record(page)).headers.at(-1);
  expect(dealtAt?.text).toBe(next);
  const gap = (dealtAt?.at ?? Infinity) - statusAt;
  expect(gap).toBeGreaterThanOrEqual(1400);
  expect(gap).toBeLessThanOrEqual(1600);
  await expect(page.getByRole('status')).toHaveCount(0);
  expect(await draws(page)).toBe(drawn + 1);
}

test('the result shows the winner, amount and hand name, and nothing of an uncontested winner', async ({
  page,
  browser,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await openApp(page);

  await runUntil(page, async () => {
    if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
    return (await handOver(page).count()) > 0;
  });
  await expect(handOver(page)).toBeVisible();
  await expect(tableSection(page)).toHaveAttribute('data-street', 'showdown');
  await expect(winnerLines(page)).toHaveCount(1);
  // TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result
  await expect(winnerLines(page)).toHaveText('Cal wins $34 · Two pair, eights and threes');
  expect(await faceUpCards(page, true)).toEqual(['3h', '8h']);
  await expect(handOver(page).getByRole('group', { name: "Cal's cards" })).toBeVisible();
  expect((await faceUpCards(page, false)).sort()).toEqual(
    ['4c', 'Qd', 'Jd', '6h', '9h', '3c', '8s'].sort(),
  );
  await axeWithPausedClock(page);

  // A separate context keeps the fresh app's storage empty, so Start game opens the Table at
  // once (TASK-2.7 asks to end a paused session that shares the same storage).
  const freshContext = await browser.newContext();
  const fresh = await freshContext.newPage();
  fresh.on('request', (request) => requests.push(request.url()));
  await installPausedClock(fresh);
  await openApp(fresh);
  await foldToResult(fresh);
  await expect(winnerLines(fresh)).toHaveCount(1);
  await expect(winnerLines(fresh)).toHaveText('Ben wins $8');
  await expect(handOver(fresh)).not.toContainText(' · ');
  await expect(handOver(fresh).locator('svg')).toHaveCount(0);
  await axeWithPausedClock(fresh);
  await freshContext.close();

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('the next hand is dealt 1.5 s after the result with stacks carried and the button moved', async ({
  page,
}) => {
  await installPausedClock(page);
  await openApp(page);
  await foldToResult(page);
  await expect(winnerLines(page)).toHaveText('Ben wins $8');
  expect(await draws(page)).toBe(1);

  await expectNextDeal(page, 2);
  expect(await actionCount(page)).toBe(2);
  expect(await dealerSeats(page)).toEqual(['1']);
  expect(await seatStacks(page)).toEqual(['$164', '$154', '$156', '$160', '$160', '$160']);
  expect(await draws(page)).toBe(2);

  await foldToResult(page);
  await expect(winnerLines(page)).toHaveText('Cal wins $8');
  await expectNextDeal(page, 3);
  expect(await dealerSeats(page)).toEqual(['2']);
  expect(await seatStacks(page)).toEqual(['$164', '$160', '$154', '$156', '$160', '$160']);
  await expectToAct(page, '5');
});

test('leaving during the result deals no further hand', async ({ page }) => {
  await installPausedClock(page);
  await openApp(page);
  await foldToResult(page);
  expect(await draws(page)).toBe(1);

  await slices(page, 10);
  await expect(handOver(page)).toBeVisible();
  await page.getByRole('button', { name: 'Leave table' }).click();

  const report = page.getByRole('heading', { level: 1, name: 'Session report' });
  await expect(report).toBeFocused();
  await expect(tableSection(page)).toHaveCount(0);
  await slices(page, 60);
  expect(await draws(page)).toBe(1);
  await expect(tableSection(page)).toHaveCount(0);
});
