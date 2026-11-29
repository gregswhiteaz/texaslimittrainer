import { expect, test } from '@playwright/test';
import { buildTableScenes, openTableScene } from './support/table-harness-bundle';

let bundle = '';

const runsHere =
  process.platform === 'darwin' ||
  (process.platform === 'linux' && process.env.TLH_VISUAL_LINUX === '1');
test.skip(
  !runsHere,
  'table baselines exist for macOS and for Linux in the Playwright Docker image (Visual workflow)',
);

test.beforeAll(async () => {
  bundle = await buildTableScenes();
});

test('the table matches its approved visual snapshot', async ({ page }) => {
  await openTableScene(page, bundle, 'preflop-raise');
  await expect(page.locator('.chip')).toHaveCount(3);
  await expect(page).toHaveScreenshot('table-preflop.png', {
    animations: 'disabled',
    scale: 'css',
  });
});
