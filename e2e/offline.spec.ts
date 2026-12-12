import { expect, test, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import type { SessionRecord } from '../src/table/session-record';
import type { SessionReport } from '../src/table/session-report';
import {
  handOver,
  header,
  storedRecords,
  storedReports,
  storedSessions,
} from './support/hand-records';
import {
  recordNetwork,
  relaunchOffline,
  waitForServiceWorkerControl,
  type NetworkLog,
} from './support/offline';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';
import { checkOrCall, clickAction, enabledActions } from './support/table-locators';

// TASK-13.4: after one online visit the service worker serves the whole app offline (REQ-065.1).

const ORIGIN = 'http://localhost:4173';
/** TASK-3.1's pinned replay code words; the user acts in hand 1 (A-8). */
const WORDS = [0x9e3779b9, 1, 2, 3];
const HANDS = 20;
const SPLASH_ERROR = 'TLH Trainer could not load its rules engine and strategy charts.';

const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const hintToggle = (page: Page) => page.locator('button.hint-toggle');
const hintPart = (page: Page, part: string) => page.locator(`#hint-card [data-part="${part}"]`);
const boardCards = (page: Page) =>
  page.getByRole('group', { name: 'Board' }).locator('svg[data-card]');
const reviewPanel = (page: Page, hand: number) =>
  page.getByRole('complementary', { name: `Hand #${hand} review` });
const dealNext = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });

/** One online visit at `/` until Home shows and the service worker controls the page; then closes it. */
async function visitOnline(page: Page, worker: boolean): Promise<void> {
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  if (worker) {
    expect(await waitForServiceWorkerControl(page)).toEqual({
      scriptURL: `${ORIGIN}/sw.js`,
      state: 'activated',
    });
  }
  await page.close();
}

/** Opens the hint at the user's turn and waits for a ready card; true if it showed postflop equity. */
async function readyHint(page: Page): Promise<boolean> {
  await hintToggle(page).click();
  await expect(hintPart(page, 'hint-action')).toHaveText(/^Recommended: \S/);
  if ((await boardCards(page).count()) === 0) return false;
  await expect(hintPart(page, 'hint-equity')).toHaveText(/^Equity \d/);
  return true;
}

/** Folds when it can, else checks or calls; waits until the click has been applied. True if it folded. */
async function foldOrCheck(page: Page): Promise<boolean> {
  if ((await enabledActions(page).allTextContents()).includes('Fold')) {
    await clickAction(page, 'Fold');
    return true;
  }
  await checkOrCall(page);
  return false;
}

interface PlayedHand {
  /** The user made at least one decision. */
  readonly acted: boolean;
  /** A hint showed postflop equity. */
  readonly equity: boolean;
  /** The hand opens a review: any decision other than a lone preflop fold (REQ-043.12). */
  readonly reviewed: boolean;
}

/**
 * Plays hand `hand` to its result: Hint at the user's first decision (every decision in hand 1), then
 * `play`.
 */
