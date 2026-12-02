import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { SessionRecord } from '../src/table/session-record';
import { readPrecacheList } from '../tools/pwa/precache-plugin';
import {
  header,
  playToResult,
  readAllStores,
  storedRecords,
  storedSessions,
} from './support/hand-records';
import {
  recordNetwork,
  relaunchOffline,
  waitForServiceWorkerControl,
  type NetworkLog,
} from './support/offline';
import { expectNoSeriousAxeViolations } from './support/axe';
import { installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';

// TASK-13.8 (REQ-065.2, REQ-065.3): a new version downloads in the background and waits; the running app stays
// on its version until it is closed, and the next launch runs the new version and says so once. Build N
// (1.0.0) and N+1 (1.0.1) are served at one origin by tools/e2e/update-server.ts: 4175 for chromium, 4176
// for webkit, each switched by POST /__e2e/deploy (A-7). Every file is served with a one-year max-age (AC#8).

declare global {
  interface Window {
    __tlhLaunchMark?: boolean;
    __tlhController?: ServiceWorker | null;
    __tlhAppVersionRead?: boolean;
  }
}

/** Init script: sets window.__tlhAppVersionRead once a get('appVersion') on any object store succeeds. */
function watchAppVersionRead(): void {
  const get = IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get = function (this: IDBObjectStore, query: IDBValidKey | IDBKeyRange) {
    const request = get.call(this, query);
    if (query === 'appVersion') {
      request.addEventListener('success', () => {
        window.__tlhAppVersionRead = true;
      });
    }
    return request;
  };
}

/** Runs in the page: resolves after two animation frames. */
const afterTwoFrames = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

const PORTS: Readonly<Record<string, number>> = { chromium: 4175, webkit: 4176 };
const DIST = (build: 'n' | 'n1', file: string) =>
  fileURLToPath(new URL(`../dist-update/${build}/${file}`, import.meta.url));
/** TASK-3.1's pinned replay code words. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const HANDS = 11;
const NOTICE = 'Updated to version 1.0.1';
const NEWER_HEADING = 'A newer version of TLH Trainer is needed';

const precacheVersion = (build: 'n' | 'n1'): string => {
  const match = /const PRECACHE_VERSION = "([0-9a-f]+)";/.exec(
    readFileSync(DIST(build, 'sw.js'), 'utf8'),
  );
  if (match?.[1] === undefined) throw new Error(`no PRECACHE_VERSION in ${build}/sw.js`);
  return match[1];
};

const homeHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'TLH Trainer', exact: true });
const dealNext = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });
const settingsVersion = (page: Page) => page.locator('.settings-version');

test.describe.configure({ mode: 'serial' });
test.use({
  serviceWorkers: 'allow',
  baseURL: async ({ browserName }, use) => use(`http://localhost:${PORTS[browserName] ?? 0}`),
});

async function deploy(request: APIRequestContext, baseURL: string | undefined, build: 'n' | 'n1') {
  const response = await request.post(`${baseURL ?? ''}/__e2e/deploy?build=${build}`);
  expect(response.status()).toBe(204);
}

test.beforeEach(async ({ request, baseURL }) => {
  await deploy(request, baseURL, 'n');
});

/** Opens `/` with the paused clock and the replay and seating stubs; waits for Home and service-worker control. */
async function launchN(page: Page, origin: string): Promise<void> {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(stubSeatingWords, [0, 0]);
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  expect(await waitForServiceWorkerControl(page)).toEqual({
    scriptURL: `${origin}/sw.js`,
    state: 'activated',
  });
}

async function startCashGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^New game/ }).click();
  await expect(page.getByRole('heading', { name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
}

/** Plays hand `hand` to its result by folding, then deals hand `hand + 1` (clicking a held review's Deal next). */
async function playHandAndDeal(page: Page, hand: number): Promise<void> {
  await expect(header(page)).toHaveText(`Cash · 6 players · $4/$8 · Hand #${hand}`);
  await playToResult(page, hand, () => page.clock.runFor(50));
  await runUntil(
    page,
    async () => {
      if ((await dealNext(page).count()) > 0) await dealNext(page).click();
      return (await header(page).textContent())?.endsWith(`#${hand + 1}`) ?? false;
    },
    { label: `hand ${hand + 1} not dealt` },
  );
}

interface Waiting {
  readonly waiting: { readonly state: string; readonly scriptURL: string } | null;
  readonly sameController: boolean;
  readonly activeIsController: boolean;
  readonly launchMark: boolean;
}

/** Runs in the page: the browser's soft update check, then (events only) until the new worker has installed. */
async function updateAndWait(): Promise<Waiting> {
  const registration = await navigator.serviceWorker.ready;
  await registration.update();
  const worker = registration.waiting ?? registration.installing;
  if (worker === null) throw new Error('no new service worker');
  if (registration.waiting !== worker) {
    await new Promise<void>((resolve) => {
      const changed = () => {
        if (worker.state === 'installing') return;
        worker.removeEventListener('statechange', changed);
        resolve();
      };
      worker.addEventListener('statechange', changed);
    });
  }
  const { waiting } = registration;
  return {
    waiting: waiting && { state: waiting.state, scriptURL: waiting.scriptURL },
    sameController: navigator.serviceWorker.controller === window.__tlhController,
    activeIsController: registration.active === navigator.serviceWorker.controller,
    launchMark: window.__tlhLaunchMark === true,
  };
}

/** Deploys N+1 and waits until it is installed and waiting behind the running N. */
async function deployAndWait(
  page: Page,
  request: APIRequestContext,
  origin: string,
): Promise<void> {
  await page.evaluate(() => {
    window.__tlhLaunchMark = true;
    window.__tlhController = navigator.serviceWorker.controller;
  });
  await deploy(request, origin, 'n1');
  expect(await page.evaluate(updateAndWait)).toEqual({
    waiting: { state: 'installed', scriptURL: `${origin}/sw.js` },
    sameController: true,
    activeIsController: true,
    launchMark: true,
  });
}

/** The relaunched page's stored meta['appVersion'] (the database is still at v6). */
const storedAppVersion = async (page: Page): Promise<unknown> =>
  ((await page.evaluate(readAllStores)).meta ?? []).find(([key]) => key === 'appVersion')?.[1];

function expectAllFromServiceWorker(network: NetworkLog, origin: string): void {
  expect(network.failed).toEqual([]);
  expect(network.requests.length).toBeGreaterThan(0);
  for (const request of network.requests) {
    expect(new URL(request.url()).origin, request.url()).toBe(origin);
    expect(network.responses.get(request)?.fromServiceWorker(), request.url()).toBe(true);
  }
}

test('a new version downloads in the background and waits while the session runs', async ({
  context,
  page,
  request,
  baseURL,
}) => {
  const origin = baseURL ?? '';
  const requests: string[] = [];
  context.on('request', (r) => requests.push(r.url()));
  // Document loads of the main frame; the Table's history entries are same-document navigations.
  let navigations = 0;
  page.on('domcontentloaded', () => (navigations += 1));
  await launchN(page, origin);
  await startCashGame(page);
  await playToResult(page, 1, () => page.clock.runFor(50));

  const afterDeploy = recordNetwork(page);
  await deployAndWait(page, request, origin);
  // SPEC-01: N still runs the same page and the same hand.
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  expect(navigations).toBe(1);

  // SPEC-02: ten more hands, all on N.
  await runUntil(
    page,
    async () => {
      if ((await dealNext(page).count()) > 0) await dealNext(page).click();
      return (await header(page).textContent())?.endsWith('#2') ?? false;
    },
    { label: 'hand 2 not dealt' },
  );
  for (let hand = 2; hand <= HANDS; hand++) await playHandAndDeal(page, hand);
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #12');
  const [session] = (await storedSessions(page)) as unknown as [SessionRecord];
  expect(session.handsPlayed).toBeGreaterThanOrEqual(HANDS);
  expect(await storedRecords(page)).toHaveLength(HANDS);

  const nFiles = new Set(readPrecacheList(readFileSync(DIST('n', 'sw.js'), 'utf8')));
  const n1Only = readPrecacheList(readFileSync(DIST('n1', 'sw.js'), 'utf8')).filter(
    (f) => !nFiles.has(f),
  );
  expect(n1Only.length).toBeGreaterThan(0);
  expect(afterDeploy.failed).toEqual([]);
  // WebKit also reports registration.update()'s own fetch of /sw.js as a page request; the browser always
  // makes that check past every service worker, so it is the one request not answered by N's worker.
  const updateChecks = afterDeploy.requests.filter((r) => new URL(r.url()).pathname === '/sw.js');
  expect(updateChecks.length).toBeLessThanOrEqual(1);
  for (const r of afterDeploy.requests) {
    const path = new URL(r.url()).pathname;
    if (path === '/sw.js') continue;
    expect(path === '/' || nFiles.has(path.slice(1)), r.url()).toBe(true);
    expect(afterDeploy.responses.get(r)?.fromServiceWorker(), r.url()).toBe(true);
  }
  expect(
    await page.evaluate(() => ({
      launchMark: window.__tlhLaunchMark === true,
      sameController: navigator.serviceWorker.controller === window.__tlhController,
    })),
  ).toEqual({ launchMark: true, sameController: true });
  expect(navigations).toBe(1);

  await page
    .locator('.table-header-actions')
    .getByRole('button', { name: 'Settings', exact: true })
    .click();
  const overlay = page.getByRole('dialog', { name: 'Settings' });
  await expect(overlay.locator('.settings-version')).toHaveText('Version 1.0.0');
  await overlay.locator('.settings-dialog-close').click();
  await expect(overlay).toHaveCount(0);
  expect(navigations).toBe(1);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
});

test('the next launch runs the new version and says so once', async ({
  context,
  page,
  request,
  baseURL,
}) => {
  const origin = baseURL ?? '';
  await launchN(page, origin);
  await startCashGame(page);
  await playToResult(page, 1, () => page.clock.runFor(50));
  await deployAndWait(page, request, origin);
  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Session report' })).toBeVisible();
  await page.clock.runFor(5000);
  expect(await storedRecords(page)).toHaveLength(1);
  await page.close();

  // SPEC-03, SPEC-04: the first launch of N+1, offline. The context's clock runs again from here on: axe needs
  // timers, and axeWithPausedClock's blob: worker is blocked by the production CSP.
  await context.clock.resume();
  let network: NetworkLog | undefined;
  const relaunched = await relaunchOffline(context, async (opened) => {
    network = recordNetwork(opened);
  });
  await expect(homeHeading(relaunched)).toBeVisible();
  await expect(relaunched.getByRole('status')).toHaveText(NOTICE);
  await expect(relaunched.locator('.home-update')).toHaveCount(1);
  expect(await relaunched.evaluate(() => caches.keys())).toEqual([
    `tlh-precache-${precacheVersion('n1')}`,
  ]);
  expect(precacheVersion('n1')).not.toBe(precacheVersion('n'));
  await expect.poll(() => storedAppVersion(relaunched)).toEqual({ version: '1.0.1' });
  expect(await storedRecords(relaunched)).toHaveLength(1);
  await expectNoSeriousAxeViolations(relaunched);
  await relaunched.getByRole('button', { name: /^Settings/ }).click();
  await expect(settingsVersion(relaunched)).toHaveText('Version 1.0.1');
  // D-2/A-5: leaving Home ends the notice for this launch.
  await relaunched.getByRole('button', { name: '← Home' }).click();
  await expect(homeHeading(relaunched)).toBeVisible();
  await expect(relaunched.locator('.home-update')).toHaveCount(0);
  await expect(relaunched.getByRole('status').filter({ hasText: NOTICE })).toHaveCount(0);
  if (network === undefined) throw new Error('network log not attached');
  expectAllFromServiceWorker(network, origin);
  await relaunched.close();

  // SPEC-04: launched again on 1.0.1, no notice.
  const again = await relaunchOffline(context, async (opened) => {
    await opened.addInitScript(watchAppVersionRead);
  });
  await expect(homeHeading(again)).toBeVisible();
  await expect(again.locator('nav[aria-label="Main menu"]')).not.toHaveAttribute(
    'data-paused',
    'loading',
  );
  // The launch's version check has read the stored version, and React has had two frames to render a notice.
  await expect.poll(() => again.evaluate(() => window.__tlhAppVersionRead === true)).toBe(true);
  await again.evaluate(afterTwoFrames);
  await expect(again.locator('.home-update')).toHaveCount(0);
  await expect(again.getByRole('status').filter({ hasText: NOTICE })).toHaveCount(0);
  expect(await storedAppVersion(again)).toEqual({ version: '1.0.1' });
  await again.getByRole('button', { name: /^Settings/ }).click();
  await expect(settingsVersion(again)).toHaveText('Version 1.0.1');
});

test('a fresh install of the new version shows no update notice', async ({
  page,
  request,
  baseURL,
}) => {
  await deploy(request, baseURL, 'n1');
  await installPausedClock(page);
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
  await expect.poll(() => storedAppVersion(page)).toEqual({ version: '1.0.1' });
  await expect(page.locator('.home-update')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveCount(0);
});

/** Runs in the page: reopens tlh-trainer at version 7 (the app's connection closes on versionchange). */
function bumpToVersion7(): Promise<number> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 7);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const { version } = open.result;
      open.result.close();
      resolve(version);
    };
  });
}

test('offline, a newer stored database shows the reload screen', async ({
  context,
  page,
  baseURL,
}) => {
  const origin = baseURL ?? '';
  await launchN(page, origin);
  expect(await page.evaluate(bumpToVersion7)).toBe(7);
  await page.close();

  let network: NetworkLog | undefined;
  const relaunched = await relaunchOffline(context, async (opened) => {
    network = recordNetwork(opened);
  });
  await expect(relaunched.getByRole('heading', { level: 1, name: NEWER_HEADING })).toBeVisible();
  await expect(homeHeading(relaunched)).toHaveCount(0);
  await expect(relaunched.getByRole('button')).toHaveCount(0);
  if (network === undefined) throw new Error('network log not attached');
  expectAllFromServiceWorker(network, origin);
});
