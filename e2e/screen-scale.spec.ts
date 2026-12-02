import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import type { SessionRecord } from '../src/table/session-record';
import { reportView, sessionReport, type SessionReport } from '../src/table/session-report';
import { BOT_DECISION_LIMIT_MS, cellQuotas } from '../tests/support/bot-speed';
import { blockingTasks, HINT_CARD_LIMIT_MS } from '../tests/support/hint-speed';
import {
  REVIEW_PANEL_LIMIT_MS,
  REVIEW_SAMPLES,
  reviewQuotas,
  type RequestStamp,
} from '../tests/support/review-speed';
import {
  longFrames,
  SCALE_SAMPLES,
  scaleReport,
  scaleReports,
  SCREEN_SCALE_HANDS_PER_SESSION,
  SCREEN_SCALE_SESSIONS,
  screenScaleLayout,
  slowScale,
  uncontendedBots,
} from '../tests/support/screen-scale';
import {
  scalePoolKey,
  scalePools,
  scaleSessionRecord,
  type ScalePools,
  type ScaleSession,
} from '../tests/support/statistics-speed';
import {
  header,
  headerHand,
  playToResult,
  seedScaleHands,
  seedStoredReports,
  seedStoredSessions,
  storedReports,
} from './support/hand-records';
import { recordNetwork } from './support/offline';
import { installPausedClock, runUntil } from './support/paused-clock';
import { handCounter, handsEnded, playReviewedHand, playTurn } from './support/scale-play';
import {
  buildHintSpeedHarness,
  buildReviewSpeedHarness,
  openHintSpeedHarness,
  openReviewSpeedHarness,
  stubReplayWords,
  type HintSpeedSample,
  type ReviewSpeedHand,
} from './support/table-harness-bundle';

// TASK-13.10 (REQ-053.1, REQ-055.1/.2/.3/.6): with 100,000 stored hands over 500 sessions, every screen opens and
// the hint card, review panel, bot decisions and frames stay within their limits. The 1,000-hand wiring walk runs
// on every push; the 100,000-hand checks are opt-in: npm run e2e:slow. See docs/storage/hand-records.md.

declare global {
  interface Window {
    __tlhSplashSeen?: boolean;
    __tlhFrames: number[];
    __tlhLongTasks: { start: number; duration: number }[];
  }
}

const SKIP_SLOW = process.env.TLH_SLOW_TESTS !== '1';
const SLOW_REASON = 'timing check: run npm run e2e:slow';
const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];
const WALK_HAND_CAP = 20;
const HINT_HAND_CAP = 80;
const REVIEW_HAND_CAP = 150;
const MAX_ENTRIES = 8;

interface AdviceSpan {
  start: number;
  end: number;
}

let pools: ScalePools | null = null;
/** The hand pools the seed is cloned from, built once per Playwright worker. */
function scaleHandPools(): ScalePools {
  pools ??= scalePools();
  return pools;
}

let hintCode: Promise<string> | null = null;
let reviewCode: Promise<string> | null = null;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const reviewPanel = (page: Page) => page.locator('aside.review-panel');
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const fakeSlice = (page: Page) => () => page.clock.runFor(50);

/** Init script: sets window.__tlhSplashSeen once main.splash-screen is in the document. */
function watchSplash(): void {
  window.__tlhSplashSeen = false;
  const seen = (): boolean => {
    if (document.querySelector('main.splash-screen') === null) return false;
    window.__tlhSplashSeen = true;
    observer.disconnect();
    return true;
  };
  const observer = new MutationObserver(seen);
  observer.observe(document, { childList: true, subtree: true });
}

/** Init script: every requestAnimationFrame timestamp in window.__tlhFrames and, where supported, every long task
 *  in window.__tlhLongTasks (A-5). */
function watchFrames(): void {
  const frames: number[] = [];
  window.__tlhFrames = frames;
  window.__tlhLongTasks = [];
  const tick = (at: number): void => {
    frames.push(at);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__tlhLongTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ type: 'longtask', buffered: true });
  }
}

/** Runs in the page: a read-only lookup in tlh-trainer (v6) that never scans a whole store: the record count of
 *  `store`, its value at `key`, or (`session`) the hands of session `key` by a key-range read. */
function readStore({
  store,
  read,
  key = '',
}: {
  store: string;
  read: 'count' | 'get' | 'session';
  key?: string;
}): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const objects = db.transaction(store, 'readonly').objectStore(store);
      const request =
        read === 'count'
          ? objects.count()
          : read === 'get'
            ? objects.get(key)
            : objects.getAll(IDBKeyRange.bound([key, 1], [key, Infinity]));
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

