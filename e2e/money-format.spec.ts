import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { buildTableScenes, openTableScene } from './support/table-harness-bundle';

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

const stackOf = (page: Page, seat: number) =>
  page.locator(`li[data-seat="${seat}"] [data-part="stack"]`);

test('amounts read as grouped dollars or plain chips, axe clean', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1280, height: 720 });

  await openTableScene(page, scenes, 'big-pot');
  await expect(stackOf(page, 4)).toHaveText('$1,240');
  await expect(page.getByText('Pot $12,500', { exact: true })).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  await openTableScene(page, scenes, 'big-blind-999');
  await expect(page.getByText('This street $999', { exact: true })).toBeVisible();
  await expect(stackOf(page, 5)).toHaveText('$1,000');
  await expect(
    page.getByRole('group', { name: 'Your actions' }).getByRole('button', { name: 'Call $999' }),
  ).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  await openTableScene(page, scenes, 'sit-and-go-dealt');
  await expect(stackOf(page, 3)).toHaveText('1,500');
  await expect(page.getByText('$')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('$');
  await expectNoSeriousAxeViolations(page);

  expect(requests.filter((url) => /^https?:/.test(url))).toEqual([]);
});
