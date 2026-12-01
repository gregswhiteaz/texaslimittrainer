import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import {
  handOver,
  playToResult,
  seedStoredSessions,
  storedRecords,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-5.7: a sit-and-go that ends for the user (bust or every chip won) ends the session 1.5 s after the
// result and opens the Session Report with the finishing position (REQ-008.5, REQ-008.6, REQ-008.13).
// Seeds: hand 30 of a stored sit-and-go in which the user makes no decision. The pinned words were found by
// playing the seed with dealHand and the bots' seeded decisions:
// - 6 players, seats 1-3 on 0, seat 4 4,000, user (seat 5) 20, seat 6 4,980, button 6; words [1, 1, 2, 3]:
//   the user posts the 20 big blind all-in, seat 6 folds and seat 4 wins: final 4,020 / 0 / 4,980 → 3rd of 6.
// - 9 players, user (seat 5) 13,490, seat 6 10 on the button, the rest on 0; words [3, 1, 2, 3]: seat 6 posts
//   the 10 small blind all-in, the hand is dealt out and the user wins every chip → 1st of 9.

const ORIGIN = 'http://localhost:4173';
const SESSION_ID = 'e'.repeat(32);
const STARTED = new Date('2026-11-29T10:00:00Z');
const HAND = 30;

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const tableRegion = (page: Page) => page.getByRole('region', { name: 'Table' });

/** A resumable `players`-seat sit-and-go before hand 30 with `stacks` (seat → chips; others 0). */
function seededSession(
  players: number,
  stacks: Readonly<Record<number, number>>,
  button: number,
): SessionRecord {
  const seated = seatSession({ gameType: 'sit-and-go', players });
  return sessionRecord(
    {
      ...seated,
      stacks: seated.stacks.map(({ seat }) => ({ seat, stack: stacks[seat] ?? 0 })),
      button,
      handNumber: HAND,
    },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED },
  );
}

/** Seeds `record`, resumes it with the replay words pinned and the clock paused, and plays to the result. */
async function resumeToResult(page: Page, record: SessionRecord, words: number[]): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, words);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [record]);
  await page.reload();
  await resumeButton(page).click();
  await playToResult(page, HAND, fakeSlice(page));
  await expect(handOver(page)).toHaveCount(1);
}

async function expectNoRebuyOrDeal(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Rebuy' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Out of chips' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Deal next hand' })).toHaveCount(0);
}

async function expectNoResume(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(resumeButton(page)).toHaveCount(0);
}

test('a sit-and-go bust opens the Session Report with 3rd of 6 after 1.5 s and is not resumable', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await resumeToResult(page, seededSession(6, { 4: 4000, 5: 20, 6: 4980 }, 6), [1, 1, 2, 3]);
  await expectNoRebuyOrDeal(page);

  await page.clock.runFor(1400);
  await expect(reportHeading(page)).toHaveCount(0);
  await expect(tableRegion(page)).toBeVisible();
  await expect(handOver(page)).toHaveCount(1);
  await expectNoRebuyOrDeal(page);

  await page.clock.runFor(200);
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['3rd of 6']);
  // The result (header line and Result list) has no $; the whole report has no money amount and no prize.
  // The style section's W$SD stat label is the only $ on the report.
  for (const part of ['.report-header-line', '.report-kpis[aria-label="Result"]']) {
    expect((await page.locator(part).textContent()) ?? '').not.toContain('$');
  }
  const text = (await page.locator('main').textContent()) ?? '';
  expect(text).not.toMatch(/\$\s?\d/);
  expect(text).not.toMatch(/prize/i);
  await expectNoRebuyOrDeal(page);

  const records = await storedRecords(page);
  expect(records.map((r) => r.handNumber)).toEqual([HAND]);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ finishingPosition: 3, config: { players: 6 } });
  expect(typeof sessions[0]?.endedAt).toBe('string');
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);
  expect(reports[0]?.finishingPosition).toBe(3);
  await axeWithPausedClock(page);

  await expectNoResume(page);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test("winning the last bot's chips at 9 players opens the Session Report with 1st of 9", async ({
  page,
}) => {
  await resumeToResult(page, seededSession(9, { 5: 13_490, 6: 10 }, 6), [3, 1, 2, 3]);
  await page.clock.runFor(1500);
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['1st of 9']);
  expect((await storedRecords(page)).map((r) => r.handNumber)).toEqual([HAND]);
  await page.clock.runFor(3000);
  expect((await storedRecords(page)).map((r) => r.handNumber)).toEqual([HAND]);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]?.finishingPosition).toBe(1);
  expect(typeof sessions[0]?.endedAt).toBe('string');

  await expectNoResume(page);
});
