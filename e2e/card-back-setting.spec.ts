import { expect, test, type Page } from '@playwright/test';
import { advanceToHand, readStore, seedStoredEntries } from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { enabledActions, handOver, header, seatItems } from './support/table-locators';

// TASK-14.3: a settings record saved before the card back existed loads with Card back Blue (REQ-101.6) and keeps
// every other stored value; face-down cards draw the Blue back (REQ-101.5).

const ORIGIN = 'http://localhost:4173';
const OLD_RECORD = {
  defaultSpeed: 'realistic',
  autoOpenReview: false,
  showOpponentStyles: true,
  fourColourDeck: true,
  botBanter: true,
};
/** The hands searched for a user turn. */
const MAX_HANDS = 5;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const radio = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: group }).getByRole('radio', { name, exact: true });
const storedSettings = (page: Page): Promise<unknown[]> => page.evaluate(readStore, 'settings');

async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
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

test('an old settings record loads with Card back Blue and keeps its values', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await launch(page);
  const entries: [string, string, unknown][] = [['settings', 'settings', OLD_RECORD]];
  await page.evaluate(seedStoredEntries, entries);
  expect(await storedSettings(page)).toEqual([OLD_RECORD]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
  await expect(radio(page, 'Default speed', 'Realistic')).toBeEnabled();
  await expect(radio(page, 'Default speed', 'Realistic')).toBeChecked();
  await expect(radio(page, 'Default speed', 'Rapid')).not.toBeChecked();
  await expect(checkbox(page, 'Open the hand review panel after every hand')).not.toBeChecked();
  await expect(radio(page, 'Deck colours', 'Four-colour')).toBeChecked();
  await expect(checkbox(page, 'Show opponent styles at the table')).toBeChecked();
  await expect(checkbox(page, 'Bot banter')).toBeChecked();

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

  const backs = await seatItems(page)
    .locator('svg[data-card="back"]')
    .evaluateAll((svgs) => svgs.map((svg) => svg.getAttribute('data-back')));
  expect(backs.length).toBeGreaterThan(0);
  for (const back of backs) expect(back).toBe('blue');
  await axeWithPausedClock(page);

  expect(await storedSettings(page)).toEqual([OLD_RECORD]);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
