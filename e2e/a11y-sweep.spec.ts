import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_SESSION_CONFIG, seatSession, type TableState } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import { ERROR_HEADING } from '../src/ui/error/ErrorScreen';
import { SAVE_FAILED_HEADING } from '../src/ui/table/SaveFailedDialog';
import { mixedGrades, statRecords } from '../tests/support/stat-records';
import { checkState, sweptScreenIds, type SweepClock } from './support/a11y-sweep';
import { armFault, installFaults } from './support/fault-injection';
import { handOver, header, playToResult, seedStoredSessions } from './support/hand-records';
import {
  armSessionsHold,
  holdSessionsWrite,
  releaseSessionsHold,
  sessionsHoldState,
} from './support/hold-writes';
import { delayWorkerReplies, runUntil, runUntilMyTurn } from './support/paused-clock';
import { SCREEN_LIST } from './support/screen-list';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';
import { armWriteFault, installWriteFaults } from './support/write-faults';

// TASK-13.11: every screen, dialog and state passes axe (no serious or critical violation) and the play-money
// check in Chromium and WebKit, on the CSP-free 4173 build (D-1). See docs/ui/accessibility.md.

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];
const SESSION_ID = 'e'.repeat(32);
const STARTED = new Date('2026-11-23T10:00:00Z');
const FIRST_USE = 'No sessions yet — start a new game to begin training.';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const enabledActions = (page: Page) =>
  page.locator('[aria-label="Your actions"] button:not(:disabled)');
const fixture = (body: string) =>
  `<html lang="en"><head><title>Fixture</title></head><body><main><h1>Fixture</h1>${body}</main></body></html>`;

/** The A-6 seed of TASK-3.11 (copied from e2e/play-money.spec.ts, locked): the user on $4 in the big blind of
 *  hand 13, so hand 13 busts the user under the pinned words. */
function seededSession(): SessionRecord {
  const seated = seatSession(DEFAULT_SESSION_CONFIG);
  const table: TableState = {
    ...seated,
    stacks: seated.stacks.map((s) => (s.seat === 5 ? { seat: 5, stack: 4 } : s)),
    button: 3,
    handNumber: 13,
  };
  return sessionRecord(table, { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED });
}

/** Init script (copied from e2e/splash.spec.ts, locked): each advice worker runs a blob script that throws on
 *  load; its `error` event is not re-reported to `window`. */
function installUnloadableStrategy(): void {
  const failing = URL.createObjectURL(
    new Blob(["throw new Error('Injected strategy data failure');"], { type: 'text/javascript' }),
  );
  const RealWorker = window.Worker;
  class UnloadableWorker extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      const advice = String(url).includes('advice.worker');
      super(advice ? failing : url, options);
      if (advice) this.addEventListener('error', (event) => event.preventDefault());
    }
  }
  window.Worker = UnloadableWorker;
}

/** Init script (copied from e2e/migration-failure.spec.ts, locked): every cursor update throws, so step 5→6
 *  fails on the legacy hand. */
function breakCursorUpdate(): void {
  IDBCursor.prototype.update = () => {
    throw new Error('Injected migration failure');
  };
}

/** Runs in the page (copied from e2e/migration-failure.spec.ts, locked): creates tlh-trainer at version 5 as
 *  the v5 app did and adds `records` to its hands. */
