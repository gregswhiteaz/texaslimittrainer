import { expect, test, type Locator, type Page } from '@playwright/test';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import {
  buildTableScenes,
  openTableScene,
  stubReplayWords,
  type TableScene,
} from './support/table-harness-bundle';
import {
  box,
  checkOrCall,
  enabledActions,
  expectSeatsFit,
  handOver,
  nextTurnPaused,
  seatItems,
  tableSection,
  yourActions,
} from './support/table-locators';

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const WIDTH = 1280;
const HEIGHT = 720;
const RED = 'rgb(215, 38, 46)';
const PINK = 'rgb(255, 107, 112)';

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

const WINDOW: Rect = { x: 0, y: 0, width: WIDTH, height: HEIGHT };

async function expectInWindow(locator: Locator, label: string): Promise<void> {
  const rect = await box(locator);
  expect(inside(rect, WINDOW), `${label} ${JSON.stringify(rect)} inside 1280 x 720`).toBe(true);
}

const scrollSize = (page: Page) =>
  page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));

async function expectNoScroll(page: Page): Promise<void> {
  const size = await scrollSize(page);
  expect(size.width).toBeLessThanOrEqual(size.clientWidth);
  expect(size.height).toBeLessThanOrEqual(HEIGHT);
}

const board = (page: Page) => page.getByRole('group', { name: 'Board' });
const potLine = (page: Page) => page.locator('.table-felt').locator('.table-pot, .table-pots');
const status = (page: Page) => page.getByRole('status');
const dealNext = (page: Page) => page.getByRole('button', { name: 'Deal next hand' });
const style = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test.beforeEach(async ({ page }) => {
  expect(page.viewportSize()).toEqual({ width: WIDTH, height: HEIGHT });
});

/** Every seat, the board, the pot line and Your actions inside the window; seats clear of each other and the header. */
async function expectTenSeatTableFits(page: Page): Promise<void> {
  const size = await scrollSize(page);
  expect(size.width).toBeLessThanOrEqual(size.clientWidth);
  await expectSeatsFit(page, 10);
  const header = await box(page.locator('.table-header'));
  for (const seat of await seatItems(page).all()) {
    const label = `seat ${await seat.getAttribute('data-seat')}`;
    await expectInWindow(seat, label);
    expect(intersects(await box(seat), header), `${label} clear of the header`).toBe(false);
    await expect(seat.locator('[data-part="name"]')).toBeVisible();
    await expect(seat.locator('[data-part="stack"]')).toBeVisible();
  }
  await expect(page.locator('li[data-user] [data-part="position"]')).toBeVisible();
  await expect(page.locator('li[data-user] [data-part="position"]')).not.toHaveText('');
  await expectInWindow(board(page), 'Board');
  await expectInWindow(potLine(page), 'pot line');
  await expectInWindow(yourActions(page), 'Your actions');
}

test('a 10-player table fits 1280 x 720 on every street', async ({ page }) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByLabel('Players at the table').selectOption({ label: '10 (full ring)' });
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(page.locator('.table-header-line')).toHaveText(/^Cash · 10 players/);

  const streets = new Set<string>();
  while ((await nextTurnPaused(page)) === 'user') {
    streets.add((await tableSection(page).getAttribute('data-street')) ?? '');
    await expectTenSeatTableFits(page);
    await axeWithPausedClock(page);
    await checkOrCall(page);
  }
  expect([...streets].sort()).toEqual(['flop', 'preflop', 'river', 'turn']);
  await expect(handOver(page)).toBeVisible();
  await expectTenSeatTableFits(page);
});

test('the table uses charcoal, green felt, red accent, navy and silver', async ({ page }) => {
  await openTableScene(page, scenes, 'flop-bet');
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor),
  ).toBe('rgb(14, 15, 18)');
  expect(await style(page.locator('.table-felt'), 'background-color')).toBe('rgb(47, 107, 79)');
  expect(await style(page.locator('.hint-toggle'), 'border-top-color')).toBe(RED);
  expect(await style(page.locator('.seat-to-act'), 'border-top-color')).toBe(RED);
  expect(await style(page.getByRole('button', { name: 'Leave table' }), 'background-color')).toBe(
    'rgb(31, 58, 110)',
  );
  expect(
    await style(page.locator('li[data-seat]:not([data-user]) .seat-line').first(), 'color'),
  ).toBe('rgb(201, 206, 214)');

  await openTableScene(page, scenes, 'review-header');
  expect(await style(dealNext(page), 'background-color')).toBe(RED);
});

