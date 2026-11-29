import { expect, test, type Page } from '@playwright/test';
import { axeWithPausedClock } from './support/paused-clock';
import { buildRealisticHarness, openRealisticHarness } from './support/table-harness-bundle';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const USER_SEAT = '5';
/** REQ-011.2: each Realistic bot waits 0.8–3.0 s before its action shows. */
const MIN_GAP_MS = 800;
const MAX_GAP_MS = 3000;
/** A-5: fake ms allowed for the deal and for the bot step's 0 ms request timer. */
const FAKE_STEP_CAP_MS = 100;
/** REQ-024.4: the user's bar enables at most this long after the bot action before it (real time). */
const USER_BAR_MS = 100;
const SLOW_BOT_ACTIONS = 200;
const SLOW = process.env.TLH_SLOW_TESTS !== '1';
const SLOW_REASON = 'timing check: run npm run e2e:slow';
const CHROMIUM_REASON = 'timing measured in Chromium (A-6)';

interface CountChange {
  count: number;
  /** The seat marked "To act" just before the change ('' if none). */
  toAct: string;
  at: number;
}
interface RealisticPaceRecord {
  changes: CountChange[];
  headers: { text: string; at: number }[];
  /** Each time the first enabled Your actions button appears. */
  barEnabled: { at: number }[];
}
interface BotGap {
  hand: number;
  seat: string;
  ms: number;
  /** Index of the action's change in RealisticPaceRecord.changes. */
  index: number;
}

declare global {
  interface Window {
    __realisticPace: RealisticPaceRecord;
    __workerPosts: number;
    __botPosts: number;
    __workerReplies: number;
  }
}

/** Init script (copied from e2e/rapid-pace.spec.ts): every data-action-count and header change, plus each
 *  time the Your actions bar gets an enabled button. */
function recordPace(): void {
  const record: RealisticPaceRecord = { changes: [], headers: [], barEnabled: [] };
  window.__realisticPace = record;
  let lastCount: string | null = null;
  let lastToAct = '';
  let header: string | null = null;
  let barOn = false;
  new MutationObserver(() => {
    const now = performance.now();
    const text = document.querySelector('.table-header-line')?.textContent ?? null;
    if (text !== null && text !== header) record.headers.push({ text, at: now });
    header = text;
    const section = document.querySelector('section[aria-label="Table"]');
    if (!section) return;
    const count = section.getAttribute('data-action-count');
    if (count !== lastCount) {
      lastCount = count;
      record.changes.push({ count: Number(count), toAct: lastToAct, at: now });
      lastToAct =
        [...section.querySelectorAll('li[data-seat]')]
          .find((li) => li.textContent?.includes('To act'))
          ?.getAttribute('data-seat') ?? '';
    }
    const enabled =
      document.querySelector('[aria-label="Your actions"] button:not(:disabled)') !== null;
    if (enabled && !barOn) record.barEnabled.push({ at: now });
    barOn = enabled;
  }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
}

/**
 * Init script: counts advice requests posted to a Worker (__workerPosts; __botPosts for bot decisions) and
 * advice replies received (__workerReplies). Other worker traffic, such as axe's timer worker, is ignored.
 */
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

/**
 * Bot actions (copied from e2e/rapid-pace.spec.ts): a count increase whose previous change is in the same
 * hand and left a bot to act. A deal (count drops, or rises from 0) starts a new hand.
 */
function botGaps(changes: readonly CountChange[]): BotGap[] {
  const gaps: BotGap[] = [];
  let hand = 0;
  changes.forEach((change, i) => {
    const previous = changes[i - 1];
    if (previous === undefined) return;
    if (previous.count === 0 || change.count < previous.count) {
      hand += 1;
      return;
    }
    if (change.count > previous.count && change.toAct !== '' && change.toAct !== USER_SEAT) {
      gaps.push({ hand, seat: change.toAct, ms: change.at - previous.at, index: i });
    }
  });
  return gaps;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] ?? 0)
    : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
const enabledActions = (page: Page) =>
  page.locator('[aria-label="Your actions"] button:not(:disabled)');
const handOver = (page: Page) => page.getByRole('status').filter({ hasText: 'Hand over' });
const header = (page: Page) => page.locator('.table-header-line');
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

