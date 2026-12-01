import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import type { SessionReport } from '../src/table/session-report';
import { cloneSitAndGo, sitAndGoPool } from '../tests/support/stat-records';
import { expectNoSeriousAxeViolations } from './support/axe';
import {
  handOver,
  playToResult,
  seedStoredRecords,
  seedStoredReports,
  seedStoredSessions,
  storedRecords,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-5.12: a sit-and-go whose final hand stored a finishing position, left (Home pressed or the tab closed)
// before its 1.5 s end ran, is ended on the next Home load, and Home's Last session panel shows its Result.
// Seed copied from e2e/sit-and-go-finish.spec.ts (TASK-5.7, locked): 6 players, seats 1-3 on 0, seat 4 4,000,
// user (seat 5) 20, seat 6 4,980, button 6, words [1, 1, 2, 3] → the user busts in hand 30, 3rd of 6.

const ORIGIN = 'http://localhost:4173';
const SESSION_ID = 'e'.repeat(32);
const STARTED = new Date('2026-11-29T10:00:00Z');
const HAND = 30;
const LEFT_OVER_ID = '5'.repeat(32);

const OLDER: SessionReport = {
  sessionId: 'f'.repeat(32),
  startedAt: '2026-11-20T09:00:00.000Z',
  endedAt: '2026-11-20T10:00:00.000Z',
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  handsPlayed: 50,
  cash: { buyIn: 400, rebuys: 0, finalStack: 350, result: -50, bbPer100: -5 },
  errors: { major: 2, minor: 1 },
  leakCounts: [],
  hints: { hinted: 0, decisions: 120 },
};

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const homeButton = (page: Page) => page.getByRole('button', { name: 'Home', exact: true });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const panel = (page: Page) => page.getByRole('region', { name: 'Last session' });
const openReport = (page: Page) => panel(page).getByRole('button', { name: 'Open session report' });

/** A resumable 6-seat sit-and-go before hand 30 with `stacks` (seat → chips; others 0). */
function seededSession(stacks: Readonly<Record<number, number>>, button: number): SessionRecord {
  const seated = seatSession({ gameType: 'sit-and-go', players: 6 });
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

/** Collects console errors that mention ending a session. */
function endErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('could not be ended')) {
      errors.push(message.text());
    }
  });
  return errors;
}

async function homeLoaded(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** Seeds the TASK-5.7 bust, resumes it with the replay words pinned and the clock paused, and plays to the
 *  result (the 1.5 s end still pending). */
async function resumeToResult(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, [1, 1, 2, 3]);
  await page.goto('/');
  await homeLoaded(page);
  await page.evaluate(seedStoredSessions, [seededSession({ 4: 4000, 5: 20, 6: 4980 }, 6)]);
  await page.reload();
  await resumeButton(page).click();
  await playToResult(page, HAND, fakeSlice(page));
  await expect(handOver(page)).toHaveCount(1);
}

/** The panel's line and its tiles as "label value". */
async function panelView(page: Page): Promise<{ line: string; tiles: string[] }> {
  await expect(panel(page)).toBeVisible();
  return panel(page).evaluate((section) => ({
    line: section.querySelector('.snapshot-line')?.textContent ?? '',
    tiles: [...section.querySelectorAll('.snapshot-tile')].map(
      (tile) =>
        `${tile.querySelector('dt')?.textContent ?? ''} ${tile.querySelector('dd')?.textContent ?? ''}`,
    ),
  }));
}

async function expectSitAndGoResult(page: Page, hands: number, result: string): Promise<void> {
  await expect(panel(page).locator('.snapshot-line')).toHaveText('Sit-and-go · 6 players');
  await expect(panel(page).locator('[data-tile="hands"] dd')).toHaveText(String(hands));
  await expect(panel(page).locator('[data-tile="finish"] dt')).toHaveText('Result');
  await expect(panel(page).locator('[data-tile="finish"] dd')).toHaveText(result);
}

/** Presses the Table's Home control at the result and waits for Home's end to store the report. */
async function pressHomeAtResult(page: Page): Promise<void> {
  await homeButton(page).click();
  await homeLoaded(page);
  await expect.poll(async () => (await storedReports(page)).length).toBe(1);
}

