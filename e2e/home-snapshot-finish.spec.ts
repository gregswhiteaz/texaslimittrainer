import { expect, test, type Page } from '@playwright/test';
import { sessionLeaks } from '../src/stats/leaks';
import { bbPer100, finishingPositionText, type SessionReport } from '../src/table/session-report';
import { expectNoSeriousAxeViolations } from './support/axe';
import { readStore, seedStoredReports } from './support/hand-records';

// TASK-5.9: Home's "Last session" panel shows a sit-and-go's finishing position (REQ-003.5).

const ORIGIN = 'http://localhost:4173';

const LEAK_COUNTS = [
  { category: 'flop-facing-a-bet-call', decisions: 10, errors: 4, major: 1 },
  { category: 'turn-facing-a-bet-call', decisions: 12, errors: 7, major: 5 },
] as const;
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
const SNG: SessionReport = {
  sessionId: '3'.repeat(32),
  startedAt: '2026-11-22T08:00:00.000Z',
  endedAt: '2026-11-22T09:00:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
  finishingPosition: 3,
  errors: { major: 3, minor: 0 },
  leakCounts: LEAK_COUNTS,
  hints: { hinted: 0, decisions: 90 },
};
const CASH_LATER: SessionReport = {
  sessionId: '1'.repeat(32),
  startedAt: '2026-11-23T08:00:00.000Z',
  endedAt: '2026-11-23T10:00:00.000Z',
  gameType: 'cash',
  players: 6,
  stake: { smallBet: 4, bigBet: 8 },
  handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 },
  errors: { major: 13, minor: 20 },
  leakCounts: LEAK_COUNTS,
  hints: { hinted: 3, decisions: 400 },
};

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const panel = (page: Page) => page.getByRole('region', { name: 'Last session' });
const openReport = (page: Page) => panel(page).getByRole('button', { name: 'Open session report' });
const finishValue = (page: Page) => panel(page).locator('[data-tile="finish"] dd');

async function openHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** Loads the app once so it creates the database, puts `reports` into the reports store and reloads. */
async function seedAndReload(page: Page, reports: unknown[]): Promise<void> {
  await openHome(page);
  await page.evaluate(seedStoredReports, reports);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** The panel's line, its tiles as "label value" and its leak line (null when absent). */
async function panelView(
  page: Page,
): Promise<{ line: string; tiles: string[]; leak: string | null }> {
  await expect(panel(page)).toBeVisible();
  return panel(page).evaluate((section) => ({
    line: section.querySelector('.snapshot-line')?.textContent ?? '',
    tiles: [...section.querySelectorAll('.snapshot-tile')].map(
      (tile) =>
        `${tile.querySelector('dt')?.textContent ?? ''} ${tile.querySelector('dd')?.textContent ?? ''}`,
    ),
    leak: section.querySelector('.snapshot-leak')?.textContent ?? null,
  }));
}

/** The report screen's tiles as "label value" and its first leak title. */
async function reportContent(page: Page): Promise<{ tiles: string[]; leak: string }> {
  await expect(reportHeading(page)).toBeVisible();
  return page.locator('main').evaluate((main) => ({
    tiles: [...main.querySelectorAll('.report-kpis > div')].map(
      (tile) =>
        `${tile.querySelector('dt')?.textContent ?? ''} ${tile.querySelector('dd')?.textContent ?? ''}`,
    ),
    leak: main.querySelector('.report-leak-title')?.textContent ?? '',
  }));
}

/** Whether the finishing-position value fits its tile (1 px tolerance for Linux CI's wider fonts). */
const finishFits = (page: Page): Promise<boolean> =>
  finishValue(page).evaluate((dd) => dd.scrollWidth <= dd.clientWidth + 1);

test('home snapshot of the last sit-and-go shows its finishing position and matches its stored report', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await seedAndReload(page, [OLDER, SNG]);

  const view = await panelView(page);
  expect(view).toEqual({
    line: 'Sit-and-go · 6 players',
    tiles: ['Hands 47', 'Result 3rd of 6', 'Major errors /100 6.4'],
    leak: 'Top leak: Calling too often on the turn',
  });
  await expect(openReport(page)).toBeVisible();
  await expect(panel(page)).not.toContainText('BB/100');
  await expect(panel(page)).not.toContainText('$');
  await expect(panel(page)).not.toContainText('20/40');
  expect(await finishFits(page)).toBe(true);
  await expectNoSeriousAxeViolations(page);

  // AC#2: each value equals the one computed from the stored report.
  const stored = (await page.evaluate(readStore, 'reports')) as SessionReport[];
  const sng = stored.find((r) => r.sessionId === SNG.sessionId) as SessionReport;
  expect(sng).toEqual(SNG);
  const leakTitle = sessionLeaks(sng.leakCounts ?? [])[0]?.title;
  expect(view).toEqual({
    line: `Sit-and-go · ${sng.players} players`,
    tiles: [
      `Hands ${String(sng.handsPlayed)}`,
      `Result ${finishingPositionText(sng.finishingPosition ?? NaN, sng.players)}`,
      `Major errors /100 ${bbPer100(sng.errors?.major ?? NaN, 1, sng.handsPlayed).toFixed(1)}`,
    ],
    leak: `Top leak: ${leakTitle}`,
  });

  await openReport(page).click();
  const report = await reportContent(page);
  expect(report.tiles).toEqual(
    expect.arrayContaining(['Result 3rd of 6', 'Hands played 47', 'Major errors /100 6.4']),
  );
  expect(report.leak).toBe(leakTitle);
  const tile = (label: string) =>
    report.tiles.find((t) => t.startsWith(`${label} `))?.slice(label.length + 1);
  expect(view.tiles).toEqual([
    `Hands ${tile('Hands played')}`,
    `Result ${tile('Result')}`,
    `Major errors /100 ${tile('Major errors /100')}`,
  ]);

  // The longest value, "10th of 10", fits its tile too.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await seedAndReload(page, [{ ...SNG, players: 10, finishingPosition: 10 }]);
  await expect(finishValue(page)).toHaveText('10th of 10');
  expect(await finishFits(page)).toBe(true);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('a later cash session replaces the sit-and-go in the home snapshot', async ({ page }) => {
  await seedAndReload(page, [SNG, CASH_LATER]);

  expect(await panelView(page)).toEqual({
    line: 'Cash · 6 players · $4/$8',
    tiles: ['Hands 214', 'BB/100 +2.7', 'Major errors /100 6.1'],
    leak: 'Top leak: Calling too often on the turn',
  });
  await expect(panel(page)).not.toContainText('of 6');
  await expect(panel(page)).not.toContainText('Sit-and-go');
  await expect(panel(page).locator('[data-tile="finish"]')).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);
});
