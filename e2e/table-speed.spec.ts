import { expect, test, type Page } from '@playwright/test';
import { handOver, header, storedSessions } from './support/hand-records';
import { axeWithPausedClock, runUntil, runUntilMyTurn } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-3.15: the Table's Speed control changes the session's speed from the next bot action on, and the
// session saved after the hand holds it (REQ-011.3). Pace is metered on a paused clock (spec §9).

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const USER_SEAT = '5';
/** REQ-011.2: each Realistic bot waits 0.8–3.0 s before its action shows. */
const MIN_GAP_MS = 800;
const MAX_GAP_MS = 3000;
/** Fake ms allowed for the deal and for a bot step's 0 ms request timer (TASK-3.13 / TASK-3.18 A-5). */
const FAKE_STEP_CAP_MS = 100;

type Json = Record<string, unknown>;

declare global {
  interface Window {
    __workerPosts: number;
    __botPosts: number;
    __workerReplies: number;
  }
}

/** Init script (copied from e2e/speed-choice.spec.ts): counts advice requests and replies. */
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

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const newGame = (page: Page) => page.getByRole('button', { name: /^New game/ });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const configHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'New game' });
const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
/** Game Config's Speed radio, or the Table's once the table shows (one Speed group per screen). */
const speed = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Speed' }).getByRole('radio', { name, exact: true });
const tableSpeed = (page: Page, name: string) =>
  page
    .locator('.table-header')
    .getByRole('radiogroup', { name: 'Speed' })
    .getByRole('radio', { name, exact: true });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
const enabledActions = (page: Page) =>
  page.locator('[aria-label="Your actions"] button:not(:disabled)');
const dealNextButton = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });
const counters = (page: Page) =>
  page.evaluate(() => ({
    posts: window.__workerPosts,
    botPosts: window.__botPosts,
    replies: window.__workerReplies,
  }));

async function actionCount(page: Page): Promise<number> {
  return Number(await tableSection(page).getAttribute('data-action-count'));
}

/** The seat marked "To act" ('' if none). Copied from e2e/speed-choice.spec.ts. */
async function toActSeat(page: Page): Promise<string> {
  const seat = tableSection(page).locator('li[data-seat]').filter({ hasText: 'To act' });
  return (await seat.count()) > 0 ? ((await seat.first().getAttribute('data-seat')) ?? '') : '';
}

/** Fake timers that only advance through clock.runFor; pinned replay words and worker counters. Copied
 *  from e2e/speed-choice.spec.ts. */
async function installPausedTable(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(countWorker);
}

/** From a fresh install (Settings default Rapid): Game Config at `choice`, Start game; returns the new
 *  session's start record once stored. */
async function startAt(page: Page, choice: 'Rapid' | 'Realistic'): Promise<Json> {
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await newGame(page).click();
  await expect(configHeading(page)).toBeVisible();
  await speed(page, choice).check();
  await button(page, 'Start game').click();
  await expect(tableSection(page)).toBeVisible();
  let start: Json | undefined;
  await expect
    .poll(async () => {
      start = (await storedSessions(page))[0];
      return start !== undefined;
    })
    .toBe(true);
  return start as Json;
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

/** Realistic meter (copied from e2e/speed-choice.spec.ts). */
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

/** Rapid meter (copied from e2e/speed-choice.spec.ts). */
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

/** From hand `n`'s result to hand n + 1's first seat to act (copied from e2e/speed-choice.spec.ts). */
async function toNextHand(page: Page, n: number): Promise<void> {
  const next = header(page).filter({ hasText: new RegExp(`Hand #${n + 1}$`) });
  await runUntil(page, async () => (await dealNextButton(page).or(next).count()) > 0, {
    label: `hand ${n + 1} not reached`,
  });
  if ((await dealNextButton(page).count()) > 0) await dealNextButton(page).click();
  await expect(next).toBeVisible();
  await stepUntil(page, async () => (await toActSeat(page)) !== '', FAKE_STEP_CAP_MS);
}

/** Plays check/call and meters each of the next `count` bot actions, crossing hand ends. */
async function meterNextBotActions(
  page: Page,
  count: number,
  meter: (page: Page, label: string) => Promise<void>,
): Promise<void> {
  let hand = 1;
  let metered = 0;
  for (let guard = 0; metered < count && guard < 200; guard++) {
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
  expect(metered).toBe(count);
}

/** Game Config at Rapid, hand 1 at the user's turn, then Realistic checked on the table. */
async function switchToRealisticOnMyTurn(page: Page): Promise<Json> {
  const start = await startAt(page, 'Rapid');
  expect((start.config as Json).speed).toBe('rapid');
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await expect(tableSpeed(page, 'Rapid')).toBeChecked();
  await expect(tableSpeed(page, 'Realistic')).not.toBeChecked();
  await tableSpeed(page, 'Realistic').check();
  await expect(tableSpeed(page, 'Realistic')).toBeChecked();
  await expect(tableSpeed(page, 'Rapid')).not.toBeChecked();
  return start;
}

test('switching to realistic on the table makes the next bot actions wait 0.8 to 3.0 s', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedTable(page);
  await switchToRealisticOnMyTurn(page);
  await axeWithPausedClock(page);
  await checkOrCall(page);
  await meterNextBotActions(page, 3, meterRealisticBotAction);

  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);
});

test('switching to rapid on the table shows the next bot actions within 300 ms', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await installPausedTable(page);
  const start = await startAt(page, 'Realistic');
  expect((start.config as Json).speed).toBe('realistic');
  await runUntilMyTurn(page);
  await expect(tableSpeed(page, 'Realistic')).toBeChecked();

  await checkOrCall(page);
  const seat = await toActSeat(page);
  expect(seat, 'a bot is to act after the user').not.toBe('');
  expect(seat).not.toBe(USER_SEAT);
  // No fake time has passed: the bot's Realistic wait is pending when Rapid is checked (A-1).
  await tableSpeed(page, 'Rapid').check();
  await expect(tableSpeed(page, 'Rapid')).toBeChecked();
  await meterRapidBotAction(page, 'the pending bot action');
  await meterNextBotActions(page, 5, meterRapidBotAction);
});

test('the session saved after the hand holds the speed chosen on the table', async ({ page }) => {
  test.setTimeout(120_000);
  await installPausedTable(page);
  const start = await switchToRealisticOnMyTurn(page);
  expect(start.handsPlayed).toBe(0);
  await checkOrCall(page);
  await runUntil(
    page,
    async () => {
      if ((await handOver(page).count()) > 0) return true;
      if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
      return false;
    },
    { label: 'hand 1 not over' },
  );

  let session: Json | undefined;
  await expect
    .poll(async () => {
      session = (await storedSessions(page)).find(
        (s) => s.sessionId === start.sessionId && s.handsPlayed === 1,
      );
      return session !== undefined;
    })
    .toBe(true);
  expect((session?.config as Json).speed).toBe('realistic');
});
