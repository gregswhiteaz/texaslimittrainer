import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { handOver, header, storedRecords, storedSessions } from './support/hand-records';
import { runUntil, runUntilMyTurn } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-2.11: Game Config's Speed choice starts at the Settings default speed and reaches the table
// (REQ-011, REQ-012.3). Pace is metered on a paused clock (A-4); the real-time runs stay opt-in elsewhere.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const USER_SEAT = '5';
const METERED_BOT_ACTIONS = 10;
/** REQ-011.2: each Realistic bot waits 0.8–3.0 s before its action shows. */
const MIN_GAP_MS = 800;
const MAX_GAP_MS = 3000;
/** Fake ms allowed for the deal and for a bot step's 0 ms request timer (TASK-3.13 / TASK-3.18 A-5). */
const FAKE_STEP_CAP_MS = 100;
/** A-6: below the 800 ms minimum of one Realistic wait. */
const LEAVE_CAP_MS = 700;
const DEFAULTS = {
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
};

type Json = Record<string, unknown>;

declare global {
  interface Window {
    __workerPosts: number;
    __botPosts: number;
    __workerReplies: number;
  }
}

/** Init script (copied from e2e/realistic-pace.spec.ts): counts advice requests and replies. */
function countWorker(): void {
  window.__workerPosts = 0;
  window.__botPosts = 0;
  window.__workerReplies = 0;
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
    const kind = (args[0] as { kind?: unknown } | null)?.kind;
    if (kind !== undefined) window.__workerPosts += 1;
    if (kind === 'bot') window.__botPosts += 1;
    Reflect.apply(post, this, args);
  } as typeof post;
  const RealWorker = window.Worker;
  class CountingWorker extends RealWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener('message', (event) => {
        if ((event.data as { ok?: unknown } | null)?.ok !== undefined) window.__workerReplies += 1;
      });
    }
  }
  window.Worker = CountingWorker;
}

/** Runs in the page: replaces the settings record (out-of-line key 'settings') in tlh-trainer v5. */
function storeSettings(record: Json): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 5);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('settings', 'readwrite');
      transaction.objectStore('settings').put(record, 'settings');
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const newGame = (page: Page) => page.getByRole('button', { name: /^New game/ });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const configHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'New game' });
const speedGroup = (page: Page) => page.getByRole('radiogroup', { name: 'Speed' });
const speed = (page: Page, name: string) =>
  speedGroup(page).getByRole('radio', { name, exact: true });
const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
const enabledActions = (page: Page) =>
  page.locator('[aria-label="Your actions"] button:not(:disabled)');
const dealNextButton = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });
const leaveDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Leave now? Your hand will be folded.' });
const endDialog = (page: Page) => page.getByRole('dialog', { name: 'End your paused session?' });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const userAction = (page: Page) => page.locator('li[data-user] [data-part="action"]');
const counters = (page: Page) =>
  page.evaluate(() => ({
    posts: window.__workerPosts,
    botPosts: window.__botPosts,
    replies: window.__workerReplies,
  }));

async function actionCount(page: Page): Promise<number> {
  return Number(await tableSection(page).getAttribute('data-action-count'));
}

/** The seat marked "To act" ('' if none). */
async function toActSeat(page: Page): Promise<string> {
  const seat = tableSection(page).locator('li[data-seat]').filter({ hasText: 'To act' });
  return (await seat.count()) > 0 ? ((await seat.first().getAttribute('data-seat')) ?? '') : '';
}

/** Fake timers that only advance through clock.runFor; pinned replay words and worker counters. */
async function installPausedTable(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(countWorker);
}

async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** From a loaded app: stores the settings with `defaultSpeed` and reloads. */
async function reloadWithSettings(page: Page, defaultSpeed: string): Promise<void> {
  await page.evaluate(storeSettings, { ...DEFAULTS, defaultSpeed });
  await page.reload();
  await expect(homeHeading(page)).toBeVisible();
}

