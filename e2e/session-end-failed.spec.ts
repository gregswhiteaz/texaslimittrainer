import { expect, test, type Page } from '@playwright/test';
import { END_FAILED_HEADING, END_FAILED_MESSAGE } from '../src/ui/error/EndFailedScreen';
import {
  endAttempts,
  failSessionEnds,
  heldEndCommitted,
  holdSessionEnd,
  releaseSessionEnd,
} from './support/end-faults';
import {
  handOver,
  header,
  playToResult,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-13.15: a failed session end on Leave table shows "Session report not saved" with Retry and Back to
// Home instead of a silent Home (REQ-053). See docs/ui/navigation.md "Leave table ends the session".

const WORDS = [0x9e3779b9, 1, 2, 3];

type Json = Record<string, unknown>;

interface Logs {
  readonly console: string[];
  readonly page: Error[];
}

const heading = (page: Page) => page.getByRole('heading', { level: 1, name: END_FAILED_HEADING });
const retry = (page: Page) => page.getByRole('button', { name: 'Retry' });
const backToHome = (page: Page) => page.getByRole('button', { name: 'Back to Home' });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const reportLine = (page: Page) => page.locator('.report-header-line');

/** Opens a new default cash game with `failures` failing session ends, plays `hands` hands to their result
 *  and clicks Leave table. */
async function leaveWithFailedEnd(page: Page, failures: number, hands: number): Promise<Logs> {
  const logs: Logs = { console: [], page: [] };
  page.on('console', (message) => {
    if (message.type() === 'error') logs.console.push(message.text());
  });
  page.on('pageerror', (error) => logs.page.push(error));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(failSessionEnds, failures);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await runUntil(page, async () => (await header(page).count()) > 0, { label: 'no table' });
  for (let hand = 1; hand <= hands; hand++) {
    await playToResult(page, hand, () => page.clock.runFor(50));
  }
  await expect(handOver(page)).toBeVisible();
  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect(heading(page)).toBeFocused();
  return logs;
}

test('a failed report write on Leave table shows the message with Retry and does not go Home', async ({
  page,
}) => {
  const logs = await leaveWithFailedEnd(page, 1, 2);
  await expect(page.getByText(END_FAILED_MESSAGE)).toBeVisible();
  await expect(retry(page)).toBeEnabled();
  await expect(backToHome(page)).toBeEnabled();

  await page.clock.runFor(5000);
  await expect(heading(page)).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toHaveCount(0);

  expect(await endAttempts(page)).toBe(1);
  const [session] = (await storedSessions(page)) as [Json];
  expect(session.endedAt).toBeUndefined();
  expect(await storedReports(page)).toEqual([]);
  expect(logs.console.some((text) => text.includes('Session could not be ended'))).toBe(true);
  expect(logs.page).toEqual([]);

  await axeWithPausedClock(page);
});

test('Retry after storage recovers opens the Session Report and ends the session once', async ({
  page,
}) => {
  await leaveWithFailedEnd(page, 1, 2);
  const [before] = (await storedSessions(page)) as [Json];

  await retry(page).click();
  await expect(reportHeading(page)).toBeFocused();
  await expect(reportLine(page)).toHaveText('Cash · 6 players · $4/$8 · 2 hands');
  expect(await endAttempts(page)).toBe(2);
  const sessions = (await storedSessions(page)).filter((s) => s.sessionId === before.sessionId);
  expect(sessions).toHaveLength(1);
  expect(typeof sessions[0]?.endedAt).toBe('string');
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);
  expect(reports[0]?.sessionId).toBe(before.sessionId);
  expect(reports[0]?.handsPlayed).toBe(2);

  await backToHome(page).click();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Resume session/ })).toHaveCount(0);
});

test('Retry while storage still fails keeps the message and focuses Retry', async ({ page }) => {
  await leaveWithFailedEnd(page, 2, 1);

  await retry(page).click();
  await expect.poll(() => endAttempts(page)).toBe(2);
  await expect(retry(page)).toBeEnabled();
  await expect(retry(page)).toBeFocused();
  await expect(heading(page)).toBeVisible();
  expect(await storedReports(page)).toEqual([]);

  await retry(page).click();
  await expect(reportHeading(page)).toBeFocused();
  await expect(reportLine(page)).toHaveText('Cash · 6 players · $4/$8 · 1 hand');
  expect(await endAttempts(page)).toBe(3);
  expect(await storedReports(page)).toHaveLength(1);
});

test('two Retry activations in one task start one end attempt', async ({ page }) => {
  const logs = await leaveWithFailedEnd(page, 1, 1);

  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Retry');
    button?.click();
    button?.click();
  });
  await expect(reportHeading(page)).toBeFocused();
  expect(await endAttempts(page)).toBe(2);
  expect(await storedReports(page)).toHaveLength(1);
  expect(logs.console.some((text) => text.includes('ConstraintError'))).toBe(false);
});

test('Back to Home during a Retry stays Home when that Retry saves the report', async ({
  page,
}) => {
  await page.addInitScript(holdSessionEnd);
  await leaveWithFailedEnd(page, 1, 2);
  const [before] = (await storedSessions(page)) as [Json];

  await retry(page).click();
  await expect.poll(() => heldEndCommitted(page)).toBe(true);
  await backToHome(page).click();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();

  await releaseSessionEnd(page);
  await page.clock.runFor(1000);
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();
  await expect(reportHeading(page)).toHaveCount(0);
  await expect(heading(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Resume session/ })).toHaveCount(0);

  expect(await endAttempts(page)).toBe(2);
  const sessions = (await storedSessions(page)).filter((s) => s.sessionId === before.sessionId);
  expect(sessions).toHaveLength(1);
  expect(typeof sessions[0]?.endedAt).toBe('string');
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);
  expect(reports[0]?.sessionId).toBe(before.sessionId);
  expect(reports[0]?.handsPlayed).toBe(2);
});
