import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { readStore } from './support/hand-records';
import { box, header } from './support/table-locators';

// TASK-12.8: the Settings toggle "Bot banter", on by default, saved at once and kept after a relaunch.

const ORIGIN = 'http://localhost:4173';
const DEFAULTS = {
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
  cardBack: 'blue',
};
/** Forced wide fonts stand in for Linux's wider system fonts (e2e/crowded-result.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const display = (page: Page) => page.getByRole('region', { name: 'Display', exact: true });
const toggle = (page: Page) =>
  display(page).getByRole('checkbox', { name: 'Bot banter', exact: true });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const overlayToggle = (page: Page) =>
  overlay(page).getByRole('checkbox', { name: 'Bot banter', exact: true });

const storedSettings = (page: Page): Promise<unknown[]> => page.evaluate(readStore, 'settings');

async function openSettings(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
}

async function settingsToHome(page: Page): Promise<void> {
  await page.getByRole('button', { name: '← Home' }).click();
  await expect(homeHeading(page)).toBeFocused();
}

/** From Home: New game, Start game, then the header Settings control opens the overlay. */
async function startGameAndOpenOverlay(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
  await page
    .locator('.table-header-actions')
    .getByRole('button', { name: 'Settings', exact: true })
    .click();
  await expect(overlay(page)).toBeVisible();
  await expect(overlayToggle(page)).toBeEnabled();
}

async function useFont(page: Page, css: string | null): Promise<void> {
  if (css !== null) await page.addStyleTag({ content: css });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

const horizontalOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a fresh install shows Bot banter on in Display on the screen and in the overlay', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await openSettings(page);
  await expect(toggle(page)).toBeChecked();
  await expect(toggle(page)).toBeEnabled();
  expect(await storedSettings(page)).toEqual([DEFAULTS]);
  await expectNoSeriousAxeViolations(page);

  for (const [font, css] of FONTS) {
    await useFont(page, css);
    const rect = await box(toggle(page));
    expect(rect.width, font).toBeGreaterThanOrEqual(44);
    expect(rect.height, font).toBeGreaterThanOrEqual(44);
    const region = await box(display(page));
    expect(rect.x, font).toBeGreaterThanOrEqual(region.x);
    expect(rect.y, font).toBeGreaterThanOrEqual(region.y);
    expect(rect.x + rect.width, font).toBeLessThanOrEqual(region.x + region.width);
    expect(rect.y + rect.height, font).toBeLessThanOrEqual(region.y + region.height);
    expect(await horizontalOverflow(page), font).toBeLessThanOrEqual(0);
  }

  await page.reload();
  await startGameAndOpenOverlay(page);
  for (const [font, css] of FONTS) {
    await useFont(page, css);
    await overlayToggle(page).scrollIntoViewIfNeeded();
    await expect(overlayToggle(page)).toBeChecked();
    const rect = await box(overlayToggle(page));
    expect(rect.width, font).toBeGreaterThanOrEqual(44);
    expect(rect.height, font).toBeGreaterThanOrEqual(44);
    const dialog = await box(overlay(page));
    expect(rect.x, font).toBeGreaterThanOrEqual(dialog.x);
    expect(rect.x + rect.width, font).toBeLessThanOrEqual(dialog.x + dialog.width);
    expect(dialog.x, font).toBeGreaterThanOrEqual(0);
    expect(dialog.y, font).toBeGreaterThanOrEqual(0);
    expect(dialog.x + dialog.width, font).toBeLessThanOrEqual(1280);
    expect(dialog.y + dialog.height, font).toBeLessThanOrEqual(720);
    expect(await horizontalOverflow(page), font).toBeLessThanOrEqual(0);
  }

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('turning Bot banter off is saved at once and kept after a relaunch', async ({ page }) => {
  await page.goto('/');
  await openSettings(page);
  await expect(toggle(page)).toBeEnabled();
  await toggle(page).focus();
  await page.keyboard.press('Space');
  await expect(toggle(page)).not.toBeChecked();
  await expect.poll(() => storedSettings(page)).toEqual([{ ...DEFAULTS, botBanter: false }]);

  await page.reload();
  await openSettings(page);
  await expect(toggle(page)).toBeEnabled();
  await expect(toggle(page)).not.toBeChecked();

  await settingsToHome(page);
  await startGameAndOpenOverlay(page);
  await expect(overlayToggle(page)).not.toBeChecked();
  await overlayToggle(page).check();
  await expect(overlayToggle(page)).toBeChecked();
  await expect.poll(() => storedSettings(page)).toEqual([DEFAULTS]);
});
