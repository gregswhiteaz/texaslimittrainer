import { expect, test, type Page } from '@playwright/test';
import { sessionLeaks } from '../src/stats/leaks';
import { configForLineUp, DEFAULT_SESSION_CONFIG, seatSession } from '../src/table/session';
import { sessionRecord } from '../src/table/session-record';
import { bbPer100, signedTenths, type SessionReport } from '../src/table/session-report';
import { resumeSummary } from '../src/table/table-view';
import { expectNoSeriousAxeViolations } from './support/axe';
import {
  handOver,
  header,
  playToResult,
  readStore,
  seedStoredReports,
  seedStoredSessions,
} from './support/hand-records';
import { buttonTabKey } from './support/keyboard';
import { runUntil } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-2.16: Home shows a snapshot of the last ended session and reopens its stored report (REQ-003, REQ-044.7).

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];

const LATEST: SessionReport = {
  sessionId: '1'.repeat(32),
  startedAt: '2026-11-21T08:00:00.000Z',
  endedAt: '2026-11-21T10:00:00.000Z',
  gameType: 'cash',
  players: 6,
  stake: { smallBet: 4, bigBet: 8 },
  handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 },
  errors: { major: 13, minor: 20 },
  leakCounts: [
    { category: 'flop-facing-a-bet-call', decisions: 10, errors: 4, major: 1 },
    { category: 'turn-facing-a-bet-call', decisions: 12, errors: 7, major: 5 },
  ],
  hints: { hinted: 3, decisions: 400 },
};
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
const OLDER_VIEW = {
  line: 'Cash · 9 players · $10/$20',
  tiles: ['Hands 50', 'BB/100 -5.0', 'Major errors /100 4.0'],
  leak: 'Top leak: none',
};
const READ_ERROR = 'Session report could not be read';

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const panel = (page: Page) => page.getByRole('region', { name: 'Last session' });
const openReport = (page: Page) => panel(page).getByRole('button', { name: 'Open session report' });

async function openPausedClock(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
}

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

/** From Home: New game → Start game, plays hand 1 to its result and chooses Leave table. */
async function playHandAndLeave(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await runUntil(
    page,
    async () => (await header(page).textContent()) === 'Cash · 6 players · $4/$8 · Hand #1',
    { label: 'hand 1 not dealt' },
  );
  await playToResult(page, 1, fakeSlice(page));
  await expect(handOver(page)).toBeVisible();
  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect(reportHeading(page)).toBeVisible();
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

/** The report screen's header line, every tile as "label value" and the leaks section text. */
async function reportContent(
  page: Page,
): Promise<{ header: string; tiles: string[]; leaks: string }> {
  await expect(reportHeading(page)).toBeVisible();
  return page.locator('main').evaluate((main) => ({
    header: main.querySelector('.report-header-line')?.textContent ?? '',
    tiles: [...main.querySelectorAll('.report-kpis > div')].map(
      (tile) =>
        `${tile.querySelector('dt')?.textContent ?? ''} ${tile.querySelector('dd')?.textContent ?? ''}`,
    ),
    leaks: main.querySelector('.report-leaks')?.textContent ?? '',
  }));
}

/** Runs in the page: deletes every value in tlh-trainer/reports (already created by the app). */
function clearReports(): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('reports', 'readwrite');
      transaction.objectStore('reports').clear();
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** The texts of the elements Tab reaches from the focused element, until focus leaves the page or repeats. */
async function tabOrder(page: Page, key: string): Promise<string[]> {
  const reached: string[] = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press(key);
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      return el === null || el === document.body ? null : (el.textContent ?? '');
    });
    if (focused === null || reached.includes(focused)) break;
    reached.push(focused);
  }
  return reached;
}

