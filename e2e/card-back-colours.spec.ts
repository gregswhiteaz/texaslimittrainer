import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_SETTINGS } from '../src/table/settings';
import { LATTICE_COLOURS } from '../src/ui/cards/card-art';
import { advanceToHand, readStore, seedStoredEntries } from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { header, seatItems } from './support/table-locators';

// TASK-14.5 (SPEC-06): a stored Green card back draws on every face-down seat card with no image request.

const ORIGIN = 'http://localhost:4173';
const GREEN_RECORD = { ...DEFAULT_SETTINGS, cardBack: 'green' };

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const storedSettings = (page: Page): Promise<unknown[]> => page.evaluate(readStore, 'settings');

test('a stored Green card back draws on every opponent and loads no image', async ({ page }) => {
  const requests: { url: string; type: string }[] = [];
  page.on('request', (request) =>
    requests.push({ url: request.url(), type: request.resourceType() }),
  );
  await installPausedClock(page);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  const entries: [string, string, unknown][] = [['settings', 'settings', GREEN_RECORD]];
  await page.evaluate(seedStoredEntries, entries);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
  await advanceToHand(page, 1, () => page.clock.runFor(50));
  const seatBacks = seatItems(page).locator('svg[data-card="back"]');
  await runUntil(page, async () => (await seatBacks.count()) > 0, {
    label: 'no face-down seat card dealt',
  });

  const backs = await seatBacks.evaluateAll((svgs) =>
    svgs.map((svg) => ({
      back: svg.getAttribute('data-back'),
      field: svg.querySelector('[data-part="field"]')?.getAttribute('fill'),
      border: svg.querySelector('[data-part="border"]')?.getAttribute('fill'),
      images: svg.querySelectorAll('image').length,
    })),
  );
  expect(backs.length).toBeGreaterThan(0);
  for (const back of backs) {
    expect(back).toEqual({
      back: 'green',
      field: LATTICE_COLOURS.green.field,
      border: '#FFFFFF',
      images: 0,
    });
  }
  await axeWithPausedClock(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((r) => new URL(r.url).origin)).toEqual(requests.map(() => ORIGIN));
  const images = requests.filter((r) => r.type === 'image').map((r) => new URL(r.url).pathname);
  for (const path of images) expect(path).toMatch(/^\/assets\/tlh-logo-[\w-]+\.jpg$/);
  expect(await storedSettings(page)).toEqual([GREEN_RECORD]);
});
