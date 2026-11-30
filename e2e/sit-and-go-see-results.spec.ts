import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import {
  handOver,
  header,
  playToResult,
  seedStoredSessions,
  storedRecords,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-5.8: a sit-and-go that ends with the review open waits for See results, which ends the session and opens
// the Session Report with the finishing position (REQ-008.9, REQ-008.11). Seeds (A-3): hand 30 of a stored
// 6-player sit-and-go, button 6. The pinned words were found by playing the seed with check/call
// (tests/ui/sit-and-go-see-results.acceptance):
// - seats 1-3 on 0, seat 4 4,000, user (seat 5) 120, seat 6 4,880; words [1, 1, 2, 3] (level 3, blinds 20/40): the
//   user posts the big blind, calls seat 4's raise preflop and its bet on the flop with full calls (no short
//   all-in) and busts: final 4,120 / 0 / 4,880 → 3rd of 6.
// - user 8,940, seat 6 60, the rest on 0; words [1, 4, 2, 3]: the user calls preflop, checks and calls the flop
//   and wins every chip → 1st of 6.

const ORIGIN = 'http://localhost:4173';
const SESSION_ID = 'e'.repeat(32);
const STARTED = new Date('2026-11-29T10:00:00Z');
const HAND = 30;
const BUST = { stacks: { 4: 4000, 5: 120, 6: 4880 }, words: [1, 1, 2, 3] };
const WIN = { stacks: { 5: 8940, 6: 60 }, words: [1, 4, 2, 3] };

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const reviewPanel = (page: Page) =>
  page.getByRole('complementary', { name: `Hand #${HAND} review` });
const seeResults = (page: Page) => page.getByRole('button', { name: 'See results' });
const dealNextButton = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });
const handNumbers = async (page: Page) => (await storedRecords(page)).map((r) => r.handNumber);

/** A resumable 6-player sit-and-go before hand 30 with `stacks` (seat → chips; others 0), button 6. */
function seededSession(stacks: Readonly<Record<number, number>>): SessionRecord {
  const seated = seatSession({ gameType: 'sit-and-go', players: 6 });
  return sessionRecord(
    {
      ...seated,
      stacks: seated.stacks.map(({ seat }) => ({ seat, stack: stacks[seat] ?? 0 })),
      button: 6,
      handNumber: HAND,
    },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED },
  );
}

/** Seeds the session, resumes it with the words pinned and the clock paused, and plays hand 30 with
 *  check/call to its result: the review is open and See results is shown. */
async function playWithReview(
  page: Page,
  { stacks, words }: { stacks: Readonly<Record<number, number>>; words: number[] },
): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, words);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [seededSession(stacks)]);
  await page.reload();
  await resumeButton(page).click();
  await playToResult(page, HAND, fakeSlice(page), { play: 'call' });
  await expect(handOver(page)).toHaveCount(1);
  await expect(reviewPanel(page)).toBeVisible();
  await expect(seeResults(page)).toBeVisible();
  await expect(dealNextButton(page)).toHaveCount(0);
  await expect.poll(() => handNumbers(page)).toEqual([HAND]);
}

test('a sit-and-go bust with the review open waits for See results, which opens the Session Report with 3rd of 6', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await playWithReview(page, BUST);
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Rebuy' })).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await axeWithPausedClock(page);

  await page.clock.runFor(5000);
  await expect(reportHeading(page)).toHaveCount(0);
  await expect(header(page)).toContainText(`Hand #${HAND}`);
  await expect(reviewPanel(page)).toBeVisible();
  await expect(seeResults(page)).toBeVisible();
  expect(await handNumbers(page)).toEqual([HAND]);
  const held = await storedSessions(page);
  expect(held).toHaveLength(1);
  expect(held[0]?.finishingPosition).toBe(3);
  expect(held[0]?.endedAt).toBeUndefined();

  await seeResults(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(reportHeading(page)).toBeFocused();
  await expect(page.locator('.report-kpi dd')).toHaveText(['3rd of 6']);

  await page.clock.runFor(3000);
  expect(await handNumbers(page)).toEqual([HAND]);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]?.finishingPosition).toBe(3);
  expect(typeof sessions[0]?.endedAt).toBe('string');
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);
  expect(reports[0]?.finishingPosition).toBe(3);

  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(resumeButton(page)).toHaveCount(0);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('after Close the See results control stays on the table and opens the Session Report', async ({
  page,
}) => {
  await playWithReview(page, BUST);
  await page.getByRole('button', { name: 'Close review' }).click();
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await expect(seeResults(page)).toBeVisible();
  await expect(seeResults(page)).toBeFocused();
  await expect(dealNextButton(page)).toHaveCount(0);

  await page.clock.runFor(5000);
  await expect(reportHeading(page)).toHaveCount(0);
  await expect(header(page)).toContainText(`Hand #${HAND}`);
  await expect(seeResults(page)).toBeVisible();
  expect(await handNumbers(page)).toEqual([HAND]);
  await axeWithPausedClock(page);

  await seeResults(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['3rd of 6']);
  await expect.poll(async () => typeof (await storedSessions(page))[0]?.endedAt).toBe('string');
});

test("winning the last bot's chips with the review open shows See results, which opens the Session Report with 1st of 6", async ({
  page,
}) => {
  await playWithReview(page, WIN);
  await page.clock.runFor(5000);
  await expect(reportHeading(page)).toHaveCount(0);
  await expect(seeResults(page)).toBeVisible();

  await seeResults(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['1st of 6']);
  expect(await handNumbers(page)).toEqual([HAND]);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]?.finishingPosition).toBe(1);
  expect(typeof sessions[0]?.endedAt).toBe('string');
});
