import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { buildTableScenes, openTableScene, type TableScene } from './support/table-harness-bundle';
import { box, seatItems } from './support/table-locators';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

/** Forced wide fonts stand in for Linux's wider system fonts (A-5). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
  ['mono', '* { font-family: "Courier New", "DejaVu Sans Mono", monospace !important; }'],
];

/** TASK-3.28 A-1's worst-case strings plus the widest pot line (A-5), by `[data-part]`. */
const LONGEST: Readonly<Record<string, string>> = {
  winner: 'Quin wins $15,000',
  shown: 'Quin shows',
  'hand-name': 'Full house, sevens over threes',
  pot: 'Main pot $15,000',
  'pot-winners': 'Quin wins $15,000',
};

const status = (page: Page) => page.getByRole('status');
const board = (page: Page) => page.getByRole('group', { name: 'Board' });
const potLine = (page: Page) => page.locator('.table-felt').locator('.table-pot, .table-pots');
const list = (page: Page, name: string) => status(page).getByRole('list', { name, exact: true });

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

async function openInFont(page: Page, scene: TableScene, css: string | null): Promise<void> {
  await openTableScene(page, scenes, scene);
  if (css !== null) await page.addStyleTag({ content: css });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

async function setLongest(page: Page): Promise<void> {
  await status(page).evaluate((band, longest) => {
    for (const span of band.querySelectorAll<HTMLElement>('[data-part]')) {
      span.textContent = longest[span.dataset.part ?? ''] ?? span.textContent;
    }
  }, LONGEST);
}

/** On the felt, off every seat, and clear of the Board group and the pot line; the board is off every seat. */
async function expectClear(page: Page, label: string): Promise<void> {
  const band = await box(status(page));
  const boardBox = await box(board(page));
  expect(inside(band, await box(page.locator('.table-felt'))), `${label}: on the felt`).toBe(true);
  for (const seat of await seatItems(page).all()) {
    const name = `${label}: seat ${await seat.getAttribute('data-seat')}`;
    const seatBox = await box(seat);
    expect(intersects(seatBox, band), `${name} clear of the result`).toBe(false);
    expect(intersects(seatBox, boardBox), `${name} clear of the board`).toBe(false);
  }
  expect(intersects(boardBox, band), `${label}: board clear of the result`).toBe(false);
  expect(intersects(await box(potLine(page)), band), `${label}: pot clear of the result`).toBe(
    false,
  );
}

/** Every `[data-part]` span on one line, nothing overflowing sideways, and the band ≤ 330 px wide. */
async function expectFits(page: Page, label: string): Promise<void> {
  const fit = await status(page).evaluate((band) => ({
    width: band.getBoundingClientRect().width,
    parts: [...band.querySelectorAll(':scope > ul > li > [data-part]')].map((span) => {
      const range = document.createRange();
      range.selectNodeContents(span);
      const tops = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.top);
      return { text: span.textContent, lines: new Set(tops.map(Math.round)).size };
    }),
    overflowing: [band, ...band.querySelectorAll('li')]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => el.textContent),
  }));
  expect(fit.parts.length, `${label}: parts`).toBeGreaterThan(0);
  for (const part of fit.parts) expect(part.lines, `${label}: "${part.text}" lines`).toBe(1);
  expect(fit.overflowing, `${label}: overflowing`).toEqual([]);
  expect(fit.width, `${label}: band width`).toBeLessThanOrEqual(330.5);
}

const scrollSize = (page: Page) =>
  status(page).evaluate((band) => ({
    scrollHeight: band.scrollHeight,
    clientHeight: band.clientHeight,
  }));

async function expectScrolls(page: Page, label: string): Promise<void> {
  const size = await scrollSize(page);
  expect(size.scrollHeight, `${label}: scrolls`).toBeGreaterThan(size.clientHeight);
  expect(size.clientHeight, `${label}: window height`).toBeLessThanOrEqual(136.5);
  await expect(status(page)).toHaveAttribute('tabindex', '0');
}

test('a side-pot result at 10 seats stays on the felt clear of every seat', async ({ page }) => {
  for (const [font, css] of FONTS) {
    for (const longest of [false, true]) {
      const label = `ten-seat-side-pot${longest ? ' longest' : ''} (${font})`;
      await openInFont(page, 'ten-seat-side-pot', css);
      if (longest) await setLongest(page);
      await expectClear(page, label);
      await expectFits(page, label);
      await expect(list(page, 'Pot winners').getByRole('listitem')).toHaveCount(2);
    }
  }
});

test('nine result rows at 10 seats scroll inside the felt and stay reachable', async ({ page }) => {
  for (const [font, css] of FONTS) {
    const label = `ten-seat-nine-rows (${font})`;
    await openInFont(page, 'ten-seat-nine-rows', css);
    await expectClear(page, label);
    await expect(list(page, 'Winners').locator(':scope > li')).toHaveCount(1);
    await expect(list(page, 'Shown hands').locator(':scope > li')).toHaveCount(8);
    await expectScrolls(page, label);
    await status(page).focus();
    await page.keyboard.press('End');
    const last = list(page, 'Shown hands').locator(':scope > li').last();
    await expect
      .poll(async () => inside(await box(last), await box(status(page))), `${label}: End`)
      .toBe(true);
    await page.keyboard.press('Home');
    const winner = list(page, 'Winners').locator(':scope > li');
    await expect
      .poll(async () => inside(await box(winner), await box(status(page))), `${label}: Home`)
      .toBe(true);
    await expectNoSeriousAxeViolations(page);
  }
});

test('the longest lines fit the 10-seat result window', async ({ page }) => {
  for (const [font, css] of FONTS) {
    const label = `ten-seat-nine-rows longest (${font})`;
    await openInFont(page, 'ten-seat-nine-rows', css);
    await setLongest(page);
    await expectFits(page, label);
    await expectClear(page, label);
  }
});

test('small crowded results stay put and 9 seats get the same window', async ({ page }) => {
  await openTableScene(page, scenes, 'ten-seat-review');
  await expect(status(page)).not.toHaveAttribute('tabindex');
  const size = await scrollSize(page);
  expect(size.scrollHeight).toBeLessThanOrEqual(size.clientHeight);
  await expectClear(page, 'ten-seat-review');
  for (const [font, css] of FONTS) {
    const label = `nine-seat-eight-rows (${font})`;
    await openInFont(page, 'nine-seat-eight-rows', css);
    await expectClear(page, label);
    await expectScrolls(page, label);
    await expect(list(page, 'Shown hands').locator(':scope > li')).toHaveCount(7);
  }
});

test('6-max results keep their layout and get no tab stop', async ({ page }) => {
  for (const scene of ['shown-hands', 'side-pot-held'] as const) {
    await openTableScene(page, scenes, scene);
    await expect(page.locator('.table-ring')).not.toHaveAttribute('data-crowded');
    await expect(status(page)).not.toHaveAttribute('tabindex');
  }
});
