import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import type { SessionRecord } from '../src/table/session-record';
import { listOutputFiles } from '../tools/pwa/precache-plugin';
import { CONTENT_SECURITY_POLICY } from '../tools/privacy/csp-plugin';
import { personalDataKeys } from '../tools/privacy/personal-data';
import {
  handOver,
  header,
  readAllStores,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { waitForServiceWorkerControl } from './support/offline';
import { installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';
import { checkOrCall, clickAction, enabledActions } from './support/table-locators';

// TASK-13.5: the production build talks only to its own origin and keeps no personal data (REQ-058). Only this
// spec runs on 4174, the real build with the Content-Security-Policy; every other spec uses the CSP-free
// build on 4173 (D-3). See docs/ui/privacy.md.

interface CspViolation {
  readonly directive: string;
  readonly blockedURI: string;
  readonly sourceFile: string;
}

declare global {
  interface Window {
    __tlhCspViolations: CspViolation[];
    __tlhProbeRan?: boolean;
  }
}

const CSP_ORIGIN = 'http://localhost:4174';
const PLAIN_ORIGIN = 'http://localhost:4173';
const PROBE_ORIGIN = 'http://third-party.invalid';
const DIST_CSP = fileURLToPath(new URL('../dist-csp', import.meta.url));
/** TASK-3.1's pinned replay code words; the user acts in hand 1 (A-7). */
const WORDS = [0x9e3779b9, 1, 2, 3];
const HANDS = 30;
const CSP_CONSOLE = /Content Security Policy|Refused to/i;

const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const hintToggle = (page: Page) => page.locator('button.hint-toggle');
const hintPart = (page: Page, part: string) => page.locator(`#hint-card [data-part="${part}"]`);
const boardCards = (page: Page) =>
  page.getByRole('group', { name: 'Board' }).locator('svg[data-card]');
const reviewPanel = (page: Page, hand: number) =>
  page.getByRole('complementary', { name: `Hand #${hand} review` });
const dealNext = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });

/** Init script: records every securitypolicyviolation event of the document. */
function recordCspViolations(): void {
  window.__tlhCspViolations = [];
  document.addEventListener('securitypolicyviolation', (event) => {
    window.__tlhCspViolations.push({
      directive: event.effectiveDirective,
      blockedURI: event.blockedURI,
      sourceFile: event.sourceFile,
    });
  });
}

/** Collects console messages about the Content-Security-Policy. */
function recordCspConsole(page: Page): string[] {
  const messages: string[] = [];
  page.on('console', (message) => {
    if (CSP_CONSOLE.test(message.text())) messages.push(message.text());
  });
  return messages;
}

const violations = (page: Page) => page.evaluate(() => window.__tlhCspViolations);

interface ProbeRoute {
  hits: number;
}

/** Serves the A-8 probe files from the foreign origin without any real network, counting hits. */
async function routeProbe(page: Page): Promise<ProbeRoute> {
  const route: ProbeRoute = { hits: 0 };
  await page.route(`${PROBE_ORIGIN}/**`, async (request) => {
    route.hits += 1;
    if (request.request().url().endsWith('/probe.js')) {
      await request.fulfill({
        contentType: 'text/javascript',
        body: 'window.__tlhProbeRan = true;',
      });
    } else {
      await request.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: '{"probe":true}',
      });
    }
  });
  return route;
}

interface ProbeResult {
  readonly script: 'load' | 'error';
  readonly ran: string;
  readonly fetch: string;
}

/** Runs in the page: loads a script and fetches JSON from the foreign origin. */
async function runProbe(origin: string): Promise<ProbeResult> {
  const script = await new Promise<'load' | 'error'>((resolve) => {
    const element = document.createElement('script');
    element.src = `${origin}/probe.js`;
    element.addEventListener('load', () => resolve('load'));
    element.addEventListener('error', () => resolve('error'));
    document.head.append(element);
  });
  let fetched: string;
  try {
    fetched = `status ${(await fetch(`${origin}/probe.json`)).status}`;
  } catch (error) {
    fetched = error instanceof TypeError ? 'TypeError' : String(error);
  }
  return { script, ran: String(window.__tlhProbeRan), fetch: fetched };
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
  readonly acted: boolean;
  readonly equity: boolean;
  /** The hand opens a review: any decision other than a lone preflop fold (REQ-043.12). */
  readonly reviewed: boolean;
}

/** Plays hand `hand` to its result: Hint at the user's first decision (every decision in hand 1), then `play`. */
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

/** The `name` of every object with `kind: 'user'` inside a `seats` array, anywhere in `value`. */
function userSeatNames(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(userSeatNames);
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => [
    ...(key === 'seats' && Array.isArray(child)
      ? child
          .filter((seat: { kind?: unknown }) => seat.kind === 'user')
          .map((seat: { name?: unknown }) => seat.name)
      : []),
    ...userSeatNames(child),
  ]);
}

