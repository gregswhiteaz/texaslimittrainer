import { expect, test } from '@playwright/test';
import { buildTableScenes, openTableScene } from './support/table-harness-bundle';

const LINE = 'Ben bluffed the river with a missed flush draw.';

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test("the review names Ben's missed flush draw river bluff below the shown hands", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  await openTableScene(page, scenes, 'review-bluff');
  const panel = page.getByRole('complementary', { name: 'Hand #1 review' });
  await expect(panel).toBeVisible();

  await expect(
    panel.getByRole('list', { name: 'Shown at showdown' }).getByRole('listitem'),
  ).toHaveText(['Ben showed · King high']);
  const line = panel.getByText(LINE, { exact: true });
  await expect(line).toBeVisible();
  await expect(line).toHaveJSProperty('tagName', 'P');

  const layout = await panel.evaluate((aside, text) => {
    const shown = aside.querySelector('ul[aria-label="Shown at showdown"]') as Element;
    const decisions = aside.querySelector('ol[aria-label="Decisions"]') as Element;
    const label = [...aside.querySelectorAll('p')].find((p) => p.textContent === text) as Element;
    return {
      afterShown: (shown.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      beforeDecisions:
        (label.compareDocumentPosition(decisions) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      overflow: aside.scrollWidth - aside.clientWidth,
    };
  }, LINE);
  expect(layout).toEqual({ afterShown: true, beforeDecisions: true, overflow: 0 });

  expect(requests.filter((url) => /^https?:/.test(url))).toEqual([]);
});
