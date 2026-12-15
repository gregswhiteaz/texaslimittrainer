import { expect, test, type Page } from '@playwright/test';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubSeatingWords } from './support/table-harness-bundle';
import {
  box,
  checkOrCall,
  clickAction,
  enabledActions,
  expectSeatsFit,
  handOver,
  header,
  seatItems,
  tableSection,
  winnerLines,
} from './support/table-locators';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
/** Dealt with the button on seat 3, every bot folds to the user's big blind (A-8). */
const WALK_WORDS = [0x9e3779b9, 1, 2, 7];
/** TASK-17.1: replay code 9e3779b9 00000001 00000002 00000139, whose check/call hand still grades as §5 pins
 *  (flop Fold graded Minor error, turn and river Major error) once flop and turn bets carry the bluff share.
 *  TASK-16.8: with Maniac bluffs (Q-1/Q-3) Cal checks flop and turn, so those entries are now Check / Correct. */
const REVIEW_WORDS = [0x9e3779b9, 1, 2, 0x139];
const HEADER = 'Cash · 6 players · $4/$8 · Hand #';

interface ResultRecord {
  /** performance.now() each time a [role="status"] appears. */
  statusAt: number[];
  /** Every .table-header-line text change. */
  headers: { text: string; at: number }[];
}

declare global {
  interface Window {
    __reviewDraws: number;
    __reviewResult: ResultRecord;
  }
}

/**
 * Init script: the n-th replay-code draw (4-word Uint32Array request) gets sequence[n], the last entry once
 * the sequence runs out; draws are counted. Other requests use the real generator.
 */
function pinReplayCodes(sequence: readonly (readonly number[])[]): void {
  const original = crypto.getRandomValues.bind(crypto);
  window.__reviewDraws = 0;
  crypto.getRandomValues = ((array: ArrayBufferView<ArrayBuffer>) => {
    if (array instanceof Uint32Array && array.length === 4) {
      const words = sequence[Math.min(window.__reviewDraws, sequence.length - 1)] ?? [];
      window.__reviewDraws += 1;
      array.set(words);
      return array;
    }
    return original(array);
  }) as typeof crypto.getRandomValues;
}

/** Init script: records when a result appears and when the header text changes. */
function recordResults(): void {
  const record: ResultRecord = { statusAt: [], headers: [] };
  window.__reviewResult = record;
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

async function openApp(page: Page, sequence: readonly (readonly number[])[]): Promise<void> {
  await page.addInitScript(pinReplayCodes, sequence);
  await page.addInitScript(recordResults);
  await page.addInitScript(stubSeatingWords, [0, 0]);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
}

const reviewPanel = (page: Page) => page.getByRole('complementary');
const dealNextButton = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });
const draws = (page: Page) => page.evaluate(() => window.__reviewDraws);
const record = (page: Page) => page.evaluate(() => window.__reviewResult);

/** Checks or calls every turn until the result appears. */
async function checkOrCallToResult(page: Page): Promise<void> {
  await runUntil(page, async () => {
    if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
    return (await handOver(page).count()) > 0;
  });
  await expect(handOver(page)).toBeVisible();
}

