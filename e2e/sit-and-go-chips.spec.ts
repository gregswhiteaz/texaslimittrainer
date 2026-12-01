import { expect, test, type Page } from '@playwright/test';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';
import {
  clickAction,
  enabledActions,
  handOver,
  tableSection,
  yourActions,
} from './support/table-locators';

const ORIGIN = 'http://localhost:4173';

/** checkOrCall for chip amounts: the shared helper's Call pattern expects a $. */
async function checkOrCallChips(page: Page): Promise<void> {
  const check = yourActions(page).getByRole('button', { name: 'Check', exact: true });
  await clickAction(page, (await check.count()) > 0 ? 'Check' : /^Call \d{1,3}(,\d{3})*$/);
}

test('a sit-and-go hand review reads plain chips with no $, axe clean', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, [0x9e3779b9, 1, 2, 3]);
  await page.addInitScript(stubSeatingWords, [0, 0]);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('radio', { name: 'Sit-and-go', exact: true }).check();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();

  await runUntil(page, async () => {
    if ((await enabledActions(page).count()) > 0) await checkOrCallChips(page);
    return (await handOver(page).count()) > 0;
  });
  await expect(handOver(page)).toBeVisible();

  const panel = page.getByRole('complementary', { name: 'Hand #1 review' });
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-part="you"]').first()).toBeVisible();
  expect(await panel.textContent()).not.toContain('$');
  await expect(panel.locator('[data-part="result"]')).toHaveText(
    /^You (won \d{1,3}(,\d{3})*|lost \d{1,3}(,\d{3})*|broke even)$/,
  );
  expect(await tableSection(page).textContent()).not.toContain('$');

  await axeWithPausedClock(page);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
