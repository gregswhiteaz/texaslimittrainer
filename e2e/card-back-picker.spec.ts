import { expect, test, type Locator, type Page } from '@playwright/test';
import { advanceToHand, readStore } from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { enabledActions, handOver, header, seatItems } from './support/table-locators';

// TASK-14.2 (SPEC-07): the Card back picker saves at once, survives a reload and applies from the Table's overlay.

const ORIGIN = 'http://localhost:4173';
const NAMES = ['Logo', 'Blue', 'Green', 'Red'];
/** The hands searched for a user turn. */
const MAX_HANDS = 5;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const cardBackGroup = (scope: Page | Locator) => scope.getByRole('group', { name: 'Card back' });
const cardBackRadio = (scope: Page | Locator, name: string) =>
  cardBackGroup(scope).getByRole('radio', { name, exact: true });

async function storedCardBack(page: Page): Promise<unknown> {
  const [record] = (await page.evaluate(readStore, 'settings')) as { cardBack?: unknown }[];
  return record?.cardBack;
}

async function openSettings(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
  await expect(cardBackRadio(page, 'Blue')).toBeEnabled();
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

/** Every seat face-down card uses `back` and is named "Face-down card". */
async function expectSeatBacks(page: Page, back: string): Promise<void> {
  const svgs = seatItems(page).locator('svg[data-card="back"]');
  const backs = await svgs.evaluateAll((all) => all.map((svg) => svg.getAttribute('data-back')));
  expect(backs.length).toBeGreaterThan(0);
  for (const value of backs) expect(value).toBe(back);
  await expect(seatItems(page).getByRole('img', { name: 'Face-down card' })).toHaveCount(
    backs.length,
  );
}

test('a chosen card back saves at once, survives a reload and applies from the overlay', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.goto('/');
  await openSettings(page);

  const radios = cardBackGroup(page).getByRole('radio');
  await expect(radios).toHaveCount(NAMES.length);
  for (const [i, name] of NAMES.entries()) {
    await expect(radios.nth(i)).toHaveAccessibleName(name);
    if (name === 'Blue') await expect(radios.nth(i)).toBeChecked();
    else await expect(radios.nth(i)).not.toBeChecked();
  }
  await axeWithPausedClock(page);

  await cardBackRadio(page, 'Red').click();
  await expect(cardBackRadio(page, 'Red')).toBeChecked();
  await expect(cardBackRadio(page, 'Blue')).not.toBeChecked();
  await expect.poll(() => storedCardBack(page)).toBe('red');

  await page.reload();
  await openSettings(page);
  await expect(cardBackRadio(page, 'Red')).toBeChecked();

  await page.getByRole('button', { name: '← Home' }).click();
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
  for (let handNumber = 1; ; handNumber++) {
    expect(handNumber, `no user turn in hands 1-${MAX_HANDS}`).toBeLessThanOrEqual(MAX_HANDS);
    await advanceToHand(page, handNumber, () => page.clock.runFor(50));
    if ((await nextTurnOrResult(page)) === 'turn') break;
  }
  await expectSeatBacks(page, 'red');

  await page
    .locator('.table-header-actions')
    .getByRole('button', { name: 'Settings', exact: true })
    .click();
  await expect(overlay(page)).toBeVisible();
  await expect(cardBackRadio(overlay(page), 'Red')).toBeChecked();
  await cardBackRadio(overlay(page), 'Green').click();
  await expect(cardBackRadio(overlay(page), 'Green')).toBeChecked();
  await axeWithPausedClock(page);
  await overlay(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(overlay(page)).toBeHidden();

  await expectSeatBacks(page, 'green');
  await expect.poll(() => storedCardBack(page)).toBe('green');

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