async function playHand(page: Page, hand: number, play: 'call' | 'fold'): Promise<PlayedHand> {
  let decisions = 0;
  let lonePreflopFold = false;
  let equity = false;
  await runUntil(
    page,
    async () => {
      if ((await handOver(page).count()) > 0) return true;
      if ((await enabledActions(page).count()) === 0) return false;
      if (decisions === 0 || play === 'call') equity = (await readyHint(page)) || equity;
      const preflop = (await boardCards(page).count()) === 0;
      decisions += 1;
      if (play === 'call') await checkOrCall(page);
      else lonePreflopFold = (await foldOrCheck(page)) && preflop && decisions === 1;
      return false;
    },
    { label: `hand ${hand} has no result`, maxRealMs: 30_000 },
  );
  return { acted: decisions > 0, equity, reviewed: decisions > 0 && !lonePreflopFold };
}

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' });

  test('after one online visit the app relaunches offline to the splash and Home', async ({
    context,
    page,
  }) => {
    await visitOnline(page, true);
    const offline = await relaunchOffline(context, installPausedClock);
    await expect(homeHeading(offline)).toBeVisible();
    expect(await offline.evaluate(() => navigator.onLine)).toBe(false);
    await expect(offline.getByText(SPLASH_ERROR)).toHaveCount(0);
    await axeWithPausedClock(offline);
  });

  test('offline, a 20-hand cash session with hints and reviews ends in a saved Session Report', async ({
    context,
    page,
  }) => {
    await visitOnline(page, true);
    let network: NetworkLog | undefined;
    const offline = await relaunchOffline(context, async (relaunched) => {
      network = recordNetwork(relaunched);
      await installPausedClock(relaunched);
      await relaunched.addInitScript(stubReplayWords, WORDS);
      await relaunched.addInitScript(stubSeatingWords, [0, 0]);
    });
    await expect(homeHeading(offline)).toBeVisible();

    await offline.getByRole('button', { name: /^New game/ }).click();
    await expect(offline.getByRole('heading', { name: 'New game' })).toBeVisible();
    await offline.getByRole('button', { name: 'Start game' }).click();
    await expect(header(offline)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');

    const first = await playHand(offline, 1, 'call');
    expect(first).toEqual({ acted: true, equity: true, reviewed: true });
    const panel = reviewPanel(offline, 1);
    await expect(panel).toBeVisible();
    expect(await panel.locator('[data-part="grade"]').count()).toBeGreaterThanOrEqual(1);
    await expect(panel.locator('[data-part="equity"]').first()).toHaveText(/^Equity \d/);
    await dealNext(offline).click();

    for (let hand = 2; hand <= HANDS; hand++) {
      await expect(header(offline)).toHaveText(`Cash · 6 players · $4/$8 · Hand #${hand}`);
      const played = await playHand(offline, hand, 'fold');
      if (played.reviewed) await expect(reviewPanel(offline, hand)).toBeVisible();
      else if (!played.acted) await expect(dealNext(offline)).toHaveCount(0);
      if (hand === HANDS) break;
      // A held review waits for Deal next hand; otherwise the next hand deals by itself.
      await runUntil(
        offline,
        async () => {
          if ((await dealNext(offline).count()) > 0) await dealNext(offline).click();
          return (await header(offline).textContent())?.endsWith(`#${hand + 1}`) ?? false;
        },
        { label: `hand ${hand + 1} not dealt` },
      );
    }

    await offline.getByRole('button', { name: 'Leave table' }).click();
    await expect(offline.getByRole('heading', { level: 1, name: 'Session report' })).toBeVisible();
    await offline.clock.runFor(5000);
    expect(await storedReports(offline)).toHaveLength(1);
    const [report] = (await storedReports(offline)) as unknown as [SessionReport];
    const [session] = (await storedSessions(offline)) as unknown as [SessionRecord];
    expect(session.handsPlayed).toBe(HANDS);
    const records = (await storedRecords(offline)) as unknown as HandRecord[];
    expect(records.map((r) => r.handNumber).sort((a, b) => a - b)).toEqual(
      Array.from({ length: HANDS }, (_, i) => i + 1),
    );
    const hints = report.hints as NonNullable<SessionReport['hints']>;
    expect(hints.hinted).toBeGreaterThanOrEqual(1);
    expect(hints.hinted).toBeLessThanOrEqual(hints.decisions);

    if (network === undefined) throw new Error('network log not attached');
    expect(network.failed).toEqual([]);
    expect(network.requests.length).toBeGreaterThan(0);
    for (const request of network.requests) {
      expect(new URL(request.url()).origin, request.url()).toBe(ORIGIN);
      const response = network.responses.get(request);
      expect(response, request.url()).toBeDefined();
      expect(response?.fromServiceWorker(), request.url()).toBe(true);
    }
  });
});

test('without the service worker the offline relaunch fails', async ({ context, page }) => {
  await visitOnline(page, false);
  const relaunched = await relaunchOffline(context).catch(() => null);
  const home =
    relaunched !== null &&
    (await homeHeading(relaunched)
      .waitFor({ state: 'visible', timeout: 5000 })
      .then(
        () => true,
        () => false,
      ));
  expect(home).toBe(false);
});
