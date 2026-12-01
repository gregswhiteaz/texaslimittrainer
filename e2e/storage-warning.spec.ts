import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { axeWithPausedClock, installPausedClock, runUntilMyTurn } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { header } from './support/table-locators';

// TASK-12.9 (REQ-053.3, REQ-057.1): Settings warns in Your data when persistent storage is not granted or
// unknown. The tests set the recorded flag in tlh-trainer/meta directly (A-5).

const ORIGIN = 'http://localhost:4173';
const WARNING = 'This browser can clear your history if it runs low on storage.';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/settings-overlay.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const settingsButton = (page: Page) => menu(page).getByRole('button', { name: /^Settings/ });
const settingsHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Settings' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const homeButton = (page: Page) => page.getByRole('button', { name: '← Home' });
const yourData = (scope: Page | Locator) => scope.getByRole('region', { name: 'Your data' });
const warningIn = (scope: Page | Locator) => scope.getByText(WARNING, { exact: true });
const settingsControl = (page: Page) =>
  page.locator('.table-header-actions').getByRole('button', { name: 'Settings', exact: true });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const stylesToggle = (scope: Page | Locator) =>
  scope.getByRole('checkbox', { name: 'Show opponent styles at the table' });

/** Runs in the page: the raw persistent-storage record in tlh-trainer/meta, or null when the app has not
 *  created the database or the record yet (copied from e2e/persistent-storage.spec.ts). */
function storedRecord(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer');
    open.onupgradeneeded = () => open.transaction?.abort();
    open.onerror = () => {
      if (open.error?.name === 'AbortError') resolve(null);
      else reject(open.error);
    };
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('meta')) {
        db.close();
        resolve(null);
        return;
      }
      const request = db
        .transaction('meta', 'readonly')
        .objectStore('meta')
        .get('persistentStorage');
      request.onsuccess = () => {
        db.close();
        resolve(request.result ?? null);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

/** Runs in the page: puts `value` under `key` in tlh-trainer's `meta` store, or deletes the key when `value`
 *  is undefined (adapted from e2e/action-log-toggle.spec.ts). */
function putMeta([key, value]: [string, unknown]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('meta', 'readwrite');
      const store = transaction.objectStore('meta');
      if (value === undefined) store.delete(key);
      else store.put(value, key);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Launches the app, waits for the first-launch record (TASK-13.2), then sets it to `{ granted }`. */
async function launchWithRecord(page: Page, granted: boolean): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect.poll(() => page.evaluate(storedRecord)).not.toBeNull();
  await setRecord(page, { granted });
}

/** Sets the persistent-storage record to `value`, or deletes it when `value` is undefined. */
function setRecord(page: Page, value: { granted: boolean } | undefined): Promise<void> {
  const entry: [string, unknown] = ['persistentStorage', value];
  return page.evaluate(putMeta, entry);
}

async function openSettings(page: Page): Promise<void> {
  await settingsButton(page).click();
  await expect(settingsHeading(page)).toBeFocused();
  await expect(stylesToggle(page)).toBeEnabled();
}

async function goHome(page: Page): Promise<void> {
  await homeButton(page).click();
  await expect(homeHeading(page)).toBeVisible();
}

/** Applies the font stand-in (if any) and waits for fonts. */
async function useFont(page: Page, css: string | null): Promise<void> {
  if (css !== null) await page.addStyleTag({ content: css });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** The warning's layout: distinct line tops of its text, its horizontal overflow, and whether it lies inside
 *  `section`. */
async function warningLayout(warning: Locator, section: Locator) {
  const sectionBox = await section.boundingBox();
  const layout = await warning.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const tops = new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top)));
    const rect = element.getBoundingClientRect();
    return {
      lines: tops.size,
      overflow: element.scrollWidth - element.clientWidth,
      box: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };
  });
  if (sectionBox === null) throw new Error('Your data has no box');
  const inside =
    layout.box.x >= sectionBox.x &&
    layout.box.y >= sectionBox.y &&
    layout.box.x + layout.box.width <= sectionBox.x + sectionBox.width &&
    layout.box.y + layout.box.height <= sectionBox.y + sectionBox.height;
  return { lines: layout.lines, overflow: layout.overflow, inside };
}

