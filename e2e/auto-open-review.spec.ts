import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { advanceToHand, headerHand, readStore } from './support/hand-records';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { box, checkOrCall, enabledActions, handOver, header } from './support/table-locators';

// TASK-12.6: the Settings "Open the hand review panel after every hand" toggle (REQ-050.2), saved at once,
// read by the Table at each hand end; with it off a reviewed hand shows the grade summary badge.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const DEFAULTS = {
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
  cardBack: 'blue',
};
const LABEL = 'Open the hand review panel after every hand';
/** The hands searched for a hand with a user decision. */
const MAX_HANDS = 5;
const BADGE_TEXT = /^(All correct|\d+ Major(, \d+ Minor)?|\d+ Minor)$/;
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/default-speed.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const playRegion = (page: Page) => page.getByRole('region', { name: 'Play', exact: true });
const screenToggle = (page: Page) => playRegion(page).getByRole('checkbox', { name: LABEL });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const overlayToggle = (page: Page) => overlay(page).getByRole('checkbox', { name: LABEL });
const settingsControl = (page: Page) =>
  page.locator('.table-header-actions').getByRole('button', { name: 'Settings', exact: true });
const badge = (page: Page) => page.locator('button.review-badge');
const reviewPanel = (page: Page, handNumber: number) =>
  page.getByRole('complementary', { name: `Hand #${handNumber} review` });
const storedSettings = (page: Page): Promise<unknown[]> => page.evaluate(readStore, 'settings');

async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

async function openSettings(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
  await expect(screenToggle(page)).toBeEnabled();
}

/** On the Settings screen: unchecks auto-open and waits until the stored record has it off. */
async function turnOffOnScreen(page: Page): Promise<void> {
  await screenToggle(page).uncheck();
  await expect.poll(() => storedSettings(page)).toEqual([{ ...DEFAULTS, autoOpenReview: false }]);
}

/** From Home: New game with defaults, Start game. */
async function startGame(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
}

/** Runs fake slices until it is the user's turn ('turn') or the hand's result is shown ('over'). */
function nextTurnOrResult(page: Page): Promise<'turn' | 'over'> {
  return runUntil(
    page,
    async () => {
      if ((await handOver(page).count()) > 0) return 'over';
      return (await enabledActions(page).count()) > 0 ? 'turn' : null;
    },
    { label: 'nextTurnOrResult: no turn or result' },
  );
}

/** Plays the current hand to its result by checking or calling; returns the user's decisions. */
async function playOut(page: Page): Promise<number> {
  let decisions = 0;
  for (; (await nextTurnOrResult(page)) === 'turn'; decisions++) await checkOrCall(page);
  return decisions;
}

/** Plays check-or-call until a hand ends after at least one user decision; returns its number. */
async function playToDecidedHand(page: Page): Promise<number> {
  for (let handNumber = 1; ; handNumber++) {
    expect(handNumber, `no user decision in hands 1-${MAX_HANDS}`).toBeLessThanOrEqual(MAX_HANDS);
    await advanceToHand(page, handNumber, () => page.clock.runFor(50));
    if ((await playOut(page)) > 0) return handNumber;
  }
}

test('a fresh install shows auto-open on in the Play section', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1280, height: 720 });
  await launch(page);
  await openSettings(page);

  await expect(screenToggle(page)).toBeVisible();
  await expect(screenToggle(page)).toBeChecked();
  expect(await storedSettings(page)).toEqual([DEFAULTS]);
  await expectNoSeriousAxeViolations(page);

  for (const [font, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const rect = await box(screenToggle(page));
    expect(rect.width, font).toBeGreaterThanOrEqual(44);
    expect(rect.height, font).toBeGreaterThanOrEqual(44);
    expect(
      await playRegion(page).evaluate((el) => el.scrollWidth - el.clientWidth),
      font,
    ).toBeLessThanOrEqual(0);
  }

  await screenToggle(page).focus();
  await page.keyboard.press('Space');
  await expect(screenToggle(page)).not.toBeChecked();
  await expect.poll(() => storedSettings(page)).toEqual([{ ...DEFAULTS, autoOpenReview: false }]);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('auto-open off is kept after a relaunch', async ({ page }) => {
  await launch(page);
  await openSettings(page);
  await turnOffOnScreen(page);

  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await openSettings(page);
  await expect(screenToggle(page)).toBeEnabled();
  await expect(screenToggle(page)).not.toBeChecked();
  expect(await storedSettings(page)).toEqual([{ ...DEFAULTS, autoOpenReview: false }]);
});

test.describe('at the table', () => {
  test.beforeEach(async ({ page }) => {
    await installPausedClock(page);
    await page.addInitScript(stubReplayWords, WORDS);
  });

  test('with auto-open on a decided hand opens the review panel', async ({ page }) => {
    await launch(page);
    await startGame(page);
    const handNumber = await playToDecidedHand(page);
    await expect(reviewPanel(page, handNumber)).toBeVisible();
    await expect(badge(page)).toHaveCount(0);
  });

  test('with auto-open off in settings a decided hand shows the badge and no panel', async ({
    page,
  }) => {
    await launch(page);
    await openSettings(page);
    await turnOffOnScreen(page);
    await page.getByRole('button', { name: '← Home' }).click();
    await expect(homeHeading(page)).toBeFocused();
    await startGame(page);

    const handNumber = await playToDecidedHand(page);
    await expect(handOver(page)).toBeVisible();
    await expect(badge(page)).toBeVisible();
    await expect(badge(page)).toHaveText(BADGE_TEXT);
    await expect(reviewPanel(page, handNumber)).toHaveCount(0);
    await axeWithPausedClock(page);

    await page.clock.runFor(1000);
    await expect(header(page)).toHaveText(new RegExp(`Hand #${handNumber}$`));
    await expect(badge(page)).toBeVisible();
    await expect(reviewPanel(page, handNumber)).toHaveCount(0);
  });

  test('turning auto-open off in the overlay during a hand shows the badge when that hand ends', async ({
    page,
  }) => {
    await launch(page);
    await startGame(page);
    await runUntilMyTurn(page);
    const handNumber = await headerHand(page);
    expect(handNumber).not.toBeNull();

    await settingsControl(page).click();
    await expect(overlay(page)).toBeVisible();
    await expect(overlayToggle(page)).toBeEnabled();
    await expect(overlayToggle(page)).toBeChecked();
    await overlayToggle(page).uncheck();
    await expect(overlayToggle(page)).not.toBeChecked();
    await overlay(page).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(overlay(page)).toBeHidden();

    expect(await playOut(page)).toBeGreaterThan(0);
    await expect(badge(page)).toBeVisible();
    await expect(header(page)).toHaveText(new RegExp(`Hand #${handNumber}$`));
    await expect(reviewPanel(page, handNumber ?? 0)).toHaveCount(0);
    await expect.poll(() => storedSettings(page)).toEqual([{ ...DEFAULTS, autoOpenReview: false }]);
  });
});
