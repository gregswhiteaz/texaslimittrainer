import { expect, test, type Page } from '@playwright/test';
import { p95 } from '../tests/support/bot-speed';
import {
  delayedBots,
  GRADE_QUEUE_LIMIT_MS,
  gradeQueueDelays,
  lateReviews,
  REVIEW_SAMPLES,
  reviewLimitMs,
  reviewQuotas,
  reviewReport,
  slowReviews,
} from '../tests/support/review-speed';
import {
  buildReviewSpeedHarness,
  openReviewSpeedHarness,
  type ReviewSpeedHand,
} from './support/table-harness-bundle';

// REQ-055.2 (TASK-9.8): hand end to painted review panel, through the real Table, grading and advice worker.
const ORIGIN = 'http://localhost:4173';
const MAX_ENTRIES = 8;
const SIZE_HAND_CAP = 150;
const CONTENTION_HANDS = 30;
const CONTENTION_HAND_CAP = 60;
const MIN_CONTENDED_BOTS = 5;

let bundle: Promise<string> | null = null;
/** The review timing harness, built once per Playwright worker. */
function reviewBundle(): Promise<string> {
  bundle ??= buildReviewSpeedHarness();
  return bundle;
}

const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
const reviewPanel = (page: Page) => page.locator('aside.review-panel');
const handsEnded = (page: Page) => page.evaluate(() => window.__tlhReviewSpeed.hands.length);

async function actionCount(page: Page): Promise<number> {
  return Number(await tableSection(page).getAttribute('data-action-count'));
}

/** The first offered action button whose label matches one of `names`, in that order of preference. */
async function firstOffered(page: Page, names: readonly RegExp[]) {
  for (const name of names) {
    const button = yourActions(page).getByRole('button', { name });
    if ((await button.count()) > 0) return button.first();
  }
  return yourActions(page).getByRole('button').first();
}

/**
 * Plays until a review panel is painted (A-4): before decision `target` raises or bets, else calls, else
 * checks; from it on folds, except at the hand's first preflop decision or with no Fold offered, where it
 * checks, else calls. Rebuys on a bust (A-7). Reads the painted hand and its entry count, then deals next.
 */
async function playReviewedHand(
  page: Page,
  target: number,
): Promise<{ hand: ReviewSpeedHand; entries: number }> {
  let decisions = 0;
  let ended = await handsEnded(page);
  for (;;) {
    await page
      .locator(
        '[aria-label="Your actions"] button:not(:disabled), aside.review-panel, button.bust-rebuy',
      )
      .first()
      .waitFor();
    if (await reviewPanel(page).isVisible()) break;
    const rebuy = page.locator('button.bust-rebuy');
    if (await rebuy.isVisible()) {
      await rebuy.click();
      continue;
    }
    // A hand that ended without a panel (no user decision) restarts the count.
    const now = await handsEnded(page);
    if (now !== ended) {
      ended = now;
      decisions = 0;
    }
    decisions += 1;
    const street = (await tableSection(page).getAttribute('data-street')) ?? '';
    const before = await actionCount(page);
    const firstPreflop = decisions === 1 && street === 'preflop';
    const names =
      decisions < target
        ? [/^Raise\b/, /^Bet\b/, /^Call\b/, /^Check$/]
        : firstPreflop
          ? [/^Check$/, /^Call\b/]
          : [/^Fold$/, /^Check$/, /^Call\b/];
    await (await firstOffered(page, names)).click();
    await expect.poll(() => actionCount(page)).not.toBe(before);
  }
  await page.waitForFunction(
    () => (window.__tlhReviewSpeed.hands.at(-1)?.paintedAt ?? null) !== null,
  );
  const entries = await reviewPanel(page).locator('li[data-entry]').count();
  const hand = await page.evaluate(() => window.__tlhReviewSpeed.hands.at(-1) as ReviewSpeedHand);
  await page.locator('button.deal-next').click();
  await expect(reviewPanel(page)).toHaveCount(0);
  return { hand, entries };
}

const panelTime = (hand: ReviewSpeedHand) => (hand.paintedAt as number) - hand.endAt;