test('Settings warns in Your data when persistent storage is not granted', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await launchWithRecord(page, false);
  await openSettings(page);
  await expect(warningIn(yourData(page))).toHaveCount(1);
  await expect(warningIn(page)).toHaveCount(1);
  await expectNoSeriousAxeViolations(page);

  // Nothing recorded (null) also warns. Start from a settled no-warning state so the warning can only
  // reappear because of the null read.
  await goHome(page);
  await setRecord(page, { granted: true });
  await openSettings(page);
  await expect(warningIn(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  await expect(warningIn(page)).toHaveCount(0);
  await goHome(page);
  await setRecord(page, undefined);
  await openSettings(page);
  await expect(warningIn(yourData(page))).toHaveCount(1);
  await expect(warningIn(page)).toHaveCount(1);
  await page.waitForTimeout(500);
  await expect(warningIn(yourData(page))).toHaveCount(1);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('Settings shows no storage warning when persistent storage is granted', async ({
  page,
  browser,
}) => {
  await launchWithRecord(page, false);
  await openSettings(page);
  await expect(warningIn(yourData(page))).toHaveCount(1);
  await goHome(page);
  await setRecord(page, { granted: true });
  await openSettings(page);
  await expect(warningIn(page)).toHaveCount(0);
  await expect(
    yourData(page).getByText(/^Hands, sessions and statistics are stored only in this browser\./),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await expect(warningIn(page)).toHaveCount(0);

  const context = await browser.newContext();
  try {
    const fresh = await context.newPage();
    await launchWithRecord(fresh, true);
    await openSettings(fresh);
    await expect(warningIn(fresh)).toHaveCount(0);
    await fresh.waitForTimeout(500);
    await expect(warningIn(fresh)).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test.describe('over the table', () => {
  test.beforeEach(async ({ page }) => {
    await installPausedClock(page);
    await page.addInitScript(stubReplayWords, WORDS);
  });

  test('the Settings overlay over the table shows the same one-line warning', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await launchWithRecord(page, false);
    await menu(page)
      .getByRole('button', { name: /^New game/ })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
    await page.getByRole('button', { name: 'Start game', exact: true }).click();
    await expect(header(page)).toBeVisible();
    await runUntilMyTurn(page);
    await settingsControl(page).click();
    await expect(overlay(page)).toBeVisible();
    await expect(stylesToggle(overlay(page))).toBeEnabled();

    const section = yourData(overlay(page));
    const warning = warningIn(section);
    await expect(warning).toHaveCount(1);
    await axeWithPausedClock(page);

    for (const [font, css] of FONTS) {
      await useFont(page, css);
      const layout = await warningLayout(warning, section);
      expect(layout.lines, `lines, ${font}`).toBe(1);
      expect(layout.overflow, `overflow, ${font}`).toBeLessThanOrEqual(0);
      expect(layout.inside, `inside Your data, ${font}`).toBe(true);
    }
  });
});

test('the storage warning is one line at 1280x720 with default and wide fonts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await launchWithRecord(page, false);
  await openSettings(page);
  const section = yourData(page);
  const warning = warningIn(section);
  await expect(warning).toBeVisible();

  for (const [font, css] of FONTS) {
    await useFont(page, css);
    const layout = await warningLayout(warning, section);
    expect(layout.lines, `lines, ${font}`).toBe(1);
    expect(layout.overflow, `overflow, ${font}`).toBeLessThanOrEqual(0);
    expect(layout.inside, `inside Your data, ${font}`).toBe(true);
    const regionOverflow = await section.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(regionOverflow, `Your data overflow, ${font}`).toBeLessThanOrEqual(0);
  }
});
