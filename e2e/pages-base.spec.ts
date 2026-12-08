import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  chromium,
  expect,
  test,
  type BrowserContext,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';
import { ICONS } from '../tools/pwa/app-icons';
import { header } from './support/hand-records';
import {
  recordNetwork,
  relaunchOffline,
  waitForServiceWorkerControl,
  type NetworkLog,
} from './support/offline';

// TASK-13.18: the GitHub Pages build (`npm run build:pages`, production CSP) served under /texaslimittrainer/
// on 4177 loads, installs and works offline without touching the site root.

declare global {
  interface Window {
    __tlhInstallPrompts: number;
  }
}

const ORIGIN = 'http://localhost:4177';
const BASE = '/texaslimittrainer/';
const APP_URL = `${ORIGIN}${BASE}`;

interface Manifest {
  id: string;
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  icons: { src: string; sizes: string }[];
}

test.use({ baseURL: ORIGIN, serviceWorkers: 'allow' });

const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });

/** Fetches `href` from the page; returns its status and JSON body. */
function fetchManifest(page: Page, href: string): Promise<{ status: number; json: Manifest }> {
  return page.evaluate(async (url) => {
    const response = await fetch(url);
    return { status: response.status, json: (await response.json()) as Manifest };
  }, href);
}

test('the GitHub Pages build loads only from /texaslimittrainer/ and every screen opens offline after one visit', async ({
  context,
  page,
}) => {
  test.setTimeout(60_000);
  const requests: Request[] = [];
  const responses: Response[] = [];
  context.on('request', (request) => requests.push(request));
  context.on('response', (response) => responses.push(response));

  // Online visit.
  await page.goto(BASE);
  await expect(homeHeading(page)).toBeVisible();
  expect(await waitForServiceWorkerControl(page)).toEqual({
    scriptURL: `${APP_URL}sw.js`,
    state: 'activated',
  });

  const manifestHref = await page.locator('head link[rel="manifest"]').getAttribute('href');
  const appleHref = await page.locator('head link[rel="apple-touch-icon"]').getAttribute('href');
  expect(manifestHref).toBe(`${BASE}manifest.webmanifest`);
  expect(appleHref).toBe(`${BASE}icons/apple-touch-icon-180.png`);

  const manifest = await fetchManifest(page, manifestHref as string);
  expect(manifest.status).toBe(200);
  expect(manifest.json).toMatchObject({
    id: BASE,
    start_url: BASE,
    scope: BASE,
    name: 'TLH Trainer',
  });
  expect(manifest.json.icons.map((icon) => icon.src)).toEqual(
    ICONS.filter((icon) => icon.purpose !== 'apple').map((icon) => `${BASE}${icon.file}`),
  );
  const iconSrcs = [...manifest.json.icons.map((icon) => icon.src), appleHref as string];
  const iconStatuses = await page.evaluate(
    (srcs) => Promise.all(srcs.map(async (src) => (await fetch(src)).status)),
    iconSrcs,
  );
  expect(iconStatuses).toEqual(iconSrcs.map(() => 200));

  await page.close();
  const paths = requests.map((request) => new URL(request.url()).pathname);
  expect(paths.length).toBeGreaterThan(0);
  for (const request of requests) {
    const url = new URL(request.url());
    expect(url.origin, request.url()).toBe(ORIGIN);
    expect(url.pathname.startsWith(BASE), request.url()).toBe(true);
  }
  expect(paths).toContain(`${BASE}manifest.webmanifest`);
  for (const icon of ICONS) expect(paths).toContain(`${BASE}${icon.file}`);
  expect(paths.some((path) => path.startsWith(`${BASE}assets/`) && path.endsWith('.js'))).toBe(
    true,
  );
  for (const response of responses) {
    expect(response.status(), response.url()).toBeLessThan(400);
  }

  // Offline relaunch.
  let network: NetworkLog | undefined;
  const offline = await relaunchOffline(
    context,
    async (relaunched) => {
      network = recordNetwork(relaunched);
    },
    BASE,
  );
  expect(await offline.evaluate(() => navigator.onLine)).toBe(false);
  await expect(homeHeading(offline)).toBeVisible();

  for (const screen of ['Statistics', 'Settings']) {
    await offline.getByRole('button', { name: new RegExp(`^${screen}`) }).click();
    await expect(offline.getByRole('heading', { level: 1, name: screen })).toBeVisible();
    await offline.getByRole('button', { name: '← Home' }).click();
    await expect(homeHeading(offline)).toBeVisible();
  }
  await offline.getByRole('button', { name: /^New game/ }).click();
  await expect(offline.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await offline.getByRole('button', { name: 'Start game' }).click();
  await expect(header(offline)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');

  if (network === undefined) throw new Error('network log not attached');
  expect(network.failed).toEqual([]);
  expect(network.requests.length).toBeGreaterThan(0);
  for (const request of network.requests) {
    expect(new URL(request.url()).pathname.startsWith(BASE), request.url()).toBe(true);
    const response = network.responses.get(request);
    expect(response, request.url()).toBeDefined();
    expect(response?.fromServiceWorker(), request.url()).toBe(true);
  }
});

/** Init script: counts beforeinstallprompt events, Chromium's signal that the page is installable. */
function countInstallPrompts(): void {
  window.__tlhInstallPrompts = 0;
  window.addEventListener('beforeinstallprompt', () => {
    window.__tlhInstallPrompts += 1;
  });
}

/** Opens the Pages build in a fresh full-Chromium profile (the headless shell never fires beforeinstallprompt). */
async function withFreshProfile(
  check: (page: Page, consoleErrors: string[]) => Promise<void>,
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'tlh-pages-profile-'));
  const context: BrowserContext = await chromium.launchPersistentContext(dir, {
    channel: 'chromium',
  });
  try {
    await context.addInitScript(countInstallPrompts);
    const page = context.pages()[0] ?? (await context.newPage());
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (/Content Security Policy|Refused to/i.test(message.text())) {
        consoleErrors.push(message.text());
      }
    });
    await page.goto(APP_URL);
    await check(page, consoleErrors);
  } finally {
    await context.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('Chromium reports the GitHub Pages build installable as TLH Trainer with its icons', async ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'beforeinstallprompt is Chromium-only');
  test.setTimeout(60_000);

  await withFreshProfile(async (page, consoleErrors) => {
    await expect
      .poll(() => page.evaluate(() => window.__tlhInstallPrompts), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(1);
    expect(consoleErrors.filter((text) => /manifest/i.test(text))).toEqual([]);

    const href = await page.locator('head link[rel="manifest"]').getAttribute('href');
    const manifest = await fetchManifest(page, href as string);
    expect(manifest.json.name).toBe('TLH Trainer');
    expect(manifest.json.short_name).toBe('TLH Trainer');
    expect(manifest.json.icons).toHaveLength(3);
    const loaded = await page.evaluate(
      (icons) =>
        Promise.all(
          icons.map(async ({ src }) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            return `${image.naturalWidth}x${image.naturalHeight}`;
          }),
        ),
      manifest.json.icons,
    );
    expect(loaded).toEqual(manifest.json.icons.map((icon) => icon.sizes));
    expect(loaded).toEqual(['192x192', '512x512', '512x512']);
  });
});

