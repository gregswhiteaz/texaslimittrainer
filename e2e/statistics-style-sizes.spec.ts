import { expect, test, type Locator, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../src/table/session';
import type { SessionRecord } from '../src/table/session-record';
import { styleCountText } from '../src/stats/style-summary';
import {
  cashPool,
  cloneRecords,
  forcedFoldRecord,
  statRecords,
  type StatSession,
} from '../tests/support/stat-records';
import { expectedTiles, inRangeOf, sumCounts } from '../tests/support/style-expect';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredRecords, seedStoredSessions } from './support/hand-records';

// TASK-11.10: under Table size All, the style section shows one block per table size played, through the real App.

const ORIGIN = 'http://localhost:4173';
const TITLE = 'Style stats in healthy range (goal: 4 of 5)';
const STAKE = CASH_STAKES[1] as Stake;

const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const region = (page: Page) => page.getByRole('region', { name: TITLE });
const tableSize = (page: Page) => page.getByRole('combobox', { name: 'Table size' });

const session = (id: string, hour: number, hands: number): StatSession => ({
  sessionId: id.repeat(32),
  startedAt: new Date(Date.UTC(2026, 10, 1, hour)),
  hands,
  ended: true,
});

/** 100 4-player cash hands, 200 6-player forced folds, 200 full-ring cash hands, then 1,000 REVIEW_FOUR hands. */
function store() {
  const four = cloneRecords(cashPool(STAKE, 3, 4), session('5', 0, 100));
  const folds = session('7', 1, 200);
  const early = cloneRecords([forcedFoldRecord(folds.sessionId, 1, folds.startedAt)], folds);
  const fullRing = cloneRecords(cashPool(STAKE, 3, 10), session('9', 2, 200));
  const recent = statRecords([session('2', 3, 1000)], () => ({ grade: 'correct', hinted: false }));
  const records: HandRecord[] = [
    ...four.records,
    ...early.records,
    ...fullRing.records,
    ...recent.records,
  ];
  const sessions: SessionRecord[] = [
    four.session,
    early.session,
    fullRing.session,
    ...recent.sessions,
  ];
  return { records, sessions, recent: recent.records, fullRing: fullRing.records };
}

async function seed(page: Page) {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  const { records, sessions, recent, fullRing } = store();
  await page.evaluate(seedStoredSessions, sessions);
  await page.evaluate(seedStoredRecords, records);
  return { recent, fullRing };
}

async function openStatistics(page: Page) {
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Statistics/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeFocused();
  await expect(page.locator('.stats-totals')).toHaveText('1,500 hands over 4 sessions');
}

async function expectBlock(
  block: Locator,
  records: readonly HandRecord[],
  size: '6-max' | 'full-ring',
) {
  const tiles = expectedTiles(sumCounts(records), size);
  const tile = block.locator('.stats-style-tile');
  await expect(tile.locator('.stats-style-name')).toHaveText(tiles.map((t) => t.name));
  await expect(tile.locator('.stats-style-value')).toHaveText(tiles.map((t) => t.value));
  await expect(tile.locator('.stats-style-range')).toHaveText(tiles.map((t) => t.range));
  await expect(tile.locator('.stats-style-label')).toHaveText(tiles.map((t) => t.label));
  await expect(block.locator('.stats-style-count')).toHaveText(styleCountText(inRangeOf(tiles)));
}

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Not laid out');
  return rect;
}

test('Statistics under All shows a style block for each table size played', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const { recent, fullRing } = await seed(page);
  await openStatistics(page);

  const style = region(page);
  const blocks = style.locator('.stats-style-block');
  await expect(tableSize(page).locator('option:checked')).toHaveText('All');
  await expect(blocks).toHaveCount(2);
  await expect(style.locator('.stats-style-block[data-reference="heads-up"]')).toHaveCount(0);
  expect(
    await blocks.evaluateAll((els) => els.map((el) => el.getAttribute('data-reference'))),
  ).toEqual(['6-max', 'full-ring']);
  await expect(style.locator('.stats-style-basis')).toHaveText([
    '6-max · last 1,000 hands',
    'Full ring · last 200 hands',
  ]);
  await expectBlock(blocks.nth(0), recent, '6-max');
  await expectBlock(blocks.nth(1), fullRing, 'full-ring');
  await expect(style.locator('.stats-style-note')).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  await tableSize(page).selectOption({ label: '6-max' });
  await expect(blocks).toHaveCount(1);
  await expect(style.locator('.stats-style-basis')).toHaveText('6-max · last 1,000 hands');

  await tableSize(page).selectOption({ label: 'Heads-up' });
  await expect(blocks).toHaveCount(1);
  await expect(style.locator('.stats-style-basis')).toHaveText('Heads-up · no hands');

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('per-size style blocks fit at 1280x720 with default and wide fonts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await seed(page);
  for (const [font, css] of FONTS) {
    await openStatistics(page);
    if (css !== null) await page.addStyleTag({ content: css });
    const style = region(page);
    const blocks = style.locator('.stats-style-block');
    await expect(blocks).toHaveCount(2);
    await style.scrollIntoViewIfNeeded();

    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth, font).toBeLessThanOrEqual(1280);
    const section = await box(style);
    for (const block of await blocks.all()) {
      const tiles = block.locator('.stats-style-tile');
      await expect(tiles).toHaveCount(5);
      const ys = new Set<number>();
      for (const tile of await tiles.all()) {
        const rect = await box(tile);
        ys.add(rect.y);
        const fits = await tile.evaluate((el) => el.scrollWidth <= el.clientWidth);
        expect(fits, font).toBe(true);
        expect(rect.x, font).toBeGreaterThanOrEqual(section.x);
        expect(rect.y, font).toBeGreaterThanOrEqual(section.y);
        expect(rect.x + rect.width, font).toBeLessThanOrEqual(section.x + section.width);
        expect(rect.y + rect.height, font).toBeLessThanOrEqual(section.y + section.height);
      }
      expect(ys.size, font).toBe(1);
    }
    const first = await box(blocks.nth(0));
    const second = await box(blocks.nth(1));
    expect(second.y, font).toBeGreaterThanOrEqual(first.y + first.height);
  }
});