test('no action button is singled out by the red accent', async ({ page }) => {
  await openTableScene(page, scenes, 'flop-bet');
  const looks = await yourActions(page)
    .getByRole('button')
    .evaluateAll((buttons) =>
      buttons.map((b) => {
        const s = getComputedStyle(b);
        return { background: s.backgroundColor, border: s.borderTopColor, text: s.color };
      }),
    );
  expect(looks.length).toBeGreaterThan(1);
  for (const look of looks) {
    expect(look).toEqual(looks[0]);
    for (const colour of Object.values(look)) {
      expect(colour).not.toBe(RED);
      expect(colour).not.toBe(PINK);
    }
  }
});

test('the hand result is shown on the felt clear of every seat', async ({ page }) => {
  for (const scene of ['shown-hands', 'side-pot-showdown', 'ten-seat-review'] as const) {
    await openTableScene(page, scenes, scene);
    const result = await box(status(page));
    expect(inside(result, await box(page.locator('.table-felt'))), `${scene}: on the felt`).toBe(
      true,
    );
    for (const seat of await seatItems(page).all()) {
      const label = `${scene}: seat ${await seat.getAttribute('data-seat')}`;
      expect(intersects(await box(seat), result), `${label} clear of the result`).toBe(false);
    }
    for (const [name, part] of [
      ['Board', board(page)],
      ['pot line', potLine(page)],
    ] as const) {
      await expect(part).toBeVisible();
      expect(intersects(await box(part), result), `${scene}: ${name} clear of the result`).toBe(
        false,
      );
    }
  }
});

test('with the review open the table, panel, result and Deal next hand fit and the table keeps its width', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();

  expect(await nextTurnPaused(page)).toBe('user');
  const playWidth = (await box(tableSection(page))).width;
  await runUntil(page, async () => {
    if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
    return (await handOver(page).count()) > 0;
  });
  const panel = page.getByRole('complementary');
  await expect(panel).toBeVisible();
  await expect(dealNext(page)).toBeVisible();

  await expectNoScroll(page);
  for (const [name, part] of [
    ['Table', tableSection(page)],
    ['review panel', panel],
    ['result', handOver(page)],
    ['Deal next hand', dealNext(page)],
  ] as const) {
    await expectInWindow(part, name);
  }
  expect(Math.abs((await box(tableSection(page))).width - playWidth)).toBeLessThanOrEqual(1);

  await page.getByRole('button', { name: 'Close review' }).click();
  await expect(panel).toHaveCount(0);
  expect(Math.abs((await box(tableSection(page))).width - playWidth)).toBeLessThanOrEqual(1);
  await expectInWindow(dealNext(page), 'Deal next hand after Close review');

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));

  await openTableScene(page, scenes, 'ten-seat-review');
  await expect(panel.locator('li[data-entry]')).toHaveCount(4);
  const panelBox = await box(panel);
  expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(HEIGHT);
  expect((await scrollSize(page)).height).toBeLessThanOrEqual(HEIGHT);
});

test('a side-pot result and Deal next hand fit without vertical scrolling', async ({ page }) => {
  const held: readonly (readonly [TableScene, number])[] = [
    ['side-pot-held', 1],
    ['split-side-pot-held', 0],
  ];
  for (const [scene, shown] of held) {
    await openTableScene(page, scenes, scene);
    await expect(status(page).getByRole('list', { name: 'Pot winners' })).toBeVisible();
    await expect(status(page).getByRole('list', { name: 'Winners', exact: true })).toBeVisible();
    await expect(status(page).getByRole('list', { name: 'Shown hands' })).toHaveCount(shown);
    await expectInWindow(status(page), `${scene}: result`);
    await expectInWindow(dealNext(page), `${scene}: Deal next hand`);
    await expectNoScroll(page);
  }
});
