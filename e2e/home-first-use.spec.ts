import { expect, test, type Page } from '@playwright/test';
import { configForLineUp, DEFAULT_SESSION_CONFIG, seatSession } from '../src/table/session';
import { sessionRecord } from '../src/table/session-record';
import { resumeSummary } from '../src/table/table-view';
import { expectNoSeriousAxeViolations } from './support/axe';
import {
  handOver,
  header,
  playToResult,
  seedStoredReports,
  seedStoredSessions,
} from './support/hand-records';
import { buttonTabKey } from './support/keyboard';
import { runUntil } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-2.17: Home shows a first-use message until the first session has ended (REQ-003.3).

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];
const MESSAGE = 'No sessions yet — start a new game to begin training.';
const READ_ERROR = 'Session report could not be read';
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/default-speed.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const panel = (page: Page) => page.getByRole('region', { name: 'Last session' });
const message = (page: Page) => page.getByText(MESSAGE, { exact: true });
const anyMessage = (page: Page) => page.getByText('No sessions yet');
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const menuTitles = (page: Page) => menu(page).locator('.menu-title');

async function openPausedClock(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
}

async function openHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** From Home: New game → Start game and plays hand 1 to its result. */
async function playHandOne(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await runUntil(
    page,
    async () => (await header(page).textContent()) === 'Cash · 6 players · $4/$8 · Hand #1',
    { label: 'hand 1 not dealt' },
  );
  await playToResult(page, 1, fakeSlice(page));
  await expect(handOver(page)).toBeVisible();
}

/** The texts of the elements Tab reaches from the focused element, until focus leaves the page or repeats. */
async function tabOrder(page: Page, key: string): Promise<string[]> {
  const reached: string[] = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press(key);
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      return el === null || el === document.body ? null : (el.textContent ?? '');
    });
    if (focused === null || reached.includes(focused)) break;
    reached.push(focused);
  }
  return reached;
}

test('a fresh install shows the first-use message and no snapshot', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await openHome(page);

  await expect(message(page)).toBeVisible();
  await expect(page.locator('main').getByText(MESSAGE, { exact: true })).toHaveCount(1);
  await expect(message(page)).toHaveCount(1);
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open session report' })).toHaveCount(0);
  await expect(menuTitles(page)).toHaveText(['New game', 'Statistics', 'Settings']);

  await homeHeading(page).evaluate((heading) => {
    heading.tabIndex = -1;
    heading.focus();
  });
  // WebKit on macOS skips buttons on plain Tab when Full Keyboard Access is off; buttonTabKey holds Alt only then.
  const order = await tabOrder(page, await buttonTabKey(page));
  expect(order.map((label) => label.split(/(?=[A-Z])/)[0]?.trim())).toEqual([
    'New game',
    'Statistics',
    'Settings',
  ]);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('a paused session and no ended session keep the first-use message', async ({
  page,
  context,
}) => {
  // Seeded: a paused session record and nothing in reports.
  const paused = sessionRecord(
    { ...seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed')), handNumber: 3 },
    {
      sessionId: 'b'.repeat(32),
      startedAt: new Date('2026-11-22T09:00:00.000Z'),
      updatedAt: new Date('2026-11-22T10:00:00.000Z'),
    },
  );
  await openHome(page);
  await page.evaluate(seedStoredSessions, [paused]);
  await page.reload();
  await expect(menu(page)).toHaveAttribute('data-paused', 'shown');
  await expect(resumeButton(page)).toContainText(resumeSummary(paused));
  await expect(message(page)).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await page.close();

  // Played: hand 1, then the Table's Home control pauses the session.
  const fresh = await context.browser()?.newContext({ baseURL: ORIGIN });
  if (fresh === undefined) throw new Error('no browser');
  try {
    const played = await fresh.newPage();
    await openPausedClock(played);
    await openHome(played);
    await expect(message(played)).toBeVisible();
    await playHandOne(played);
    await played.getByRole('button', { name: 'Home', exact: true }).click();
    await expect(menu(played)).toHaveAttribute('data-paused', 'shown');
    await expect(resumeButton(played)).toBeVisible();
    await expect(message(played)).toBeVisible();
    await expect(panel(played)).toHaveCount(0);

    await played.reload();
    await expect(menu(played)).toHaveAttribute('data-paused', 'shown');
    await expect(resumeButton(played)).toBeVisible();
    await expect(message(played)).toBeVisible();
    await expect(panel(played)).toHaveCount(0);
  } finally {
    await fresh.close();
  }
});

test('ending the first session replaces the first-use message with the snapshot', async ({
  page,
}) => {
  await openPausedClock(page);
  await openHome(page);
  await expect(message(page)).toBeVisible();

  await playHandOne(page);
  await page.getByRole('button', { name: 'Leave table' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Session report' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(homeHeading(page)).toBeFocused();

  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('.snapshot-line')).toHaveText('Cash · 6 players · $4/$8');
  await expect(panel(page).locator('.snapshot-tile[data-tile="hands"]')).toHaveText('Hands1');
  await expect(anyMessage(page)).toHaveCount(0);

  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(panel(page)).toBeVisible();
  await expect(anyMessage(page)).toHaveCount(0);
});

test('unreadable stored reports show neither the first-use message nor a snapshot', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await openHome(page);
  await page.evaluate(seedStoredReports, [{ sessionId: '2'.repeat(32), gameType: 'ring' }]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect.poll(() => errors.filter((text) => text.startsWith(READ_ERROR)).length).toBe(1);

  await expect(anyMessage(page)).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
});

test('the first-use message fits home at 1280x720 with default and wide fonts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const [font, css] of FONTS) {
    await openHome(page);
    if (css !== null) await page.addStyleTag({ content: css });
    await expect(message(page), font).toBeVisible();

    const box = await message(page).boundingBox();
    const nav = await menu(page).boundingBox();
    if (box === null || nav === null) throw new Error(`${font}: no box`);
    expect(box.x, font).toBeGreaterThanOrEqual(0);
    expect(box.y, font).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, font).toBeLessThanOrEqual(1280);
    expect(box.y + box.height, font).toBeLessThanOrEqual(720);
    expect(box.y, font).toBeGreaterThanOrEqual(nav.y);
    expect(box.x, font).toBeGreaterThanOrEqual(nav.x + nav.width);
    const overlaps =
      box.x < nav.x + nav.width &&
      nav.x < box.x + box.width &&
      box.y < nav.y + nav.height &&
      nav.y < box.y + box.height;
    expect(overlaps, font).toBe(false);
    expect(await message(page).evaluate((el) => el.scrollWidth <= el.clientWidth), font).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      font,
    ).toBeLessThanOrEqual(1280);
  }
});