const countStore = (page: Page, store: string): Promise<number> =>
  page.evaluate(readStore, { store, read: 'count' as const }) as Promise<number>;

const storedByKey = (page: Page, store: string, key: string): Promise<unknown> =>
  page.evaluate(readStore, { store, read: 'get' as const, key });

const sessionHands = (page: Page, sessionId: string): Promise<HandRecord[]> =>
  page.evaluate(readStore, { store: 'hands', read: 'session' as const, key: sessionId }) as Promise<
    HandRecord[]
  >;

/** Seeds screenScaleLayout(handsPerSession) with its sessions, hands and reports on a page at `/` whose menu has
 *  settled; returns the seeded reports. */
async function seedScale(page: Page, handsPerSession: number): Promise<SessionReport[]> {
  const layout = screenScaleLayout(handsPerSession);
  const handPools = scaleHandPools();
  const reports = scaleReports(layout, handPools);
  await page.evaluate(seedStoredSessions, layout.map(scaleSessionRecord));
  await page.evaluate(seedScaleHands, {
    pools: handPools as Record<string, unknown[]>,
    sessions: layout.map((s) => ({
      sessionId: s.sessionId,
      startedAt: s.startedAt.getTime(),
      hands: s.hands,
      pool: scalePoolKey(s),
    })),
  });
  await page.evaluate(seedStoredReports, reports);
  expect(await countStore(page, 'hands')).toBe(SCREEN_SCALE_SESSIONS * handsPerSession);
  expect(await countStore(page, 'sessions')).toBe(SCREEN_SCALE_SESSIONS);
  expect(await countStore(page, 'reports')).toBe(SCREEN_SCALE_SESSIONS - 1);
  return reports;
}

/** SPEC-01/02: seeds, then walks Splash → Home → Game Config → Home → Table → Hand Review → Session Report. */
async function walk(page: Page, handsPerSession: number): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`);
  });
  const network = recordNetwork(page);
  await page.addInitScript(watchSplash);
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await expect(menu(page)).toHaveAttribute('data-paused', 'none');
  const seeded = await seedScale(page, handsPerSession);
  const pausedId = (screenScaleLayout(handsPerSession).at(-1) as ScaleSession).sessionId;

  await page.reload();
  await expect(menu(page)).toHaveAttribute('data-paused', 'shown');
  expect(await page.evaluate(() => window.__tlhSplashSeen)).toBe(true);

  await page.getByRole('button', { name: /^New game/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: '← Home' }).click();
  await expect(menu(page)).toHaveAttribute('data-paused', 'shown');

  await page.getByRole('button', { name: /^Resume session/ }).click();
  const first = handsPerSession + 1;
  await expect(header(page)).toHaveText(`Cash · 6 players · $4/$8 · Hand #${first}`);
  let reviewed = false;
  for (let hand = first; hand < first + WALK_HAND_CAP && !reviewed; hand++) {
    await playToResult(page, hand, fakeSlice(page), { play: 'call' });
    reviewed = await runUntil(
      page,
      async () =>
        (await reviewPanel(page).isVisible())
          ? 'panel'
          : (await headerHand(page)) !== hand
            ? 'next'
            : null,
      { label: `hand ${hand}: no review panel and no next hand` },
    ).then((outcome) => outcome === 'panel');
  }
  expect(reviewed, `a review panel within ${WALK_HAND_CAP} hands`).toBe(true);

  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect.poll(() => countStore(page, 'reports')).toBe(SCREEN_SCALE_SESSIONS);
  const ended = (await storedByKey(page, 'sessions', pausedId)) as SessionRecord;
  const stored = (await storedByKey(page, 'reports', pausedId)) as SessionReport;
  expect(stored.handsPlayed).toBe(ended.handsPlayed);
  expect(ended.handsPlayed).toBeGreaterThanOrEqual(first);
  const hands = await sessionHands(page, pausedId);
  expect(hands).toHaveLength(ended.handsPlayed);
  for (const record of hands) expect(record.sessionId).toBe(pausedId);
  expect(stored).toEqual(sessionReport(ended, new Date(ended.endedAt as string), hands));
  const view = reportView(stored);
  await expect(page.locator('.report-header-line')).toHaveText(view.header);
  await expect(page.locator('.report-kpi dd')).toHaveText(view.tiles.map((t) => t.value));
  expect((await storedReports(page)).slice(0, seeded.length)).toEqual(seeded);

  expect(errors).toEqual([]);
  expect(network.requests.length).toBeGreaterThan(0);
  for (const request of network.requests) {
    expect(new URL(request.url()).origin, request.url()).toBe(ORIGIN);
  }
}

