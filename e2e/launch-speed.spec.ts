import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import {
  LAUNCH_LIMIT_MS,
  LAUNCH_SAMPLES,
  launchReport,
  slowLaunches,
} from '../tests/support/launch-speed';
import {
  scalePoolKey,
  scalePools,
  scaleSessionRecord,
  statsScaleLayout,
  type ScaleSession,
} from '../tests/support/statistics-speed';
import {
  seedScaleHands,
  seedStoredSessions,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { recordNetwork, waitForServiceWorkerControl } from './support/offline';

// TASK-13.9 (REQ-055.4, REQ-053.1): a repeat launch of the production build (CSP, 4174), served from the service
// worker's cache, reaches an interactive Home within 3.0 s at the 95th percentile over 200 launches, with an empty
// store and with 100,000 stored hands. Opt-in timing checks: npm run e2e:slow. See docs/ui/splash.md.

declare global {
  interface Window {
    __tlhHomeInteractive?: Promise<number>;
    __tlhLaunchController?: string | null;
  }
}

const SLOW = process.env.TLH_SLOW_TESTS !== '1';
const SLOW_REASON = 'timing check: run npm run e2e:slow';
const ORIGIN = 'http://localhost:4174';
const SW_URL = `${ORIGIN}/sw.js`;

test.use({ serviceWorkers: 'allow', baseURL: ORIGIN });

/** Init script: records in window.__tlhLaunchController the service worker controlling the document at document
 *  start (before the app can register or claim), and resolves window.__tlhHomeInteractive with performance.now() (ms
 *  since navigation start) at the first DOM mutation or animation frame where the main menu exists and its
 *  paused-session read has settled (A-2). */
function watchHomeInteractive(): void {
  window.__tlhLaunchController = navigator.serviceWorker.controller?.scriptURL ?? null;
  window.__tlhHomeInteractive = new Promise((resolve) => {
    let done = false;
    const settled = (): boolean => {
      const menu = document.querySelector('nav[aria-label="Main menu"]');
      return menu !== null && menu.getAttribute('data-paused') !== 'loading';
    };
    const check = (): void => {
      if (done || !settled()) return;
      done = true;
      observer.disconnect();
      resolve(performance.now());
    };
    const observer = new MutationObserver(check);
    const frame = (): void => {
      check();
      if (!done) requestAnimationFrame(frame);
    };
    observer.observe(document, { childList: true, subtree: true, attributes: true });
    requestAnimationFrame(frame);
  });
}

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });

/** Opens `/` once, waits until sw.js is active and controlling and Home has settled; the caller closes the page. */
async function firstVisit(context: BrowserContext): Promise<Page> {
  await context.addInitScript(watchHomeInteractive);
  const page = await context.newPage();
  await page.goto('/');
  expect(await waitForServiceWorkerControl(page)).toEqual({
    scriptURL: SW_URL,
    state: 'activated',
  });
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  return page;
}

/** Launches `/` in a new page and returns the ms from navigation start to Home interactive (A-1, A-2). Fails if the
 *  launch is not served by sw.js (D-3) or Home does not settle with `paused`. Every request goes into `origins`. */
async function timedLaunch(
  context: BrowserContext,
  paused: 'none' | 'shown',
  origins: string[],
): Promise<number> {
  const page = await context.newPage();
  const network = recordNetwork(page);
  const response = await page.goto('/');
  expect(response?.fromServiceWorker()).toBe(true);
  expect(await page.evaluate(() => window.__tlhLaunchController)).toBe(SW_URL);
  await expect(menu(page)).toHaveAttribute('data-paused', paused);
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(SW_URL);
  const time = await page.evaluate(() => window.__tlhHomeInteractive as Promise<number>);
  await page.close();
  origins.push(...network.requests.map((request) => new URL(request.url()).origin));
  return time;
}

