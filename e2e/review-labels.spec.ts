import { expect, test, type Locator, type Page } from '@playwright/test';
import { SHORT_STACK_NOTE } from '../src/advice/explanations';
import { expectNoSeriousAxeViolations } from './support/axe';
import { buildTableScenes, openTableScene, type TableScene } from './support/table-harness-bundle';

// TASK-9.9: review entries show the approximate label and the short-stack note (REQ-041), on deterministic
// finished hands reviewed in the page (A-5).

const ORIGIN = 'http://localhost:4173';

/** Forced wide fonts stand in for Linux's wider system fonts (copied from hint-labels.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];
const VIEWPORT = { width: 1280, height: 720 } as const;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const panel = (page: Page) => page.getByRole('complementary', { name: 'Hand #1 review' });
const entries = (page: Page) => panel(page).locator('li[data-entry]');

async function box(locator: Locator): Promise<Rect> {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Not laid out');
  return rect;
}

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

/** Opens `scene` and waits for its review panel with two entries. */
async function openReview(page: Page, scene: TableScene): Promise<void> {
  await openTableScene(page, scenes, scene);
  await expect(panel(page)).toBeVisible();
  await expect(entries(page)).toHaveCount(2);
}

test('review entries show the approximate label and the short-stack note', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  // (a) 5 players: the 6-max label in every entry.
  await openReview(page, 'five-seat-review');
  for (const entry of await entries(page).all()) {
    await expect(entry.locator('[data-part="approximate"]')).toHaveCount(1);
    await expect(entry.locator('[data-part="approximate"]')).toHaveText(
      'approximate (based on 6-max)',
    );
  }
  await expectNoSeriousAxeViolations(page);

  // (b) 8 players: the full-ring label in every entry.
  await openReview(page, 'eight-seat-review');
  for (const entry of await entries(page).all()) {
    await expect(entry.locator('[data-part="approximate"]')).toHaveCount(1);
    await expect(entry.locator('[data-part="approximate"]')).toHaveText(
      'approximate (based on full ring)',
    );
  }

  // (c) 6 players: neither line.
  await openReview(page, 'six-seat-review');
  await expect(panel(page).locator('[data-part="approximate"]')).toHaveCount(0);
  await expect(panel(page).locator('[data-part="short-stack"]')).toHaveCount(0);

  // (d) A sit-and-go: entry 1 at 10 big bets has no note, entry 2 at 9 big bets has one.
  await openReview(page, 'short-stack-review');
  const first = entries(page).nth(0);
  const second = entries(page).nth(1);
  await expect(first.locator('[data-part="short-stack"]')).toHaveCount(0);
  await expect(second.locator('[data-part="short-stack"]')).toHaveCount(1);
  await expect(second.locator('[data-part="short-stack"]')).toBeVisible();
  await expect(second.locator('[data-part="short-stack"]')).toHaveText(SHORT_STACK_NOTE);
  await expect(second.locator('[data-part="explanation"]')).not.toContainText('Short stack');
  await expectNoSeriousAxeViolations(page);

  expect(requests.filter((url) => /^https?:/.test(url) && !url.startsWith(ORIGIN))).toEqual([]);
});

test('the label and note fit inside review entries with default and wide fonts', async ({
  page,
}) => {
  const cases: readonly (readonly [TableScene, string])[] = [
    ['eight-seat-review', 'approximate'],
    ['short-stack-review', 'short-stack'],
  ];
  for (const [fonts, css] of FONTS) {
    for (const [scene, part] of cases) {
      const label = `${VIEWPORT.width}x${VIEWPORT.height} ${fonts} ${scene}`;
      await page.setViewportSize(VIEWPORT);
      await openReview(page, scene);
      if (css !== null) await page.addStyleTag({ content: css });
      const lines = panel(page).locator(`[data-part="${part}"]`);
      await expect(lines.first()).toBeVisible();

      const aside = page.locator('aside.review-panel');
      const overflow = await aside.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow, label).toBeLessThanOrEqual(0);
      for (const entry of await entries(page).all()) {
        const entryBox = await box(entry);
        for (const line of await entry.locator(`[data-part="${part}"]`).all()) {
          const lineBox = await box(line);
          expect(lineBox.x, label).toBeGreaterThanOrEqual(entryBox.x);
          expect(lineBox.x + lineBox.width, label).toBeLessThanOrEqual(entryBox.x + entryBox.width);
        }
      }
      const table = page.locator('section[aria-label="Table"]');
      expect(intersects(await box(aside), await box(table)), label).toBe(false);
    }
  }
});