async function openGameConfig(page: Page): Promise<void> {
  await newGame(page).click();
  await expect(configHeading(page)).toBeVisible();
}

/** Start game, then waits for the stored session of the new table; returns its config.speed. */
async function startAndStoredSpeed(page: Page): Promise<unknown> {
  const before = new Set((await storedSessions(page)).map((s) => s.sessionId));
  await button(page, 'Start game').click();
  await tableSection(page).or(endDialog(page)).first().waitFor();
  if (await endDialog(page).isVisible()) {
    await endDialog(page).getByRole('button', { name: 'End session and start' }).click();
  }
  await expect(tableSection(page)).toBeVisible();
  let fresh: Json | undefined;
  await expect
    .poll(async () => {
      fresh = (await storedSessions(page)).find((s) => !before.has(s.sessionId));
      return fresh !== undefined;
    })
    .toBe(true);
  return (fresh?.config as Json | undefined)?.speed;
}

async function homeThenNewGame(page: Page): Promise<void> {
  await button(page, 'Home').click();
  await expect(homeHeading(page)).toBeVisible();
  await openGameConfig(page);
}

/** Steps the paused clock 1 ms at a time, at most `cap` ms, until `done`; returns the fake ms used. */
async function stepUntil(page: Page, done: () => Promise<boolean>, cap: number): Promise<number> {
  for (let fake = 0; ; fake += 1) {
    if (await done()) return fake;
    if (fake >= cap) throw new Error(`not reached after ${cap} ms of fake time`);
    await page.clock.runFor(1);
  }
}

/** Clicks `name` and waits until the click has been applied. */
async function clickAction(page: Page, name: string | RegExp): Promise<void> {
  const before = await actionCount(page);
  await yourActions(page)
    .getByRole('button', { name, exact: typeof name === 'string' })
    .click();
  await expect.poll(() => actionCount(page)).toBeGreaterThan(before);
}

async function checkOrCall(page: Page): Promise<void> {
  const texts = await yourActions(page).getByRole('button').allTextContents();
  await clickAction(page, texts.includes('Check') ? 'Check' : /^Call (all-in )?\$\d+$/);
}

/**
 * Realistic meter (copied from e2e/realistic-pace.spec.ts): the bot's request goes out within
 * FAKE_STEP_CAP_MS, its action has not shown after 799 fake ms (reply already in) and has shown by 3000.
 */
async function meterRealisticBotAction(page: Page, label: string): Promise<void> {
  const before = await actionCount(page);
  const { botPosts } = await counters(page);
  const elapsed = await stepUntil(
    page,
    async () => (await counters(page)).botPosts > botPosts,
    FAKE_STEP_CAP_MS,
  );
  await expect
    .poll(async () => {
      const c = await counters(page);
      return c.replies >= c.posts;
    })
    .toBe(true);
  await page.clock.runFor(MIN_GAP_MS - 1 - elapsed);
  await page.waitForTimeout(100);
  expect(await actionCount(page), `${label}: shown before ${MIN_GAP_MS} ms`).toBe(before);
  await page.clock.runFor(MAX_GAP_MS - (MIN_GAP_MS - 1));
  await expect
    .poll(() => actionCount(page), {
      message: `${label}: not shown by ${MAX_GAP_MS} ms`,
      timeout: 5000,
    })
    .toBeGreaterThan(before);
}

/**
 * Rapid meter (copied from e2e/rapid-pace.spec.ts): advances fake time 1 ms at a time until the pending bot
 * action shows, never once its request has been posted; fails past FAKE_STEP_CAP_MS.
 */
