import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  HEALTHY_RANGES,
  STYLE_STAT_KEYS,
  rangeLabel,
  statTenths,
  type StyleStatKey,
} from '../src/stats/healthy-ranges';
import {
  EMPTY_STYLE_COUNTS,
  addStyleCounts,
  handStyleCounts,
  type StyleCounts,
} from '../src/stats/style-stats';
import { styleCountText } from '../src/stats/style-summary';
import {
  cloneRecords,
  forcedFoldRecord,
  statRecords,
  type StatSession,
} from '../tests/support/stat-records';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredRecords, seedStoredSessions } from './support/hand-records';

// TASK-11.8: the Statistics screen's style stats against healthy ranges, through the real App wiring.

const ORIGIN = 'http://localhost:4173';
const TITLE = 'Style stats in healthy range (goal: 4 of 5)';
const NAMES = ['VPIP', 'PFR', 'Aggression', 'WTSD', 'W$SD'];

/** Forced wide fonts stand in for Linux's wider system fonts (copied from review-labels.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const region = (page: Page) => page.getByRole('region', { name: TITLE });

const session = (id: string, hour: number, hands: number): StatSession => ({
  sessionId: id.repeat(32),
  startedAt: new Date(Date.UTC(2026, 10, 1, hour)),
  hands,
  ended: true,
});

/** 1,500 6-player hands: 500 forced folds, then (an hour later) 1,000 REVIEW_FOUR clones, the most recent 1,000. */
function store() {
  const early = session('7', 0, 500);
  const older = cloneRecords([forcedFoldRecord(early.sessionId, 1, early.startedAt)], early);
  const recent = statRecords([session('2', 1, 1000)], () => ({ grade: 'correct', hinted: false }));
  return {
    records: [...older.records, ...recent.records],
    sessions: [older.session, ...recent.sessions],
    recent: recent.records,
  };
}

const FRACTIONS: Record<StyleStatKey, (c: StyleCounts) => [number, number]> = {
  vpip: (c) => [c.voluntary, c.handsDealt],
  pfr: (c) => [c.preflopRaised, c.handsDealt],
  aggression: (c) => [c.postflopAggressive, c.postflopAggressive + c.postflopCalls],
  wtsd: (c) => [c.showdowns, c.sawFlop],
  wsd: (c) => [c.showdownsWon, c.showdowns],
};

/** Values, ranges and labels at 6-max from the records' summed counts. */
function expected(records: ReturnType<typeof store>['recent']) {
  const counts = records.reduce(
    (sum, r) => addStyleCounts(sum, handStyleCounts(r, r.userSeat)),
    EMPTY_STYLE_COUNTS,
  );
  const rows = STYLE_STAT_KEYS.map((key) => {
    const range = HEALTHY_RANGES['6-max'][key];
    const tenths = statTenths(...FRACTIONS[key](counts));
    return {
      value: tenths === null ? '—' : `${(tenths / 10).toFixed(1)}%`,
      range: `healthy ${range.low}–${range.high}%`,
      label: rangeLabel(tenths, range),
    };
  });
  return { rows, inRange: rows.filter((r) => r.label === 'in range').length };
}

async function seed(page: Page) {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  const { records, sessions, recent } = store();
  await page.evaluate(seedStoredSessions, sessions);
  await page.evaluate(seedStoredRecords, records);
  return recent;
}

async function openStatistics(page: Page) {
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Statistics/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeFocused();
  await expect(page.locator('.stats-totals')).toHaveText('1,500 hands over 2 sessions');
}

const tableSize = (page: Page) => page.getByRole('combobox', { name: 'Table size' });

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Not laid out');
  return rect;
}

test('Statistics shows style stats over the last 1,000 hands against healthy ranges', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const recent = await seed(page);
  await openStatistics(page);

  const style = region(page);
  const tiles = style.locator('.stats-style-tile');
  const count = style.locator('.stats-style-count');
  await expect(style).toBeVisible();
  await expect(style.getByRole('heading', { level: 2, name: TITLE })).toBeVisible();
  // TASK-11.10: under All, the only size played (6-max) shows its own block.
  await expect(style.locator('.stats-style-block')).toHaveCount(1);
  await expect(style.locator('.stats-style-basis')).toHaveText('6-max · last 1,000 hands');
  await expect(tiles).toHaveCount(5);
  await expect(count).toHaveText(styleCountText(expected(recent).inRange));
  await expect(style.locator('.stats-style-note')).toHaveCount(0);

  await tableSize(page).selectOption({ label: '6-max' });
  const { rows, inRange } = expected(recent);
  await expect(style.locator('.stats-style-basis')).toHaveText('6-max · last 1,000 hands');
  await expect(tiles.locator('.stats-style-name')).toHaveText(NAMES);
  await expect(tiles.locator('.stats-style-value')).toHaveText(rows.map((r) => r.value));
  await expect(tiles.locator('.stats-style-range')).toHaveText(rows.map((r) => r.range));
  await expect(tiles.locator('.stats-style-label')).toHaveText(rows.map((r) => r.label));
  await expect(count).toHaveText(styleCountText(inRange));
  await expect(style.locator('.stats-style-note')).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  await tableSize(page).selectOption({ label: 'Full ring' });
  await expect(style.locator('.stats-style-basis')).toHaveText('Full ring · no hands');
  await expect(tiles.locator('.stats-style-value')).toHaveText(NAMES.map(() => '—'));
  await expect(tiles.locator('.stats-style-label')).toHaveText(NAMES.map(() => 'not enough data'));
  await expect(count).toHaveText('0 of 5 in range (goal: 4)');

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('style tiles fit at 1280x720 with default and wide fonts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await seed(page);
  for (const [font, css] of FONTS) {
    await openStatistics(page);
    if (css !== null) await page.addStyleTag({ content: css });
    await tableSize(page).selectOption({ label: '6-max' });
    const style = region(page);
    const tiles = style.locator('.stats-style-tile');
    await expect(tiles).toHaveCount(5);
    await style.scrollIntoViewIfNeeded();

    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth, font).toBeLessThanOrEqual(1280);
    const section = await box(style);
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
});
