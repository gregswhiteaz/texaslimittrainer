import { expect, test, type Locator, type Page } from '@playwright/test';
import { replayCodeFromWords } from '../src/engine/deck';
import { opponentStats, type OpponentStatsView } from '../src/table/opponent-stats';
import {
  completedHand,
  countObserved,
  nextHand,
  seatSession,
  type CompletedHand,
  type ObservedCounts,
  type TableState,
} from '../src/table/session';
import { playSession } from '../tests/support/session-play';
import { expectNoSeriousAxeViolations } from './support/axe';
import { playToResult } from './support/hand-records';
import { runUntilMyTurn } from './support/paused-clock';
import {
  buildRecordsHarness,
  buildTableScenes,
  openRecordsHarness,
  openTableScene,
} from './support/table-harness-bundle';

// TASK-3.14: a bot seat's observed VPIP, PFR and aggression on hover (mouse) or tap (touch).

const ORIGIN = 'http://localhost:4173';
/** TASK-3.1's pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];

const seat = (page: Page, n: number): Locator =>
  page.locator(`ul[aria-label="Seats"] > li[data-seat="${n}"]`);
const panels = (page: Page): Locator => page.locator('[data-part="stats"]');
const board = (page: Page): Locator => page.getByRole('group', { name: 'Board' });

/** The panel's four lines, in order. */
async function panelLines(panel: Locator): Promise<string[]> {
  return panel.locator('span').allTextContents();
}

const linesOf = (view: OpponentStatsView): string[] => [
  view.vpip,
  view.pfr,
  view.aggression,
  view.handsText,
];

/** The stats-20 scene's table and counts, computed here as table-scenes.tsx does in the page. */
function after20Hands(): { table: TableState; observed: ObservedCounts } {
  const played = playSession(seatSession(), 20, (n) => replayCodeFromWords([n, 86, 86, 86]));
  const observed = played.reduce<ObservedCounts>(
    (counts, done) => countObserved(counts, completedHand(done) as CompletedHand),
    {},
  );
  return { table: nextHand(played.at(-1) as TableState), observed };
}

let scenes: string;
let records: string;
test.beforeAll(async () => {
  [scenes, records] = await Promise.all([buildTableScenes(), buildRecordsHarness()]);
});

test('hovering a seat shows its observed stats and leaving closes them', async ({
  context,
  page,
}) => {
  const { table, observed } = after20Hands();
  await openTableScene(page, scenes, 'stats-20');
  await expect(panels(page)).toHaveCount(0);
  const bots = table.seats.filter((s) => s.kind === 'bot');
  expect(bots.length).toBe(5);
  for (const [i, { seat: n }] of bots.entries()) {
    const view = opponentStats(table, observed, n) as OpponentStatsView;
    expect(view.handsText).toBe('over 20 hands');
    await seat(page, n).hover();
    const panel = page.getByRole('group', { name: `${view.name}'s stats` });
    await expect(panel).toBeVisible();
    expect(await panelLines(panel)).toEqual(linesOf(view));
    await expect(panels(page)).toHaveCount(1);
    if (i === 0) await expectNoSeriousAxeViolations(page);
    await board(page).hover();
    await expect(panels(page)).toHaveCount(0);
  }

  // A fresh page per scene: Chromium sends no pointerleave in a document replaced under the pointer.
  const tenPage = await context.newPage();
  await openTableScene(tenPage, scenes, 'stats-10');
  await seat(tenPage, 2).hover();
  const ben = tenPage.getByRole('group', { name: "Ben's stats" });
  await expect(ben).toBeVisible();
  expect(await panelLines(ben)).toEqual(['VPIP 30%', 'PFR 20%', 'Aggression 50%', 'over 10 hands']);

  const replacedPage = await context.newPage();
  await openTableScene(replacedPage, scenes, 'stats-replaced');
  await expect(seat(replacedPage, 3).locator('[data-part="name"]')).toHaveText('Jay');
  await expect(seat(replacedPage, 3).locator('[data-part="stack"]')).toHaveText('$160');
  await seat(replacedPage, 3).hover();
  const jay = replacedPage.getByRole('group', { name: "Jay's stats" });
  await expect(jay).toBeVisible();
  expect(await panelLines(jay)).toEqual(['VPIP —', 'PFR —', 'Aggression —', 'over 0 hands']);
  await expectNoSeriousAxeViolations(replacedPage);
  await board(replacedPage).hover();
  await expect(panels(replacedPage)).toHaveCount(0);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('tapping a seat shows its stats and tapping elsewhere closes them', async ({ page }) => {
    await openTableScene(page, scenes, 'stats-9');
    await seat(page, 2).tap();
    const ben = page.getByRole('group', { name: "Ben's stats" });
    await expect(ben).toBeVisible();
    expect(await panelLines(ben)).toEqual(['VPIP —', 'PFR —', 'Aggression —', 'over 9 hands']);
    // Still open once the tap's events have all been handled (a touch pointerleave does not close it).
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    await expect(ben).toBeVisible();

    // Tapping the pinned seat again closes it (needs touch pointerenter/pointerleave ignored).
    await seat(page, 2).tap();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    await expect(panels(page)).toHaveCount(0);
    await seat(page, 2).tap();
    await expect(ben).toBeVisible();

    await board(page).tap();
    await expect(panels(page)).toHaveCount(0);

    await seat(page, 2).tap();
    await expect(ben).toBeVisible();
    await seat(page, 6).tap();
    await expect(page.getByRole('group', { name: "Eli's stats" })).toBeVisible();
    await expect(panels(page)).toHaveCount(1);
    expect(await panelLines(panels(page))).toEqual([
      'VPIP —',
      'PFR —',
      'Aggression —',
      'over 0 hands',
    ]);
  });
});

test('the live table counts the finished hand', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await openRecordsHarness(page, records, WORDS);
  await runUntilMyTurn(page);
  await playToResult(page, 1, () => page.clock.runFor(50), { play: 'call' });

  const user = Number(await page.locator('li[data-user]').getAttribute('data-seat'));
  const botSeat = (
    await page
      .locator('ul[aria-label="Seats"] > li[data-seat]')
      .evaluateAll((items) => items.map((li) => Number((li as HTMLElement).dataset.seat)))
  ).find((n) => n !== user) as number;
  await seat(page, botSeat).hover();
  await expect(panels(page)).toHaveCount(1);
  expect(await panelLines(panels(page))).toEqual([
    'VPIP —',
    'PFR —',
    'Aggression —',
    'over 1 hand',
  ]);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
