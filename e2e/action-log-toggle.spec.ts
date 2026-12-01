import { expect, test, type Page } from '@playwright/test';
import { replayCodeFromWords } from '../src/engine/deck';
import { DEFAULT_SESSION_CONFIG, seatSession } from '../src/table/session';
import { handWrite } from '../src/table/session-record';
import { playSession } from '../tests/support/session-play';
import {
  header,
  headerHand,
  playToResult,
  readStore,
  seedStoredSessions,
} from './support/hand-records';
import { buttonTabKey } from './support/keyboard';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';
import { box } from './support/table-locators';

// TASK-4.3 (REQ-023.4, REQ-057.2, REQ-057.4): the action log's Collapse / Expand toggle and its stored state.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const STARTED = new Date('2026-11-29T10:00:00Z');

const FLOP_BET_LOG = [
  'Ava posts small blind $2',
  'Ben posts big blind $4',
  'Cal folds',
  'Dee folds',
  'You raise to $8',
  'Eli calls $8',
  'Ava folds',
  'Ben calls $4',
  'Flop: K♠ 9♦ 4♣ (pot $26)',
  'Ben bets $4',
];

const actionLog = (page: Page) => page.getByRole('region', { name: 'Action log' });
const entries = (page: Page) => actionLog(page).getByRole('listitem');
const toggle = (page: Page) => actionLog(page).getByRole('button');
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const fakeSlice = (page: Page) => () => page.clock.runFor(50);

/** The stored action-log records in `meta` (values that have a `collapsed` key). */
async function storedPreference(page: Page): Promise<unknown[]> {
  const values = await page.evaluate(readStore, 'meta');
  return values.filter((v) => typeof v === 'object' && v !== null && 'collapsed' in v);
}

async function expectCollapsed(page: Page): Promise<void> {
  await expect(toggle(page)).toHaveAccessibleName('Expand');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(entries(page)).toHaveCount(0);
}

async function expectExpanded(page: Page): Promise<void> {
  await expect(toggle(page)).toHaveAccessibleName('Collapse');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(entries(page).first()).toBeVisible();
}

/** Under a paused clock with pinned words: Home → New game → Start game (ending the paused session when
 *  `endPaused`), then up to the user's first turn. */
async function startGame(page: Page, { endPaused = false } = {}): Promise<void> {
  await button(page, /^New game/).click();
  await button(page, 'Start game').click();
  if (endPaused) {
    await page
      .getByRole('dialog', { name: 'End your paused session?' })
      .getByRole('button', { name: 'End session and start' })
      .click();
  }
  await runUntilMyTurn(page);
}