/** A context page at `/` holding the 100,000-hand seed; closed before the timing pages open. */
async function seedContext(context: BrowserContext): Promise<void> {
  const page = await context.newPage();
  await page.goto('/');
  await expect(menu(page)).toHaveAttribute('data-paused', 'none');
  await seedScale(page, SCREEN_SCALE_HANDS_PER_SESSION);
  await page.close();
}

/** The frames and long tasks recorded on `page`, checked against `windows` (A-5); logs the longest frame gap that
 *  overlaps a window. */
async function frameFailures(
  page: Page,
  windows: readonly AdviceSpan[],
  label: string,
): Promise<string[]> {
  const { frames, longTasks } = await page.evaluate(() => ({
    frames: window.__tlhFrames,
    longTasks: window.__tlhLongTasks,
  }));
  expect(frames.length).toBeGreaterThan(0);
  const gaps = frames
    .slice(1)
    .map((b, k) => ({ a: frames[k] as number, b }))
    .filter(({ a, b }) => windows.some((w) => a < w.end && b > w.start))
    .map(({ a, b }) => b - a);
  const longest = gaps.reduce((max, gap) => Math.max(max, gap), 0);
  console.log(`${label}: longest frame gap in advice windows ${longest.toFixed(1)} ms`);
  return [...longFrames(frames, windows), ...blockingTasks(longTasks, windows)];
}

async function expectLongTasksObserved(page: Page, browserName: string): Promise<void> {
  if (browserName !== 'chromium') return;
  expect(await page.evaluate(() => PerformanceObserver.supportedEntryTypes)).toContain('longtask');
}

test('with 500 stored sessions every screen opens and the new report holds only its session', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await walk(page, 2);
});

test('with 100,000 stored hands every screen opens and the new report holds only its session', async ({
  page,
}) => {
  test.skip(SKIP_SLOW, SLOW_REASON);
  test.setTimeout(2_400_000);
  await walk(page, SCREEN_SCALE_HANDS_PER_SESSION);
});

test('with 100,000 stored hands 200 hint cards show within 1.0 s at the 95th percentile with no frame over 100 ms', async ({
  context,
  browserName,
}) => {
  test.skip(SKIP_SLOW, SLOW_REASON);
  test.setTimeout(2_400_000);
  await seedContext(context);
  hintCode ??= buildHintSpeedHarness();
  const code = await hintCode;

  const samples: HintSpeedSample[] = [];
  const requests: string[] = [];
  const failures: string[] = [];
  const sizes = [...new Set(cellQuotas().map((c) => c.size))];
  for (const size of sizes) {
    const quotas = cellQuotas().filter((c) => c.size === size);
    const counts = new Map<string, number>(quotas.map((c) => [c.street, 0]));
    const short = () => quotas.filter((c) => (counts.get(c.street) ?? 0) < c.quota);
    const page = await context.newPage();
    page.on('request', (request) => requests.push(request.url()));
    await page.addInitScript(watchFrames);
    await openHintSpeedHarness(page, code, size);
    await expectLongTasksObserved(page, browserName);
    const sized: HintSpeedSample[] = [];
    const countHand = handCounter();
    while (short().length > 0) {
      const turn = await playTurn(page, (street) => short().some((c) => c.street === street));
      if (turn === 'rebuy') continue;
      if (countHand(turn) > HINT_HAND_CAP) {
        const cell = short()[0] as (typeof quotas)[number];
        throw new Error(
          `${size} players: only ${counts.get(cell.street)} of ${cell.quota} ${cell.street} hints after ${HINT_HAND_CAP} hands`,
        );
      }
      if (turn.hint !== null) {
        counts.set(turn.street, (counts.get(turn.street) ?? 0) + 1);
        sized.push(turn.hint.sample);
      }
    }
    const windows = sized.map((s) => ({ start: s.clickAt, end: s.paintedAt as number }));
    failures.push(
      ...(await frameFailures(page, windows, `Hint run (${browserName}, ${size} players)`)),
    );
    samples.push(...sized);
    await page.close();
  }

  expect(samples).toHaveLength(SCALE_SAMPLES);
  for (const { size, street, quota } of cellQuotas()) {
    const inCell = samples.filter((s) => s.players === size && s.street === street);
    expect(inCell, `${size}/${street} hints`).toHaveLength(quota);
  }
  for (const s of samples) expect(s.paintedAt).not.toBeNull();
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);

  const label = `Hint card (${browserName}, 100,000 hands)`;
  const times = samples.map((s) => (s.paintedAt as number) - s.clickAt);
  console.log(scaleReport(label, times, HINT_CARD_LIMIT_MS));
  if (failures.length > 0) console.log(failures.join('\n'));
  expect(slowScale(label, times, HINT_CARD_LIMIT_MS)).toEqual([]);
  expect(failures).toEqual([]);

  const check = await context.newPage();
  await check.goto('/');
  await expect(menu(check)).not.toHaveAttribute('data-paused', 'loading');
  expect(await countStore(check, 'hands')).toBeGreaterThan(
    SCREEN_SCALE_SESSIONS * SCREEN_SCALE_HANDS_PER_SESSION,
  );
  await check.close();
});