function seedV5(records: unknown[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 5);
    open.onupgradeneeded = () => {
      const db = open.result;
      db.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      db.createObjectStore('sessions', { keyPath: 'sessionId' });
      db.createObjectStore('reports', { keyPath: 'sessionId' });
      db.createObjectStore('settings').put(
        {
          defaultSpeed: 'rapid',
          autoOpenReview: true,
          showOpponentStyles: true,
          fourColourDeck: false,
          botBanter: true,
        },
        'settings',
      );
      db.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('hands', 'readwrite');
      for (const record of records) transaction.objectStore('hands').add(record);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Copied from e2e/migration-failure.spec.ts (locked): one session's 3 hand records; hand 2 has no decisions
 *  (a pre-TASK-3.12 hand). */
function threeHands(): [object, Record<string, unknown>, object] {
  const records = statRecords(
    [
      {
        sessionId: 'd'.repeat(32),
        startedAt: new Date('2026-10-01T00:00:00Z'),
        hands: 3,
        ended: false,
      },
    ],
    mixedGrades,
  ).records;
  const [first, second, third] = records as [object, object, object];
  const legacy: Record<string, unknown> = { ...second };
  delete legacy.decisions;
  return [first, legacy, third];
}

/** Runs in the page: stores an app version older than the build's, so Home shows the update notice (A-2). */
function storeOldAppVersion(): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('meta', 'readwrite');
      transaction.objectStore('meta').put({ version: '0.0.1' }, 'appVersion');
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

test('splash while loading and after a load error', async ({ page, browser }) => {
  await page.addInitScript(delayWorkerReplies, 10_000);
  await page.goto('/');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await checkState(page, 'splash:loading', 'real');
  await expect(page.getByRole('progressbar')).toHaveCount(1);

  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: page.viewportSize(),
  });
  try {
    const failed = await context.newPage();
    await failed.addInitScript(installUnloadableStrategy);
    await failed.goto(`${ORIGIN}/`);
    await expect(failed.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
    await checkState(failed, 'splash:load-error', 'real');
  } finally {
    await context.close();
  }
});

test('Home on first use and with the update notice', async ({ page }) => {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(page.getByText(FIRST_USE, { exact: true })).toBeVisible();
  await checkState(page, 'home:first-use', 'real');

  await page.evaluate(storeOldAppVersion);
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('Updated to version 1.2.0');
  await checkState(page, 'home:update-notice', 'real');
});

test('migration error screen', async ({ page }) => {
  const blank = `${ORIGIN}/a11y-sweep-seed`;
  await page.route(blank, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }),
  );
  await page.goto(blank);
  await page.evaluate(seedV5, threeHands());
  await page.addInitScript(breakCursorUpdate);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Your data could not be updated', exact: true }),
  ).toBeVisible();
  await checkState(page, 'migration-error', 'real');
});