async function pausedApp(page: Page): Promise<void> {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** Runs in the page: puts `value` under `key` in tlh-trainer's `meta` store (the app has created it). */
function putMeta([key, value]: [string, unknown]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('meta', 'readwrite');
      transaction.objectStore('meta').put(value, key);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test('collapse hides the entries and expand shows them in order', async ({ page }) => {
  await openTableScene(page, scenes, 'flop-bet');
  await expect(entries(page)).toHaveText(FLOP_BET_LOG);
  await expect(toggle(page)).toHaveCount(1);
  await expect(toggle(page)).toHaveAccessibleName('Collapse');
  await expect(actionLog(page).getByRole('heading', { name: 'Action log' })).toBeVisible();

  await toggle(page).click();
  await expectCollapsed(page);
  await expect(actionLog(page).getByRole('list')).toHaveCount(0);
  await expect(actionLog(page).getByRole('heading', { name: 'Action log' })).toBeVisible();

  await toggle(page).click();
  await expect(toggle(page)).toHaveAccessibleName('Collapse');
  await expect(entries(page)).toHaveText(FLOP_BET_LOG);
});

test('collapsed during hand 20 stays collapsed in hand 21', async ({ page }) => {
  const played = playSession(seatSession(DEFAULT_SESSION_CONFIG), 19, (n) =>
    replayCodeFromWords([0x9e3779b9, n, 2, 3]),
  );
  const last = played.at(-1);
  if (last === undefined) throw new Error('No hands played');
  const session = handWrite(last, {
    sessionId: 'e'.repeat(32),
    startedAt: STARTED,
    completedAt: new Date(STARTED.getTime() + 60 * 60_000),
  }).session;
  expect(session.handsPlayed).toBe(19);

  await pausedApp(page);
  await page.evaluate(seedStoredSessions, [session]);
  await page.reload();
  await expect(menu(page)).toHaveAttribute('data-paused', 'shown');
  await button(page, /^Resume session/).click();
  await expect(header(page)).toHaveText(/Hand #20$/);
  await runUntil(page, async () => (await entries(page).count()) > 0, {
    label: 'hand 20 not dealt',
  });

  await expectExpanded(page);
  await toggle(page).click();
  await expectCollapsed(page);
  await playToResult(page, 20, fakeSlice(page));
  // The review opens once the hand is graded, if the user decided; otherwise the next hand deals by itself.
  const close = button(page, 'Close review');
  const dealNext = button(page, 'Deal next hand');
  await runUntil(
    page,
    async () => {
      if ((await close.count()) > 0) await close.click();
      if ((await dealNext.count()) > 0) await dealNext.click();
      return (await headerHand(page)) === 21;
    },
    { label: 'hand 21 not dealt' },
  );
  await expect(header(page)).toHaveText(/Hand #21$/);
  await expectCollapsed(page);
});

test('collapsed carries into a new session and expanded survives a relaunch', async ({ page }) => {
  await pausedApp(page);
  await startGame(page);
  await expectExpanded(page);
  expect(await storedPreference(page)).toEqual([]);
  await toggle(page).click();
  await expectCollapsed(page);
  await expect.poll(() => storedPreference(page)).toEqual([{ collapsed: true }]);

  // AC#3: leaving ends the session; a new session starts collapsed.
  await button(page, 'Leave table').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  const report = page.getByRole('heading', { level: 1, name: 'Session report' });
  await runUntil(page, async () => report.isVisible(), { label: 'no Session report' });
  await button(page, 'Back to Home').click();
  await startGame(page);
  await expectCollapsed(page);

  // A relaunch keeps it collapsed.
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await startGame(page, { endPaused: true });
  await expectCollapsed(page);

  // AC#4: expanded, then relaunched and a table opened, it is expanded.
  await toggle(page).click();
  await expectExpanded(page);
  await expect.poll(() => storedPreference(page)).toEqual([{ collapsed: false }]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await startGame(page, { endPaused: true });
  await expectExpanded(page);
});

test('the toggle is a 44 px native button operated with Tab, Enter and Space', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await pausedApp(page);
  await startGame(page);
  const key = await buttonTabKey(page);

  await page.locator('h1').focus();
  let reached = false;
  for (let press = 0; press < 40 && !reached; press++) {
    await page.keyboard.press(key);
    reached = await toggle(page).evaluate((el) => el === document.activeElement);
  }
  expect(reached).toBe(true);
  const focused = await toggle(page).evaluate((el) => ({
    tag: el.tagName,
    tabindex: el.getAttribute('tabindex'),
  }));
  expect(focused.tag).toBe('BUTTON');
  expect(Number(focused.tabindex ?? 0)).toBeLessThanOrEqual(0);
  const size = await box(toggle(page));
  expect(size.width).toBeGreaterThanOrEqual(44);
  expect(size.height).toBeGreaterThanOrEqual(44);
  await axeWithPausedClock(page);

  await page.keyboard.press('Enter');
  await expectCollapsed(page);
  await expect(toggle(page)).toBeFocused();
  await axeWithPausedClock(page);

  await page.keyboard.press('Space');
  await expectExpanded(page);
  await expect(toggle(page)).toBeFocused();

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('an invalid stored preference shows the log expanded', async ({ page }) => {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(putMeta, ['actionLog', { collapsed: 'yes' }] as [string, unknown]);
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await button(page, /^New game/).click();
  await button(page, 'Start game').click();
  await expectExpanded(page);

  await toggle(page).click();
  await expectCollapsed(page);
  await expect.poll(() => storedPreference(page)).toEqual([{ collapsed: true }]);
  expect(errors).toEqual([]);
});
