import { expect, test, type Locator, type Page } from '@playwright/test';
import { SHORT_STACK_NOTE } from '../src/advice/explanations';
import { expectNoSeriousAxeViolations } from './support/axe';
import { buildTableScenes, openTableScene, type TableScene } from './support/table-harness-bundle';
import { yourActions } from './support/table-locators';

// TASK-8.4: the hint card shows the approximate label and the short-stack note (REQ-041), on deterministic
// table scenes whose card is worked out in the page (A-5).

const ORIGIN = 'http://localhost:4173';

/** Forced wide fonts stand in for Linux's wider system fonts (copied from sit-and-go-level-header.spec.ts). */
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

const hintCard = (page: Page) => page.locator('#hint-card');
const hintToggle = (page: Page) => page.locator('button.hint-toggle');
const cardPart = (page: Page, name: string) => hintCard(page).locator(`[data-part="${name}"]`);

async function box(locator: Locator): Promise<Rect> {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Not laid out');
  return rect;
}

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

/** Opens `scene` and waits for its ready card. */
async function openHint(page: Page, scene: TableScene): Promise<void> {
  await openTableScene(page, scenes, scene);
  await expect(cardPart(page, 'hint-action')).toHaveText(/^Recommended: \S/);
}

test('the hint card shows the approximate label and short-stack note', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  // (a) 7 seats: the 6-max label.
  await openHint(page, 'seven-seat-hint');
  await expect(cardPart(page, 'hint-approximate')).toHaveCount(1);
  await expect(cardPart(page, 'hint-approximate')).toHaveText('approximate (based on 6-max)');
  await expectNoSeriousAxeViolations(page);

  // (b) 8 seats: the full-ring label.
  await openHint(page, 'eight-seat-hint');
  await expect(cardPart(page, 'hint-approximate')).toHaveCount(1);
  await expect(cardPart(page, 'hint-approximate')).toHaveText('approximate (based on full ring)');

  // (c) 6 seats: neither line.
  await openHint(page, 'six-seat-hint');
  await expect(cardPart(page, 'hint-approximate')).toHaveCount(0);
  await expect(cardPart(page, 'hint-short-stack')).toHaveCount(0);

  // (d) A sit-and-go at 9 big bets: one short-stack note, apart from the explanation.
  await openHint(page, 'short-stack-hint');
  await expect(cardPart(page, 'hint-short-stack')).toHaveCount(1);
  await expect(cardPart(page, 'hint-short-stack')).toHaveText(SHORT_STACK_NOTE);
  await expect(cardPart(page, 'hint-short-stack')).toBeVisible();
  await expect(cardPart(page, 'hint-explanation')).not.toContainText('Short stack');
  await expect(cardPart(page, 'hint-approximate')).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  expect(requests.filter((url) => /^https?:/.test(url) && !url.startsWith(ORIGIN))).toEqual([]);
});

test('the label and note fit inside the hint card with default and wide fonts', async ({
  page,
}) => {
  for (const [fonts, css] of FONTS) {
    const label = `${VIEWPORT.width}x${VIEWPORT.height} ${fonts}`;
    await page.setViewportSize(VIEWPORT);
    await openHint(page, 'short-stack-hint');
    if (css !== null) await page.addStyleTag({ content: css });
    await expect(cardPart(page, 'hint-approximate')).toBeVisible();
    await expect(cardPart(page, 'hint-short-stack')).toBeVisible();

    const overflow = await hintCard(page).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, label).toBeLessThanOrEqual(0);
    const card = await box(hintCard(page));
    for (const name of ['hint-approximate', 'hint-short-stack']) {
      const line = await box(cardPart(page, name));
      expect(line.x, `${label} ${name}`).toBeGreaterThanOrEqual(card.x);
      expect(line.x + line.width, `${label} ${name}`).toBeLessThanOrEqual(card.x + card.width);
    }
    for (const other of [yourActions(page), hintToggle(page)]) {
      expect(intersects(card, await box(other)), label).toBe(false);
    }
  }
});