async function meterRapidBotAction(page: Page, label: string): Promise<void> {
  const before = await actionCount(page);
  const { botPosts } = await counters(page);
  for (let fake = 0; ; fake += 1) {
    if ((await actionCount(page)) > before) return;
    if ((await counters(page)).botPosts > botPosts) {
      await expect
        .poll(() => actionCount(page), { message: `${label}: not shown`, timeout: 10_000 })
        .toBeGreaterThan(before);
      return;
    }
    expect(fake, `${label}: not shown after ${FAKE_STEP_CAP_MS} fake ms`).toBeLessThan(
      FAKE_STEP_CAP_MS,
    );
    await page.clock.runFor(1);
  }
}

/** From hand `n`'s result to hand n + 1's first seat to act (clicking Deal next hand when shown). */
async function toNextHand(page: Page, n: number): Promise<void> {
  const next = header(page).filter({ hasText: new RegExp(`Hand #${n + 1}$`) });
  await runUntil(page, async () => (await dealNextButton(page).or(next).count()) > 0, {
    label: `hand ${n + 1} not reached`,
  });
  if ((await dealNextButton(page).count()) > 0) await dealNextButton(page).click();
  await expect(next).toBeVisible();
  await stepUntil(page, async () => (await toActSeat(page)) !== '', FAKE_STEP_CAP_MS);
}

/** Plays check/call and meters each bot action until METERED_BOT_ACTIONS are metered. */
async function meterFirstBotActions(
  page: Page,
  meter: (page: Page, label: string) => Promise<void>,
): Promise<void> {
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await stepUntil(page, async () => (await toActSeat(page)) !== '', FAKE_STEP_CAP_MS);
  let hand = 1;
  let metered = 0;
  for (let guard = 0; metered < METERED_BOT_ACTIONS && guard < 200; guard++) {
    if ((await handOver(page).count()) > 0) {
      await toNextHand(page, hand);
      hand += 1;
      continue;
    }
    const seat = await toActSeat(page);
    if (seat === USER_SEAT) {
      await expect(enabledActions(page).first()).toBeVisible();
      await checkOrCall(page);
      continue;
    }
    expect(seat, 'a bot is to act').not.toBe('');
    metered += 1;
    await meter(page, `bot action ${metered} (seat ${seat}, hand ${hand})`);
  }
  expect(metered).toBe(METERED_BOT_ACTIONS);
}

test('a fresh install offers rapid and realistic with rapid selected', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await launch(page);
  await openGameConfig(page);

  await expect(speedGroup(page)).toHaveCount(1);
  await expect(speedGroup(page).getByRole('radio')).toHaveCount(2);
  expect(
    await speedGroup(page)
      .getByRole('radio')
      .evaluateAll((els) => els.map((e) => e.getAttribute('value'))),
  ).toEqual(['rapid', 'realistic']);
  await expect(speed(page, 'Rapid')).toBeChecked();
  await expect(speed(page, 'Realistic')).not.toBeChecked();
  await expectNoSeriousAxeViolations(page);

  await speed(page, 'Realistic').click();
  await expect(speed(page, 'Realistic')).toBeChecked();
  await expect(speed(page, 'Rapid')).not.toBeChecked();
  await speed(page, 'Rapid').click();
  await expect(speed(page, 'Rapid')).toBeChecked();

  await speed(page, 'Rapid').focus();
  await page.keyboard.press('ArrowRight');
  await expect(speed(page, 'Realistic')).toBeChecked();
  await expect(speed(page, 'Realistic')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(speed(page, 'Rapid')).toBeChecked();
  await expect(speed(page, 'Realistic')).not.toBeChecked();

  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);
});