/** The A-5 seed (TASK-11.12's 400 × 250 layout) with a paused last session. That layout makes the last session a
 *  sit-and-go with a finishing position, which Home ends instead of offering to resume, so here it is a cash
 *  session (qa.md Q-1). */
function launchScaleLayout(): ScaleSession[] {
  return statsScaleLayout().map((s): ScaleSession =>
    s.ended || s.gameType === 'cash'
      ? s
      : {
          sessionId: s.sessionId,
          startedAt: s.startedAt,
          hands: s.hands,
          ended: s.ended,
          players: s.players,
          gameType: 'cash',
          lineUp: 'Mixed',
        },
  );
}

/** Runs in the page: the number of records in tlh-trainer/hands (v6). */
function countHands(): Promise<number> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction('hands', 'readonly').objectStore('hands').count();
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

async function timedLaunches(
  context: BrowserContext,
  label: string,
  paused: 'none' | 'shown',
): Promise<void> {
  const origins: string[] = [];
  const times: number[] = [];
  for (let i = 0; i < LAUNCH_SAMPLES; i++) times.push(await timedLaunch(context, paused, origins));
  const sorted = [...times].sort((a, b) => a - b);
  console.log(launchReport(label, times, LAUNCH_LIMIT_MS));
  console.log(
    `Repeat launch (${label}): median ${(sorted[LAUNCH_SAMPLES / 2 - 1] as number).toFixed(2)} ms, min ${(sorted[0] as number).toFixed(2)} ms, max ${(sorted.at(-1) as number).toFixed(2)} ms`,
  );
  expect(origins).toEqual(origins.map(() => ORIGIN));
  expect(slowLaunches(label, times, LAUNCH_LIMIT_MS)).toEqual([]);
}

test('a repeat launch is served by the service worker and records its time to Home', async ({
  context,
}) => {
  await (await firstVisit(context)).close();
  const origins: string[] = [];
  const time = await timedLaunch(context, 'none', origins);
  expect(Number.isFinite(time) && time > 0).toBe(true);
  expect(origins.length).toBeGreaterThan(0);
  expect(origins).toEqual(origins.map(() => ORIGIN));
});

test('200 repeat launches reach Home within 3.0 s at the 95th percentile', async ({
  context,
  browserName,
}) => {
  test.skip(SLOW, SLOW_REASON);
  test.setTimeout(600_000);
  await (await firstVisit(context)).close();
  await timedLaunches(context, `${browserName}, empty store`, 'none');
});

test('100,000 stored hands still reach Home within 3.0 s at the 95th percentile over 200 launches', async ({
  context,
  browserName,
}) => {
  test.skip(SLOW, SLOW_REASON);
  test.setTimeout(600_000);
  const page = await firstVisit(context);
  const layout = launchScaleLayout();
  const pools: Record<string, readonly HandRecord[]> = { ...scalePools() };
  await page.evaluate(seedStoredSessions, layout.map(scaleSessionRecord));
  await page.evaluate(seedScaleHands, {
    pools: pools as Record<string, unknown[]>,
    sessions: layout.map((s) => ({
      sessionId: s.sessionId,
      startedAt: s.startedAt.getTime(),
      hands: s.hands,
      pool: scalePoolKey(s),
    })),
  });
  expect(await page.evaluate(countHands)).toBe(100_000);
  const sessions = await storedSessions(page);
  expect(sessions.filter((session) => session.endedAt === undefined)).toHaveLength(1);
  await page.close();
  await timedLaunches(context, `${browserName}, 100,000 hands`, 'shown');
  // The timed launches only read: the store is as seeded.
  const check = await context.newPage();
  await check.goto('/');
  await expect(menu(check)).toHaveAttribute('data-paused', 'shown');
  expect(await check.evaluate(countHands)).toBe(100_000);
  expect(await storedSessions(check)).toEqual(sessions);
  expect(await storedReports(check)).toEqual([]);
  await check.close();
});