async function seatStacks(page: Page): Promise<string[]> {
  return seatItems(page).evaluateAll((lis) =>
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
  const drawn = await draws(page);
  await slices(page, 28);
  await expect(header(page)).toHaveText(`${HEADER}${handNumber - 1}`);
  await expect(handOver(page)).toBeVisible();
  expect(await draws(page)).toBe(drawn);

  const next = `${HEADER}${handNumber}`;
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

async function expectNoReview(page: Page): Promise<void> {
  await expect(reviewPanel(page)).toHaveCount(0);
  await expect(dealNextButton(page)).toHaveCount(0);
}

interface EntryText {
  street: string;
  cards: string[];
  you: string;
  advice: string;
  grade: string;
}

async function entries(page: Page): Promise<EntryText[]> {
  return reviewPanel(page)
    .getByRole('list', { name: 'Decisions' })
    .locator('li[data-entry]')
    .evaluateAll((lis) =>
      lis.map((li) => {
        const part = (name: string): string =>
          li.querySelector(`[data-part="${name}"]`)?.textContent ?? '';
        return {
          street: part('street'),
          cards: [...li.querySelectorAll('svg[data-card]')].map(
            (svg) => svg.getAttribute('data-card') ?? '',
          ),
          you: part('you'),
          advice: part('advice'),
          grade: part('grade'),
        };
      }),
    );
}

/** The pinned check/call hand of the spec (§5), dealt from REVIEW_WORDS (TASK-17.1: board re-pointed). */
// TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result: flop and turn were Call $4 / Call $8,
// advice Fold, Minor error / Major error; river was Minor error.
const PINNED_ENTRIES: EntryText[] = [
  { street: 'Preflop', cards: [], you: 'Call $4', advice: 'Fold', grade: 'Major error' },
  {
    street: 'Flop',
    cards: ['Qs', 'Js', '8c'],
    you: 'Check',
    advice: 'Check',
    grade: 'Correct',
  },
  {
    street: 'Turn',
    cards: ['Qs', 'Js', '8c', 'Qh'],
    you: 'Check',
    advice: 'Check',
    grade: 'Correct',
  },
  {
    street: 'River',
    cards: ['Qs', 'Js', '8c', 'Qh', 'Kc'],
    you: 'Call $8',
    advice: 'Fold',
    // TASK-17.2: Major error before river bet ranges kept the bluff share.
    grade: 'Major error',
  },
];

test('a preflop fold or a big-blind walk opens no review and the next hand deals after 1.5 s', async ({
  page,
}) => {
  await installPausedClock(page);
  await openApp(page, [WORDS, WORDS, WORDS, WALK_WORDS]);

  for (const handNumber of [1, 2, 3]) {
    await expect(header(page)).toHaveText(`${HEADER}${handNumber}`);
    expect(await slicesUntil(page, async () => (await enabledActions(page).count()) > 0)).toBe(
      true,
    );
    await clickAction(page, 'Fold');
    expect(await slicesUntil(page, async () => (await handOver(page).count()) > 0)).toBe(true);
    await expectNoReview(page);
    await expectNextDeal(page, handNumber + 1);
  }

  await expect(header(page)).toHaveText(`${HEADER}4`);
  expect(await dealerSeats(page)).toEqual(['3']);
  await runUntil(page, async () => {
    if ((await handOver(page).count()) > 0) return true;
    expect(await enabledActions(page).count()).toBe(0);
    return false;
  });
  await expect(winnerLines(page)).toHaveText('You win $4');
  await expectNoReview(page);
  await expectNextDeal(page, 5);
  expect(await draws(page)).toBe(5);
});

test('after a played hand the review opens beside the table, holds the next hand and Deal next hand deals hand 2', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await openApp(page, [REVIEW_WORDS]);
  await checkOrCallToResult(page);
  // TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result
  await expect(winnerLines(page)).toContainText('Cal wins $26');

  const panel = page.getByRole('complementary', { name: 'Hand #1 review' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Hand #1 review' })).toBeFocused();
  expect(await entries(page)).toEqual(PINNED_ENTRIES);

  const badges = panel.locator('[data-part="grade"]');
  const backgrounds = await badges.evaluateAll((spans) =>
    spans.map((s) => getComputedStyle(s).backgroundColor),
  );
  // TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result (was Major, Minor, Major, Minor).
  expect(backgrounds).toEqual([
    'rgb(163, 21, 28)',
    'rgb(47, 111, 224)',
    'rgb(47, 111, 224)',
    // TASK-17.2: rgb(163, 21, 28) (Major) before river bet ranges kept the bluff share.
    'rgb(163, 21, 28)',
  ]);
  for (const badge of await badges.all()) await expect(badge).toBeVisible();

  const panelBox = await box(panel);
  const tableBox = await box(tableSection(page));
  expect(panelBox.x).toBeGreaterThanOrEqual(tableBox.x + tableBox.width);
  expect(panelBox.y).toBeLessThan(tableBox.y + tableBox.height);
  expect(tableBox.y).toBeLessThan(panelBox.y + panelBox.height);
  await expectSeatsFit(page);
  await axeWithPausedClock(page);

  await slices(page, 200);
  await expect(header(page)).toHaveText(`${HEADER}1`);
  await expect(handOver(page)).toBeVisible();
  expect(await draws(page)).toBe(1);

  await dealNextButton(page).click();
  await expect(reviewPanel(page)).toHaveCount(0);
  await expect(dealNextButton(page)).toHaveCount(0);
  await expect(header(page)).toHaveText(`${HEADER}2`);
  expect(await draws(page)).toBe(2);
  expect(await dealerSeats(page)).toEqual(['1']);
  // TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result
  expect(await seatStacks(page)).toEqual(['$158', '$172', '$156', '$160', '$148', '$160']);
  await expect(page.getByRole('status')).toHaveCount(0);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('Close keeps the result and Deal next hand and nothing is dealt until it is clicked', async ({
  page,
}) => {
  await installPausedClock(page);
  await openApp(page, [WORDS]);
  await checkOrCallToResult(page);
  await expect(reviewPanel(page)).toBeVisible();

  await page.getByRole('button', { name: 'Close review' }).click();
  await expect(reviewPanel(page)).toHaveCount(0);
  await expect(handOver(page)).toBeVisible();
  await expect(dealNextButton(page)).toBeVisible();
  await expect(dealNextButton(page)).toBeFocused();
  const size = await box(dealNextButton(page));
  expect(size.width).toBeGreaterThanOrEqual(44);
  expect(size.height).toBeGreaterThanOrEqual(44);

  await slices(page, 200);
  await expect(header(page)).toHaveText(`${HEADER}1`);
  await expect(handOver(page)).toBeVisible();
  expect(await draws(page)).toBe(1);

  await dealNextButton(page).click();
  await expect(header(page)).toHaveText(`${HEADER}2`);
  expect(await draws(page)).toBe(2);
  await expect(dealNextButton(page)).toHaveCount(0);
});