test('with 100,000 stored hands 200 review panels show within 1.0 s and 200 bot decisions take at most 100 ms at the 95th percentile with no frame over 100 ms', async ({
  context,
  browserName,
}) => {
  test.skip(SKIP_SLOW, SLOW_REASON);
  test.setTimeout(2_400_000);
  await seedContext(context);
  reviewCode ??= buildReviewSpeedHarness();
  const code = await reviewCode;

  const samples: { hand: ReviewSpeedHand; entries: number }[] = [];
  const bots: RequestStamp[] = [];
  const requests: string[] = [];
  const failures: string[] = [];
  for (const { size, quota } of reviewQuotas()) {
    const page = await context.newPage();
    page.on('request', (request) => requests.push(request.url()));
    await page.addInitScript(watchFrames);
    await openReviewSpeedHarness(page, code, size);
    await expectLongTasksObserved(page, browserName);
    let taken = 0;
    while (taken < quota) {
      if ((await handsEnded(page)) >= REVIEW_HAND_CAP) {
        throw new Error(
          `${size} players: only ${taken} of ${quota} reviewed hands after ${REVIEW_HAND_CAP} hands`,
        );
      }
      const sample = await playReviewedHand(page, 1 + (taken % MAX_ENTRIES));
      if (sample.entries >= 1 && sample.entries <= MAX_ENTRIES) {
        samples.push(sample);
        taken += 1;
      }
    }
    const stamps = await page.evaluate(() => window.__tlhReviewSpeed.requests);
    const uncontended = uncontendedBots(stamps);
    expect(uncontended.length, `${size} players: uncontended bot requests`).toBeGreaterThanOrEqual(
      quota,
    );
    bots.push(...uncontended.slice(0, quota));
    const windows = stamps.map((r) => ({ start: r.postAt, end: r.replyAt ?? Infinity }));
    failures.push(
      ...(await frameFailures(page, windows, `Review run (${browserName}, ${size} players)`)),
    );
    await page.close();
  }

  expect(samples).toHaveLength(REVIEW_SAMPLES);
  for (const { size, quota } of reviewQuotas()) {
    expect(
      samples.filter((s) => s.hand.players === size),
      `${size}-player hands`,
    ).toHaveLength(quota);
  }
  expect(samples.filter((s) => s.entries === 1).length, 'hands with 1 decision').toBeGreaterThan(0);
  expect(
    samples.filter((s) => s.entries >= 5).length,
    'hands with 5 or more decisions',
  ).toBeGreaterThan(0);
  expect(bots).toHaveLength(SCALE_SAMPLES);
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(ORIGIN);

  const reviewLabel = `Review panel (${browserName}, 100,000 hands)`;
  const reviewTimes = samples.map((s) => (s.hand.paintedAt as number) - s.hand.endAt);
  const botLabel = `Bot decision (${browserName}, 100,000 hands)`;
  const botTimes = bots.map((r) => (r.replyAt as number) - r.postAt);
  console.log(scaleReport(reviewLabel, reviewTimes, REVIEW_PANEL_LIMIT_MS));
  console.log(scaleReport(botLabel, botTimes, BOT_DECISION_LIMIT_MS));
  if (failures.length > 0) console.log(failures.join('\n'));
  expect(slowScale(reviewLabel, reviewTimes, REVIEW_PANEL_LIMIT_MS)).toEqual([]);
  expect(slowScale(botLabel, botTimes, BOT_DECISION_LIMIT_MS)).toEqual([]);
  expect(failures).toEqual([]);

  const check = await context.newPage();
  await check.goto('/');
  await expect(menu(check)).not.toHaveAttribute('data-paused', 'loading');
  expect(await countStore(check, 'hands')).toBeGreaterThan(
    SCREEN_SCALE_SESSIONS * SCREEN_SCALE_HANDS_PER_SESSION,
  );
  await check.close();
});
