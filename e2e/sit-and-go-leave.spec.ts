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
import { axeWithPausedClock, runUntil, runUntilMyTurn } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-5.11: Leave table in a sit-and-go while the user holds chips ends the session with finishing position
// 1 + the bots still holding chips (REQ-008.10). Seeds: hand 40 of a stored 6-player sit-and-go.
// - Between hands: seats 1-3 on 2,500, seat 4 on 0, user (seat 5) 1,500, seat 6 on 0, button 3. The user is the
//   small blind and folds preflop; no bot can bust at level 4 (a capped hand costs at most 1,440), so leaving
//   after the result gives 4th of 6.
// - Mid-hand: seats 1-3 on 0, seat 4 on 40, user (seat 5) 1,500 on the button, seat 6 7,460; words [1, 1, 2, 3]
//   (found by playing the seed with dealHand, the user's fold and the bots' seeded decisions; level 4, blinds
//   30/60): seat 6 posts the 30 small blind, seat 4 a short 40 big blind all-in, the user folds to leave, seat 6
//   still has to act (so "Folded" shows before the hand ends), raises and wins at showdown:
//   final 0 / 1,500 / 7,500 → 2nd of 6.

const ORIGIN = 'http://localhost:4173';
const WORDS = [1, 1, 2, 3];
const SESSION_ID = 'a'.repeat(32);
const STARTED = new Date('2026-11-30T10:00:00Z');
const HAND = 40;
const PROMPT = 'Leave now? Your hand will be folded.';

type Json = Record<string, unknown>;

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const leaveTable = (page: Page) => page.getByRole('button', { name: 'Leave table' });
const leaveDialog = (page: Page) => page.getByRole('dialog', { name: PROMPT });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const userAction = (page: Page) => page.locator('li[data-user] [data-part="action"]');

/** A resumable 6-player sit-and-go before hand 40 with `stacks` (seat → chips; others 0). */
function seededSession(stacks: Readonly<Record<number, number>>, button: number): SessionRecord {
  const seated = seatSession({ gameType: 'sit-and-go', players: 6 });
  return sessionRecord(
    {
      ...seated,
      stacks: seated.stacks.map(({ seat }) => ({ seat, stack: stacks[seat] ?? 0 })),
      button: button as SessionRecord['button'],
      handNumber: HAND,
    },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED },
  );
}

/** Seeds `record` and resumes it with the replay words pinned and the clock paused. */
async function resume(page: Page, record: SessionRecord): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [record]);
  await page.reload();
  await resumeButton(page).click();
}

async function expectOnlyHand40(page: Page): Promise<void> {
  expect((await storedRecords(page)).map((r) => r.handNumber)).toEqual([HAND]);
  await page.clock.runFor(3000);
  expect((await storedRecords(page)).map((r) => r.handNumber)).toEqual([HAND]);
}

test('leaving a sit-and-go between hands opens the Session Report with 4th of 6 and deals nothing more', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await resume(page, seededSession({ 1: 2500, 2: 2500, 3: 2500, 5: 1500 }, 3));
  await playToResult(page, HAND, fakeSlice(page), { play: 'fold' });
  await expect(handOver(page)).toHaveCount(1);

  await leaveTable(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(leaveDialog(page)).toHaveCount(0);
  await expect(page.locator('.report-kpi dd')).toHaveText(['4th of 6']);
  for (const part of ['.report-header-line', '.report-kpis[aria-label="Result"]']) {
    expect((await page.locator(part).textContent()) ?? '').not.toContain('$');
  }
  expect((await page.locator('main').textContent()) ?? '').not.toMatch(/prize/i);

  await expectOnlyHand40(page);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ finishingPosition: 4, config: { players: 6 } });
  expect(typeof sessions[0]?.endedAt).toBe('string');
  const reports = await storedReports(page);
  expect(reports).toHaveLength(1);
  expect(reports[0]?.finishingPosition).toBe(4);
  await axeWithPausedClock(page);

  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(resumeButton(page)).toHaveCount(0);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('leaving mid-hand finishes the hand and a bot busting in it is not counted', async ({
  page,
}) => {
  await resume(page, seededSession({ 4: 40, 5: 1500, 6: 7460 }, 5));
  await runUntilMyTurn(page);

  await leaveTable(page).click();
  await expect(leaveDialog(page)).toBeVisible();
  await leaveDialog(page).getByRole('button', { name: 'Confirm' }).click();
  await expect(leaveDialog(page)).toHaveCount(0);
  await expect(userAction(page)).toHaveText('Folded');

  await runUntil(page, async () => reportHeading(page).isVisible(), {
    label: 'no Session report',
  });
  await expect(page.locator('.report-kpi dd')).toHaveText(['2nd of 6']);

  await expectOnlyHand40(page);
  const [record] = (await storedRecords(page)) as [Json];
  const seats = record.seats as { seat: number; startingStack: number }[];
  expect(seats.find((s) => s.seat === 4)?.startingStack).toBe(40);
  const { awards } = record.result as { awards: { winners: { seat: number }[] }[] };
  expect(awards.flatMap((a) => a.winners.map((w) => w.seat))).toEqual([6]);

  const [session] = (await storedSessions(page)) as [Json];
  expect(session.finishingPosition).toBe(2);
  expect(typeof session.endedAt).toBe('string');
  const stacks = (session.seats as { seat: number; stack: number }[]).map((s) => s.stack);
  expect(stacks).toEqual([0, 0, 0, 0, 1500, 7500]);
});