/** Fake timers that only advance through clock.runFor. */
async function installPausedClock(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

/** Steps the paused clock 1 ms at a time, at most `cap` ms, until `done`; returns the fake ms used. */
async function stepUntil(page: Page, done: () => Promise<boolean>, cap: number): Promise<number> {
  for (let fake = 0; ; fake += 1) {
    if (await done()) return fake;
    if (fake >= cap) throw new Error(`not reached after ${cap} ms of fake time`);
    await page.clock.runFor(1);
  }
}

/**
 * Paused-clock meter (§5) for the pending bot action, from the previous change: the decision request
 * goes out within FAKE_STEP_CAP_MS, the action has not shown after 799 fake ms (with the reply already in)
 * and has shown by 3000.
 */
async function meterBotAction(page: Page, label: string): Promise<void> {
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

test("each realistic bot action shows after 0.8 s and by 3.0 s of a paused clock and the user's bar enables at once", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.addInitScript(countWorker);
  await openRealisticHarness(page, await buildRealisticHarness(), WORDS, 'six-max');
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await stepUntil(page, async () => (await actionCount(page)) > 0, FAKE_STEP_CAP_MS);

  let botActions = 0;
  let userTurnsAfterBot = 0;
  let afterBot = false;
  let scanned = false;
  for (let guard = 0; guard < 100; guard++) {
    if ((await handOver(page).count()) > 0) break;
    const seat = await toActSeat(page);
    if (seat === USER_SEAT) {
      if (afterBot) {
        // REQ-024.4: no fake time is advanced here.
        await expect.poll(() => enabledActions(page).count(), { timeout: 2000 }).toBeGreaterThan(0);
        userTurnsAfterBot += 1;
      }
      if (!scanned) {
        await expect(enabledActions(page).first()).toBeVisible();
        await axeWithPausedClock(page);
        scanned = true;
      }
      await checkOrCall(page);
      afterBot = false;
      continue;
    }
    expect(seat, 'a bot is to act').not.toBe('');
    botActions += 1;
    await meterBotAction(page, `bot action ${botActions} (seat ${seat}, hand 1)`);
    afterBot = true;
  }

  await expect(handOver(page)).toBeVisible();
  expect(botActions).toBeGreaterThanOrEqual(5);
  expect(userTurnsAfterBot).toBeGreaterThanOrEqual(1);
  expect(scanned).toBe(true);
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);
});

test("with every other player all-in the user's bar enables with no bot delay", async ({
  page,
}) => {
  await installPausedClock(page);
  await openRealisticHarness(page, await buildRealisticHarness(), WORDS, 'heads-up-all-in');
  await tableSection(page).waitFor();
  const call = yourActions(page).getByRole('button', { name: 'Call $2', exact: true });
  await stepUntil(
    page,
    async () => (await call.count()) > 0 && (await call.isEnabled()),
    FAKE_STEP_CAP_MS,
  );
  const ava = tableSection(page).locator('li[data-seat="1"]');
  await expect(ava).toContainText('Big blind $4');
  await expect(ava.locator('[data-part="stack"]')).toHaveText('$0');

  await call.click();
  await stepUntil(page, async () => (await handOver(page).count()) > 0, FAKE_STEP_CAP_MS);
  await expect(handOver(page)).toBeVisible();
});

test("200 realistic bot actions in real time wait 0.8 to 3.0 s and the user's bar enables within 100 ms", async ({
  page,
  browserName,
}) => {
  test.skip(SLOW, SLOW_REASON);
  test.skip(browserName !== 'chromium', CHROMIUM_REASON);
  test.setTimeout(15 * 60_000);
  await page.addInitScript(recordPace);
  await openRealisticHarness(page, await buildRealisticHarness(), WORDS, 'six-max');
  await expect(header(page)).toHaveText(/Hand #1$/);

  const rebuyButton = page.getByRole('button', { name: 'Rebuy', exact: true });
  const changes = () => page.evaluate(() => window.__realisticPace.changes);
  for (let n = 1; botGaps(await changes()).length < SLOW_BOT_ACTIONS; n++) {
    for (;;) {
      await enabledActions(page).or(handOver(page)).first().waitFor({ timeout: 30_000 });
      if ((await handOver(page).count()) > 0) break;
      await checkOrCall(page);
    }
    const next = header(page).filter({ hasText: new RegExp(`Hand #${n + 1}$`) });
    await rebuyButton.or(next).first().waitFor({ timeout: 10_000 });
    if (await rebuyButton.isVisible()) await rebuyButton.click();
    await next.waitFor({ timeout: 10_000 });
  }

  const record = await page.evaluate(() => window.__realisticPace);
  const gaps = botGaps(record.changes);
  const ms = gaps.map((g) => g.ms);
  test.info().annotations.push({
    type: 'bot-action-gaps',
    description: JSON.stringify({
      samples: ms.length,
      min: Math.min(...ms),
      max: Math.max(...ms),
      median: median(ms),
    }),
  });
  expect(gaps.length).toBeGreaterThanOrEqual(SLOW_BOT_ACTIONS);
  gaps.forEach((gap, i) => {
    const label = `bot action ${i + 1} (seat ${gap.seat}, hand ${gap.hand}): ${gap.ms.toFixed(1)} ms`;
    expect(gap.ms, label).toBeGreaterThanOrEqual(MIN_GAP_MS);
    expect(gap.ms, label).toBeLessThanOrEqual(MAX_GAP_MS);
  });
  expect(new Set(ms).size).toBeGreaterThan(1);
  expect(Math.min(...ms)).toBeLessThan(1200);
  expect(Math.max(...ms)).toBeGreaterThan(2600);

  let userTurns = 0;
  for (const gap of gaps) {
    const action = record.changes[gap.index];
    const following = record.changes[gap.index + 1];
    if (action === undefined || following?.toAct !== USER_SEAT) continue;
    userTurns += 1;
    const bar = record.barEnabled.find((b) => b.at >= action.at && b.at <= following.at);
    expect(bar, `user turn after bot action at ${action.at.toFixed(1)}`).toBeDefined();
    expect((bar?.at ?? Infinity) - action.at).toBeLessThanOrEqual(USER_BAR_MS);
  }
  expect(userTurns).toBeGreaterThan(0);
});