test('the review panel shows within 1.0 s of the hand ending at the 95th percentile over 200 hands', async ({
  context,
  browserName,
}) => {
  test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow');
  test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)');
  test.setTimeout(600_000);
  const limit = reviewLimitMs(process.env);
  const code = await reviewBundle();

  const samples: { hand: ReviewSpeedHand; entries: number }[] = [];
  const requests: string[] = [];
  for (const { size, quota } of reviewQuotas()) {
    const page = await context.newPage();
    page.on('request', (request) => requests.push(request.url()));
    await openReviewSpeedHarness(page, code, size);
    let taken = 0;
    while (taken < quota) {
      if ((await handsEnded(page)) >= SIZE_HAND_CAP) {
        throw new Error(
          `${size} players: only ${taken} of ${quota} reviewed hands after ${SIZE_HAND_CAP} hands`,
        );
      }
      const sample = await playReviewedHand(page, 1 + (taken % MAX_ENTRIES));
      if (sample.entries >= 1 && sample.entries <= MAX_ENTRIES) {
        samples.push(sample);
        taken += 1;
      }
    }
    await page.close();
  }

  expect(samples).toHaveLength(REVIEW_SAMPLES);
  for (const { size, quota } of reviewQuotas()) {
    expect(
      samples.filter((s) => s.hand.players === size),
      `${size}-player hands`,
    ).toHaveLength(quota);
  }
  const spread = Array.from(
    { length: MAX_ENTRIES },
    (_, i) => samples.filter((s) => s.entries === i + 1).length,
  );
  expect(spread[0], 'hands with 1 decision').toBeGreaterThan(0);
  expect(
    spread.slice(4).reduce((a, b) => a + b, 0),
    'hands with 5 or more decisions',
  ).toBeGreaterThan(0);
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);

  const times = samples.map((s) => panelTime(s.hand));
  console.log(reviewReport(times, limit));
  for (const { size } of reviewQuotas()) {
    const sized = samples.filter((s) => s.hand.players === size).map((s) => panelTime(s.hand));
    console.log(`${size} players: p95 ${p95(sized).toFixed(2)} ms over ${sized.length} hands`);
  }
  console.log(`decisions per hand: ${spread.map((n, i) => `${i + 1}×${n}`).join(' ')}`);
  const failures = slowReviews(times, limit);
  if (failures.length > 0) console.log(failures.join('\n'));
  expect(failures).toEqual([]);
});

test('at 10 seats every review panel shows within 1.0 s and no bot move waits over 400 ms behind grades', async ({
  page,
  browserName,
}) => {
  test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow');
  test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)');
  test.setTimeout(300_000);
  const limit = reviewLimitMs(process.env);
  await openReviewSpeedHarness(page, await reviewBundle(), 10);

  const hands: ReviewSpeedHand[] = [];
  while (hands.length < CONTENTION_HANDS) {
    if ((await handsEnded(page)) >= CONTENTION_HAND_CAP) {
      throw new Error(`only ${hands.length} reviewed hands after ${CONTENTION_HAND_CAP} hands`);
    }
    const { hand, entries } = await playReviewedHand(page, 1 + (hands.length % MAX_ENTRIES));
    if (entries >= 1 && entries <= MAX_ENTRIES) hands.push(hand);
  }
  // Only requests posted before the last panel painted: every grade of those hands has answered by then.
  const lastPainted = (hands.at(-1) as ReviewSpeedHand).paintedAt as number;
  const requests = (await page.evaluate(() => window.__tlhReviewSpeed.requests)).filter(
    (r) => r.postAt <= lastPainted,
  );

  const delays = gradeQueueDelays(requests);
  const contended = delays.filter((d) => d.delayMs > 0).length;
  const longest = Math.max(0, ...delays.map((d) => d.delayMs));
  console.log(
    `Grade queue: longest bot wait ${longest.toFixed(1)} ms over ${delays.length} bot requests (${contended} waited behind a grade; limit ${GRADE_QUEUE_LIMIT_MS} ms)`,
  );
  const late = lateReviews(hands.map(panelTime), limit);
  if (late.length > 0) console.log(late.join('\n'));
  const held = delayedBots(requests);
  if (held.length > 0) console.log(held.join('\n'));
  expect(contended, 'bot requests posted while a grade was unanswered').toBeGreaterThanOrEqual(
    MIN_CONTENDED_BOTS,
  );
  expect(late).toEqual([]);
  expect(held).toEqual([]);
});