test("game config selects the settings default speed, not the last session's speed", async ({
  page,
}) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await launch(page);
  await reloadWithSettings(page, 'realistic');
  await openGameConfig(page);
  await expect(speed(page, 'Realistic')).toBeChecked();
  await speed(page, 'Rapid').check();
  expect(await startAndStoredSpeed(page)).toBe('rapid');

  await homeThenNewGame(page);
  await expect(speed(page, 'Realistic')).toBeChecked();
  await expect(speed(page, 'Rapid')).not.toBeChecked();
  await page.reload();
  await expect(homeHeading(page)).toBeVisible();
  await openGameConfig(page);
  await expect(speed(page, 'Realistic')).toBeChecked();

  await button(page, 'Cancel').click();
  await reloadWithSettings(page, 'rapid');
  await openGameConfig(page);
  await expect(speed(page, 'Rapid')).toBeChecked();
  await speed(page, 'Realistic').check();
  expect(await startAndStoredSpeed(page)).toBe('realistic');

  await homeThenNewGame(page);
  await expect(speed(page, 'Rapid')).toBeChecked();
  await expect(speed(page, 'Realistic')).not.toBeChecked();
});

test('realistic chosen on game config makes each of the first 10 bot actions wait 0.8 to 3.0 s', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await installPausedTable(page);
  await launch(page);
  await openGameConfig(page);
  await speed(page, 'Realistic').check();
  expect(await startAndStoredSpeed(page)).toBe('realistic');
  await meterFirstBotActions(page, meterRealisticBotAction);
});

test('rapid chosen on game config shows each of the first 10 bot actions within 300 ms', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await installPausedTable(page);
  await launch(page);
  await reloadWithSettings(page, 'realistic');
  await openGameConfig(page);
  await expect(speed(page, 'Realistic')).toBeChecked();
  await speed(page, 'Rapid').check();
  expect(await startAndStoredSpeed(page)).toBe('rapid');
  await meterFirstBotActions(page, meterRapidBotAction);
});

test('a session started without touching speed plays at the settings default speed', async ({
  page,
}) => {
  await installPausedTable(page);
  await launch(page);
  await reloadWithSettings(page, 'realistic');
  await openGameConfig(page);
  expect(await startAndStoredSpeed(page)).toBe('realistic');

  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await stepUntil(page, async () => (await toActSeat(page)) !== '', FAKE_STEP_CAP_MS);
  for (let guard = 0; (await toActSeat(page)) === USER_SEAT && guard < 10; guard++) {
    await expect(enabledActions(page).first()).toBeVisible();
    await checkOrCall(page);
  }
  await meterRealisticBotAction(page, 'first bot action');
});

test('leaving at realistic speed lets the bots finish the hand with no delay', async ({ page }) => {
  await installPausedTable(page);
  await launch(page);
  await openGameConfig(page);
  await speed(page, 'Realistic').check();
  expect(await startAndStoredSpeed(page)).toBe('realistic');
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');

  await button(page, 'Leave table').click();
  await expect(leaveDialog(page)).toBeVisible();
  await leaveDialog(page).getByRole('button', { name: 'Confirm' }).click();
  await expect(userAction(page)).toHaveText('Folded');
  await runUntil(page, async () => reportHeading(page).isVisible(), {
    maxFakeMs: LEAVE_CAP_MS,
    label: `no Session report within ${LEAVE_CAP_MS} fake ms`,
  });

  let record: Json | undefined;
  await expect
    .poll(async () => {
      record = (await storedRecords(page)).find((r) => r.handNumber === 1);
      return record !== undefined;
    })
    .toBe(true);
  expect(record?.forcedFold).toBe(true);
  const actions = (record?.actions ?? []) as { seat: number; type: string }[];
  const fold = actions.findIndex((a) => a.seat === 5 && a.type === 'fold');
  expect(fold).toBeGreaterThanOrEqual(0);
  expect(actions.slice(fold + 1).some((a) => a.seat !== 5)).toBe(true);
});

test('an invalid stored default speed selects rapid', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await launch(page);
  await reloadWithSettings(page, 'slow');
  await openGameConfig(page);
  await expect(speed(page, 'Rapid')).toBeChecked();
  await expect(speed(page, 'Realistic')).not.toBeChecked();
  expect(errors.some((text) => text.includes('Settings could not be read'))).toBe(true);
});
