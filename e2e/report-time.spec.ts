import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import { sessionReport, type SessionReport } from '../src/table/session-report';
import {
  handOver,
  header,
  playToResult,
  seedStoredReports,
  seedStoredSessions,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntilMyTurn } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-10.11: the Session Report shows the session's playing time and hands per hour (REQ-072.3).

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];
const MINUTE = 60_000;
const HOUR = 3_600_000;

/** Forced wide fonts stand in for Linux's wider system fonts (copied from session-clock.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const pageNow = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const pageDate = (page: Page): Promise<number> => page.evaluate(() => Date.now());
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const openReport = (page: Page) =>
  page
    .getByRole('region', { name: 'Last session' })
    .getByRole('button', { name: 'Open session report' });
const row = (page: Page) => page.locator('.report-times');
const timeValue = (page: Page) => page.locator('.report-time[data-time="time"] dd');
const paceValue = (page: Page) => page.locator('.report-time[data-time="pace"] dd');

/** A paused cash session after `handsPlayed` hands with `playingMs` of play, last written `awayMs` before `now`. */
function seededSession(
  sessionId: string,
  handsPlayed: number,
  playingMs: number,
  now: number,
  awayMs: number,
): SessionRecord {
  return sessionRecord(
    { ...seatSession(), handNumber: handsPlayed + 1 },
    {
      sessionId,
      startedAt: new Date(now - awayMs - playingMs),
      updatedAt: new Date(now - awayMs),
      playingMs,
    },
  );
}

/** Opens Home, stores `make(page's Date.now())` as the only paused session and resumes it. */
async function seedAndResume(page: Page, make: (now: number) => SessionRecord): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [make(await pageDate(page))]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toBeVisible();
}

/** Runs the fake clock until `total` ms have passed since `t0` (page performance.now()). */
async function runUntilElapsed(page: Page, t0: number, total: number): Promise<void> {
  const remaining = total - ((await pageNow(page)) - t0);
  expect(remaining).toBeGreaterThan(0);
  await page.clock.runFor(remaining);
}

/** Resumes, plays `atTableMs` at the table, plays hand `handsPlayed + 1` to its result and leaves. */
async function playAndLeave(
  page: Page,
  session: (now: number) => SessionRecord,
  handNumber: number,
  atTableMs: number,
): Promise<void> {
  await seedAndResume(page, session);
  const t0 = await pageNow(page);
  await runUntilMyTurn(page);
  await runUntilElapsed(page, t0, atTableMs);
  await playToResult(page, handNumber, fakeSlice(page));
  await expect(handOver(page)).toBeVisible();
  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect(reportHeading(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
});

test("a resumed session's report shows its playing time and pace and the same after reopening", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  // AC#1: 299 hands in 89 min, back after a 20-minute pause, a minute more and hand 300.
  const first = 'a'.repeat(32);
  await playAndLeave(
    page,
    (now) => seededSession(first, 299, 5_340_000, now, 20 * MINUTE),
    300,
    MINUTE,
  );
  await expect(timeValue(page)).toHaveText('1 h 30 min');
  await expect(paceValue(page)).toHaveText('200');
  const report = (await storedReports(page)).find((r) => r.sessionId === first);
  const ended = (await storedSessions(page)).find((s) => s.sessionId === first);
  expect(ended?.endedAt).toBeDefined();
  expect(report?.playingMs).toBe(ended?.playingMs);
  expect(report?.playingMs).toBeGreaterThanOrEqual(5_400_000);
  expect(report?.playingMs).toBeLessThanOrEqual(5_413_000);
  await axeWithPausedClock(page);
  const shown = await row(page).textContent();

  // AC#3: reopened from Home after a reload.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await openReport(page).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(timeValue(page)).toHaveText('1 h 30 min');
  await expect(paceValue(page)).toHaveText('200');
  expect(await row(page).textContent()).toBe(shown);
  await axeWithPausedClock(page);

  // AC#2: 45 min played, closed for 3 hours, resumed for 15 min.
  const second = 'b'.repeat(32);
  await playAndLeave(
    page,
    (now) => seededSession(second, 20, 2_700_000, now, 3 * HOUR),
    21,
    15 * MINUTE,
  );
  await expect(timeValue(page)).toHaveText('1 h 0 min');
  await axeWithPausedClock(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('the Time and pace row fits at 1280 x 720 with default and wide fonts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const started = new Date('2026-12-01T10:00:00Z');
  const ended = new Date('2026-12-01T21:00:00Z');
  const report = (sessionId: string, handsPlayed: number, playingMs: number): SessionReport =>
    sessionReport(
      sessionRecord(
        { ...seatSession(), handNumber: handsPlayed + 1 },
        { sessionId, startedAt: started, updatedAt: ended, playingMs },
      ),
      ended,
    );
  const cases: readonly (readonly [SessionReport, string, string])[] = [
    [report('a'.repeat(32), 300, 5_400_000), '1 h 30 min', '200'],
    [report('b'.repeat(32), 9_999, 36_000_000), '10 h 0 min', '1,000'],
  ];

  for (const [stored, time, pace] of cases) {
    await page.goto('/');
    await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
    await page.evaluate(seedStoredReports, [stored]);
    await page.reload();
    await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
    for (const [font, css] of FONTS) {
      const label = `${time}, ${font}`;
      if (css !== null) await page.addStyleTag({ content: css });
      await openReport(page).click();
      await expect(reportHeading(page)).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await expect(timeValue(page), label).toHaveText(time);
      await expect(paceValue(page), label).toHaveText(pace);
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(scroll, `${label}: horizontal scroll`).toBeLessThanOrEqual(0);
      const clipped = await page
        .locator('.report-time dd')
        .evaluateAll((dds) => dds.map((dd) => dd.scrollWidth - dd.clientWidth));
      expect(clipped, `${label}: tiles`).toHaveLength(2);
      for (const overflow of clipped) expect(overflow, `${label}: clipped`).toBeLessThanOrEqual(1);
      await page.getByRole('button', { name: 'Back to Home' }).click();
      await expect(menu(page)).toBeVisible();
    }
  }
});