test('the GitHub Pages build links its TLH Trainer tab icon under /texaslimittrainer/', async ({
  context,
  page,
}) => {
  const requests: Request[] = [];
  context.on('request', (request) => requests.push(request));

  await page.goto(BASE);
  await expect(homeHeading(page)).toBeVisible();

  const icon = page.locator('head link[rel="icon"]');
  await expect(icon).toHaveCount(1);
  const href = `${BASE}icons/icon-192.png`;
  await expect(icon).toHaveAttribute('href', href);
  await expect(icon).toHaveAttribute('type', 'image/png');
  await expect(icon).toHaveAttribute('sizes', '192x192');

  const loaded = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const response = await fetch(src);
    return {
      size: `${image.naturalWidth}x${image.naturalHeight}`,
      status: response.status,
      type: response.headers.get('content-type') ?? '',
    };
  }, href);
  expect(loaded.size).toBe('192x192');
  expect(loaded.status).toBe(200);
  expect(loaded.type.startsWith('image/png')).toBe(true);

  const iconHrefs = await page
    .locator('head link[rel~="icon"], head link[rel="shortcut icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  for (const iconHref of iconHrefs) expect(iconHref.startsWith(BASE), iconHref).toBe(true);

  await page.close();
  expect(requests.length).toBeGreaterThan(0);
  for (const request of requests) {
    expect(request.url().startsWith(APP_URL), request.url()).toBe(true);
  }
});