test('every screen and dialog of a session', async ({ page }) => {
  test.setTimeout(120_000);
  const states: string[] = [];
  const check = async (state: string, clock: SweepClock = 'paused') => {
    await checkState(page, state, clock);
    states.push(state);
  };
  const reviewPanel = page.getByRole('complementary', { name: 'Hand #14 review' });
  const errorHeading = page.getByRole('heading', { level: 1, name: ERROR_HEADING });

  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(installWriteFaults);
  await page.addInitScript(installFaults);
  await page.addInitScript(holdSessionsWrite);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [seededSession()]);
  await page.reload();
  await expect(resumeButton(page).locator('.menu-subtitle')).toHaveText(
    'Cash · 6 players · $4/$8 · 12 hands · paused',
  );
  await check('home:resume');

  await page.getByRole('button', { name: /^Statistics/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeVisible();
  await check('statistics');
  await page.getByRole('button', { name: '← Home' }).click();

  await page.getByRole('button', { name: /^Settings/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await check('settings');
  await page.getByRole('button', { name: 'Reset all data…', exact: true }).click();
  const resetDialog = page.getByRole('dialog', { name: 'Delete all your data?' });
  await expect(resetDialog).toBeVisible();
  await check('reset-data-dialog');
  await resetDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(resetDialog).toBeHidden();
  await page.getByRole('button', { name: '← Home' }).click();

  await page.getByRole('button', { name: /^New game/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await check('game-config:cash');
  await page.getByRole('radio', { name: 'Sit-and-go' }).check();
  await check('game-config:sit-and-go');
  await page.getByRole('radio', { name: 'Cash game' }).check();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  const endDialog = page.getByRole('dialog', { name: 'End your paused session?' });
  await expect(endDialog).toBeVisible();
  await check('end-session-dialog');
  await endDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: '← Home' }).click();

  await resumeButton(page).click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #13');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settingsDialog = page.getByRole('dialog', { name: 'Settings' });
  await expect(settingsDialog).toBeVisible();
  await check('settings-dialog');
  await settingsDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(settingsDialog).toBeHidden();

  await armWriteFault(page, 'hands', 1);
  await runUntil(page, async () => (await handOver(page).count()) > 0, {
    label: 'hand 13 has no result',
  });
  const saveFailed = page.getByRole('dialog', { name: SAVE_FAILED_HEADING });
  await expect(saveFailed).toBeVisible();
  await check('save-failed-dialog');
  await saveFailed.getByRole('button', { name: 'Retry', exact: true }).click();
  const bust = page.getByRole('dialog', { name: 'Out of chips' });
  await expect(bust).toBeVisible();
  await check('bust-dialog');
  await bust.getByRole('button', { name: 'Rebuy' }).click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #14');

  await runUntilMyTurn(page);
  await check('table:my-turn');
  await page.getByRole('button', { name: 'Hint', exact: true }).click();
  await expect(page.locator('#hint-card [data-part="hint-action"]')).toHaveText(/^Recommended: \S/);
  await check('table:hint');
  await page.getByRole('button', { name: 'Leave table' }).click();
  const leaveDialog = page.getByRole('dialog', { name: 'Leave now? Your hand will be folded.' });
  await expect(leaveDialog).toBeVisible();
  await check('leave-dialog');
  await leaveDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(leaveDialog).toBeHidden();

  await playToResult(page, 14, () => page.clock.runFor(50), { play: 'call' });
  await expect(reviewPanel).toBeVisible();
  await check('table:review-open');
  await page.getByRole('button', { name: 'Close review' }).click();
  await expect(reviewPanel).toHaveCount(0);
  await check('table:review-closed');

  await armSessionsHold(page, ['hands', 'reports', 'sessions']);
  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect.poll(() => sessionsHoldState(page)).toBe('held');
  await expect(page.locator('main[aria-busy="true"]')).toBeVisible();
  await check('ending');
  await releaseSessionsHold(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Session report' })).toBeVisible();
  await check('session-report');
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(page.getByRole('region', { name: 'Last session' })).toBeVisible();
  await check('home:snapshot');

  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toHaveText(/Hand #1$/);
  await armFault(page, 'illegal-bot');
  await runUntil(
    page,
    async () => {
      if ((await errorHeading.count()) > 0) return true;
      if ((await enabledActions(page).count()) > 0) {
        const texts = await enabledActions(page).allTextContents();
        await enabledActions(page)
          .filter({ hasText: texts.includes('Fold') ? 'Fold' : 'Check' })
          .first()
          .click();
      }
      return false;
    },
    { label: 'error screen not shown' },
  );
  await check('unexpected-error');

  expect(sweptScreenIds(states)).toEqual(SCREEN_LIST.map((e) => e.id));
});

test('Hand Review with a bluff label', async ({ page }) => {
  const scenes = await buildTableScenes();
  await openTableScene(page, scenes, 'review-bluff');
  await expect(
    page.getByText('Ben bluffed the river with a missed flush draw.', { exact: true }),
  ).toBeVisible();
  await checkState(page, 'table:review-bluff-label', 'real');
});

test('Hand Review with an air bluff label', async ({ page }) => {
  const scenes = await buildTableScenes();
  await openTableScene(page, scenes, 'review-air-bluff');
  await expect(
    page.getByText('Ben bluffed the flop with queen high.', { exact: true }),
  ).toBeVisible();
  await checkState(page, 'table:review-air-bluff-label', 'real');
});

test('Hand Review with a bluff-catching tip', async ({ page }) => {
  const tipText =
    "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 " +
    'pays if Ben is bluffing at least 14.3% of the time (1 in 7).';
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  const scenes = await buildTableScenes();
  await openTableScene(page, scenes, 'review-bluff-check');
  await expect(page.locator('li[data-street="river"] [data-part="bluff-check"]')).toHaveText(
    tipText,
  );
  await expect(page.locator('[data-part="bluff-check"]')).toHaveCount(1);
  const layout = await page
    .getByRole('complementary', { name: 'Hand #1 review' })
    .evaluate((aside) => ({
      next: aside
        .querySelector('li[data-street="river"] [data-part="explanation"]')
        ?.nextElementSibling?.getAttribute('data-part'),
      overflow: aside.scrollWidth - aside.clientWidth,
    }));
  expect(layout).toEqual({ next: 'bluff-check', overflow: 0 });
  expect(requests.filter((url) => /^https?:/.test(url))).toEqual([]);
  await checkState(page, 'table:review-bluff-check', 'real');
});

test('a fixture screen with an unlabelled button fails naming the screen and the rule', async ({
  page,
}) => {
  await page.setContent(fixture('<button type="button"></button>'));
  await expect(checkState(page, 'fixture-unlabelled-button', 'real')).rejects.toHaveProperty(
    'message',
    'Accessibility check failed on fixture-unlabelled-button:\naxe: 1 serious/critical violation(s)\n' +
      '- button-name (critical): Buttons must have discernible text — button',
  );
  await page.setContent(fixture('<button type="button">Deal next hand</button>'));
  await checkState(page, 'fixture-labelled-button', 'real');
});

test('a fixture screen with a Deposit button fails the play-money check naming the screen', async ({
  page,
}) => {
  await page.setContent(fixture('<button type="button">Deposit</button>'));
  await expect(checkState(page, 'fixture-deposit', 'real')).rejects.toHaveProperty(
    'message',
    'Play-money check failed on fixture-deposit: "Deposit"',
  );
});