test("home shows the most recently ended session's game, size, stake, hands, bb/100, major errors and top leak", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await seedAndReload(page, [OLDER, LATEST]);

  const view = await panelView(page);
  expect(view).toEqual({
    line: 'Cash · 6 players · $4/$8',
    tiles: ['Hands 214', 'BB/100 +2.7', 'Major errors /100 6.1'],
    leak: 'Top leak: Calling too often on the turn',
  });
  await expect(openReport(page)).toBeVisible();
  await expect(panel(page)).not.toContainText('9 players');
  await expect(panel(page)).not.toContainText('$10/$20');

  // AC#3: each value equals the one computed from the stored record.
  const stored = (await page.evaluate(readStore, 'reports')) as SessionReport[];
  const latest = stored.find((r) => r.sessionId === LATEST.sessionId) as SessionReport;
  expect(latest).toEqual(LATEST);
  expect(view).toEqual({
    line: `Cash · ${latest.players} players · $${latest.stake.smallBet}/$${latest.stake.bigBet}`,
    tiles: [
      `Hands ${latest.handsPlayed}`,
      `BB/100 ${signedTenths(latest.cash?.bbPer100 ?? NaN)}`,
      `Major errors /100 ${bbPer100(latest.errors?.major ?? NaN, 1, latest.handsPlayed).toFixed(1)}`,
    ],
    leak: `Top leak: ${sessionLeaks(latest.leakCounts ?? [])[0]?.title}`,
  });

  await homeHeading(page).evaluate((heading) => {
    heading.tabIndex = -1;
    heading.focus();
  });
  // WebKit on macOS skips buttons on plain Tab when Full Keyboard Access is off; buttonTabKey holds Alt only then.
  const order = await tabOrder(page, await buttonTabKey(page));
  expect(order.map((label) => label.split(/(?=[A-Z])/)[0]?.trim())).toEqual([
    'New game',
    'Statistics',
    'Settings',
    'Open session report',
  ]);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('a newer paused session leaves the snapshot on the last ended session', async ({ page }) => {
  const paused = sessionRecord(
    { ...seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed')), handNumber: 3 },
    {
      sessionId: 'b'.repeat(32),
      startedAt: new Date('2026-11-22T09:00:00.000Z'),
      updatedAt: new Date('2026-11-22T10:00:00.000Z'),
    },
  );
  await openHome(page);
  await page.evaluate(seedStoredSessions, [paused]);
  await seedAndReload(page, [OLDER]);

  await expect(menu(page)).toHaveAttribute('data-paused', 'shown');
  await expect(page.getByRole('button', { name: /^Resume session/ })).toContainText(
    resumeSummary(paused),
  );
  expect(await panelView(page)).toEqual(OLDER_VIEW);
});

test('open session report shows the stored report, also after closing and relaunching the app', async ({
  page,
  context,
}) => {
  // Seeded: the link opens the stored LATEST report.
  await seedAndReload(page, [OLDER, LATEST]);
  const before = await panelView(page);
  const reports = JSON.stringify(await page.evaluate(readStore, 'reports'));
  const historyLength = await page.evaluate(() => history.length);

  await openReport(page).click();
  await expect(reportHeading(page)).toBeFocused();
  const seeded = await reportContent(page);
  expect(seeded.header).toBe('Cash · 6 players · $4/$8 · 214 hands');
  expect(seeded.tiles).toEqual([
    'Result +$46',
    'BB/100 +2.7',
    'Rebuys 0',
    'Hands played 214',
    'Major errors /100 6.1',
    'Minor errors /100 9.3',
    'Hints used 3 of 400 decisions (0.8%)',
  ]);
  await expect(page.locator('.report-leak-title').first()).toHaveText(
    'Calling too often on the turn',
  );
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  expect(JSON.stringify(await page.evaluate(readStore, 'reports'))).toBe(reports);

  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(homeHeading(page)).toBeFocused();
  expect(await panelView(page)).toEqual(before);
  expect(before.line).toBe('Cash · 6 players · $4/$8');
  await page.close();

  // Played: a fresh browser plays hand 1, leaves, and the snapshot matches its report.
  const fresh = await context.browser()?.newContext({ baseURL: ORIGIN });
  if (fresh === undefined) throw new Error('no browser');
  try {
    const played = await fresh.newPage();
    await openPausedClock(played);
    await openHome(played);
    await expect(panel(played)).toHaveCount(0);
    await playHandAndLeave(played);
    const recorded = await reportContent(played);
    const tile = (label: string) =>
      recorded.tiles.find((t) => t.startsWith(`${label} `))?.slice(label.length + 1);

    await played.getByRole('button', { name: 'Back to Home' }).click();
    await expect(homeHeading(played)).toBeFocused();
    expect(await panelView(played)).toEqual({
      line: 'Cash · 6 players · $4/$8',
      tiles: [
        'Hands 1',
        `BB/100 ${tile('BB/100')}`,
        `Major errors /100 ${tile('Major errors /100')}`,
      ],
      leak: 'Top leak: none',
    });
    await played.close();

    // Relaunch: a new page in the same browser context.
    const relaunched = await fresh.newPage();
    await openHome(relaunched);
    await openReport(relaunched).click();
    expect(await reportContent(relaunched)).toEqual(recorded);
  } finally {
    await fresh.close();
  }
});

test('an unreadable stored report is skipped and logged', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await seedAndReload(page, [OLDER, { sessionId: '2'.repeat(32), gameType: 'ring' }]);

  expect(await panelView(page)).toEqual(OLDER_VIEW);
  expect(errors.filter((text) => text.startsWith(READ_ERROR))).toHaveLength(1);

  await page.evaluate(clearReports);
  await page.evaluate(seedStoredReports, [
    { sessionId: '2'.repeat(32), gameType: 'ring' },
    { sessionId: '3'.repeat(32) },
  ]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect.poll(() => errors.filter((text) => text.startsWith(READ_ERROR)).length).toBe(3);
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByText('Last session')).toHaveCount(0);
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
});