test('pressing Home before the report opens ends the sit-and-go and the home snapshot shows 3rd of 6', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const errors = endErrors(page);
  await resumeToResult(page);

  await pressHomeAtResult(page);

  await expectSitAndGoResult(page, HAND, '3rd of 6');
  await expect(resumeButton(page)).toHaveCount(0);
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);
  expect(reports[0]).toMatchObject({ finishingPosition: 3, handsPlayed: HAND, players: 6 });
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]?.finishingPosition).toBe(3);
  expect(typeof sessions[0]?.endedAt).toBe('string');
  expect(sessions[0]?.endedAt).toBe(sessions[0]?.updatedAt);
  expect((await storedRecords(page)).map((r) => r.handNumber)).toEqual([HAND]);

  await page.clock.runFor(3000);
  await expect(reportHeading(page)).toHaveCount(0);
  await expect(menu(page)).toBeVisible();
  expect(await storedReports(page)).toHaveLength(1);
  expect(errors).toEqual([]);
  await axeWithPausedClock(page);

  await openReport(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['3rd of 6']);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('home loads after the end write no second report and do not end the session again', async ({
  page,
}) => {
  const errors = endErrors(page);
  await resumeToResult(page);
  await pressHomeAtResult(page);
  await expectSitAndGoResult(page, HAND, '3rd of 6');
  const sessions = await storedSessions(page);
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);

  const expectUnchanged = async (): Promise<void> => {
    await homeLoaded(page);
    await expectSitAndGoResult(page, HAND, '3rd of 6');
    await expect(resumeButton(page)).toHaveCount(0);
    expect(await storedSessions(page)).toEqual(sessions);
    expect(await storedReports(page)).toEqual(reports);
    expect(errors).toEqual([]);
  };

  await page.reload();
  await expectUnchanged();

  await page.getByRole('button', { name: 'Statistics' }).click();
  await page.getByRole('button', { name: '← Home' }).click();
  await expectUnchanged();
});

test('a finished sit-and-go left by closing the tab is ended on the next launch', async ({
  page,
}) => {
  const { records, session } = cloneSitAndGo(
    sitAndGoPool(3),
    {
      sessionId: LEFT_OVER_ID,
      startedAt: new Date('2026-11-22T09:00:00.000Z'),
      hands: 3,
      ended: false,
    },
    4,
  );
  await page.goto('/');
  await homeLoaded(page);
  await page.evaluate(seedStoredReports, [OLDER]);
  await page.evaluate(seedStoredRecords, records);
  await page.evaluate(seedStoredSessions, [session]);

  await page.reload();
  await homeLoaded(page);

  await expectSitAndGoResult(page, 3, '4th of 6');
  const view = await panelView(page);
  expect(view.line).toBe('Sit-and-go · 6 players');
  expect(view.tiles).toEqual(expect.arrayContaining(['Hands 3', 'Result 4th of 6']));
  await expectNoSeriousAxeViolations(page);

  await openReport(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['4th of 6']);
  const endedAt = (await storedSessions(page)).find((s) => s.sessionId === LEFT_OVER_ID)?.endedAt;
  expect(endedAt).toBe(session.updatedAt);

  await page.getByRole('button', { name: 'Back to Home' }).click();
  await homeLoaded(page);
  await page.reload();
  await homeLoaded(page);
  await expectSitAndGoResult(page, 3, '4th of 6');
  expect(await storedReports(page)).toHaveLength(2);
  const stored = (await storedSessions(page)).find((s) => s.sessionId === LEFT_OVER_ID);
  expect(stored?.endedAt).toBe(session.updatedAt);
  expect(stored?.endedAt).toBe(endedAt);
});

test("when another tab's home ends the finished sit-and-go first this tab still opens its one report", async ({
  page,
  context,
}) => {
  const errors = endErrors(page);
  await resumeToResult(page);

  const other = await context.newPage();
  await other.goto('/');
  await homeLoaded(other);
  await expect(panel(other).locator('[data-tile="finish"] dt')).toHaveText('Result');
  await expect(panel(other).locator('[data-tile="finish"] dd')).toHaveText('3rd of 6');
  expect(await storedReports(page)).toHaveLength(1);

  await page.clock.runFor(1500);
  await expect(reportHeading(page)).toBeVisible();
  await expect(page.locator('.report-kpi dd')).toHaveText(['3rd of 6']);
  expect(await storedReports(page)).toHaveLength(1);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]?.endedAt).toBe(sessions[0]?.updatedAt);
  expect(errors).toEqual([]);
  await other.close();
});