test.describe('on the production build with the Content-Security-Policy', () => {
  test.use({ baseURL: CSP_ORIGIN });

  test.describe('with the service worker', () => {
    test.use({ serviceWorkers: 'allow' });

    test("a full session requests only the app's own files, stores nothing personal and reports no CSP violation", async ({
      context,
      page,
    }) => {
      const requests: string[] = [];
      const failed: string[] = [];
      context.on('request', (request) => requests.push(request.url()));
      context.on('requestfailed', (request) =>
        failed.push(`${request.url()} ${request.failure()?.errorText ?? ''}`),
      );
      await page.addInitScript(recordCspViolations);
      const cspConsole = recordCspConsole(page);
      await installPausedClock(page);
      await page.addInitScript(stubReplayWords, WORDS);
      await page.addInitScript(stubSeatingWords, [0, 0]);

      await page.goto('/');
      await expect(homeHeading(page)).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]')
              ?.content,
        ),
      ).toBe(CONTENT_SECURITY_POLICY);
      expect(await waitForServiceWorkerControl(page)).toEqual({
        scriptURL: `${CSP_ORIGIN}/sw.js`,
        state: 'activated',
      });

      await page.getByRole('button', { name: /^New game/ }).click();
      await expect(page.getByRole('heading', { name: 'New game' })).toBeVisible();
      await page.getByRole('button', { name: 'Start game' }).click();
      await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');

      const first = await playHand(page, 1, 'call');
      expect(first).toEqual({ acted: true, equity: true, reviewed: true });
      await expect(reviewPanel(page, 1)).toBeVisible();
      await dealNext(page).click();

      for (let hand = 2; hand <= HANDS; hand++) {
        await expect(header(page)).toHaveText(`Cash · 6 players · $4/$8 · Hand #${hand}`);
        const played = await playHand(page, hand, 'fold');
        if (played.reviewed) await expect(reviewPanel(page, hand)).toBeVisible();
        if (hand === HANDS) break;
        // A held review waits for Deal next hand; otherwise the next hand deals by itself.
        await runUntil(
          page,
          async () => {
            if ((await dealNext(page).count()) > 0) await dealNext(page).click();
            return (await header(page).textContent())?.endsWith(`#${hand + 1}`) ?? false;
          },
          { label: `hand ${hand + 1} not dealt` },
        );
      }

      await page.getByRole('button', { name: 'Leave table' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Session report' })).toBeVisible();
      await page.clock.runFor(5000);

      await page.getByRole('button', { name: 'Back to Home' }).click();
      await expect(homeHeading(page)).toBeVisible();
      await page.getByRole('button', { name: /^Statistics/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeVisible();
      await page.getByRole('button', { name: '← Home' }).click();
      await page.getByRole('button', { name: /^Settings/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
      await page.getByRole('button', { name: '← Home' }).click();
      await expect(homeHeading(page)).toBeVisible();

      expect(await storedReports(page)).toHaveLength(1);
      const [session] = (await storedSessions(page)) as unknown as [SessionRecord];
      expect(session.handsPlayed).toBe(HANDS);

      // A-3: the app's files are the build output plus / and /sw.js.
      const appPaths = new Set(['/', '/sw.js', ...listOutputFiles(DIST_CSP).map((f) => `/${f}`)]);
      expect(requests.length).toBeGreaterThan(0);
      for (const url of requests) {
        const parsed = new URL(url);
        expect(parsed.origin, url).toBe(CSP_ORIGIN);
        expect(appPaths.has(parsed.pathname), url).toBe(true);
      }
      expect(failed).toEqual([]);
      expect(await violations(page)).toEqual([]);
      expect(cspConsole).toEqual([]);

      const stores = await page.evaluate(readAllStores);
      const values = Object.values(stores).flatMap((entries) => entries.map(([, value]) => value));
      const personal = [...new Set(values.flatMap((value) => personalDataKeys(value)))];
      expect(
        personal.filter((path) => !path.endsWith('seats[].name') && path !== 'nextBotName'),
      ).toEqual([]);
      const userNames = userSeatNames(values);
      expect(userNames.length).toBeGreaterThan(0);
      expect(userNames.filter((name) => name !== 'You')).toEqual([]);

      const device = await page.evaluate(async () => {
        const names = await caches.keys();
        const precache = names.find((name) => name.startsWith('tlh-precache-'));
        const cached = precache && (await (await caches.open(precache)).match('/index.html'));
        return {
          localStorage: localStorage.length,
          sessionStorage: sessionStorage.length,
          cookie: document.cookie,
          caches: names,
          cachedIndex: cached ? await cached.text() : null,
        };
      });
      expect(device).toMatchObject({ localStorage: 0, sessionStorage: 0, cookie: '' });
      expect(device.caches.length).toBeGreaterThan(0);
      expect(device.caches.filter((name) => !name.startsWith('tlh-precache-'))).toEqual([]);
      expect(device.cachedIndex).toContain('Content-Security-Policy');
    });
  });

  test('a script and a fetch from another origin are blocked and reported', async ({ page }) => {
    await page.addInitScript(recordCspViolations);
    const route = await routeProbe(page);
    await page.goto('/');
    await expect(homeHeading(page)).toBeVisible();

    const result = await page.evaluate(runProbe, PROBE_ORIGIN);
    expect(result).toEqual({ script: 'error', ran: 'undefined', fetch: 'TypeError' });
    expect(route.hits).toBe(0);
    await expect
      .poll(() => violations(page), { timeout: 2000 })
      .toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            directive: expect.stringMatching(/^script-src/),
            blockedURI: `${PROBE_ORIGIN}/probe.js`,
          }),
          expect.objectContaining({
            directive: 'connect-src',
            blockedURI: `${PROBE_ORIGIN}/probe.json`,
          }),
        ]),
      );
  });
});

test('without the CSP the same probe loads the script and the fetch', async ({ page }) => {
  await page.addInitScript(recordCspViolations);
  const route = await routeProbe(page);
  await page.goto(`${PLAIN_ORIGIN}/`);
  await expect(homeHeading(page)).toBeVisible();

  const result = await page.evaluate(runProbe, PROBE_ORIGIN);
  expect(result).toEqual({ script: 'load', ran: 'true', fetch: 'status 200' });
  expect(route.hits).toBe(2);
  expect(await violations(page)).toEqual([]);
});
