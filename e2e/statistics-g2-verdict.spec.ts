import { expect, test, type Locator, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import { statRecords, type DecisionGrade } from '../tests/support/stat-records';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredRecords, seedStoredSessions } from './support/hand-records';

// TASK-11.11: the G-2 verdict on the Statistics screen once 5,000 hands are stored, whatever the filter.

const ORIGIN = 'http://localhost:4173';
const MET =
  'G-2 goal met: 3.1 Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of 6.2.';

/** Forced wide fonts stand in for Linux's wider system fonts (copied from review-labels.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const MAJOR: DecisionGrade = { grade: 'major', hinted: false };
const CORRECT: DecisionGrade = { grade: 'correct', hinted: false };

// Five sessions of 1,000, started an hour apart in an order that differs from sessionId order: 62 unhinted Majors
// (plus 20 hinted) in the first-started, 100 in each middle one, 31 in the last-started.
const { records, sessions } = statRecords(
  ['7', '2', '9', '4', '5'].map((id, i) => ({
    sessionId: id.repeat(32),
    startedAt: new Date(Date.UTC(2026, 10, 1, i)),
    hands: 1000,
    ended: true,
  })),
  (s, n, d) => {
    if (s === 0 && d === 1 && n > 100 && n <= 120) return { grade: 'major', hinted: true };
    const majors = s === 0 ? 62 : s === 4 ? 31 : 100;
    return d === 0 && n <= majors ? MAJOR : CORRECT;
  },
);
const FIRST_4999 = records.slice(0, 4999);
const LAST = records.slice(4999);

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const majorCard = (page: Page) => page.getByRole('region', { name: 'Major errors per 100 hands' });

async function seed(page: Page, chunk: readonly HandRecord[]): Promise<void> {
  for (let i = 0; i < chunk.length; i += 1000) {
    await page.evaluate(seedStoredRecords, chunk.slice(i, i + 1000));
  }
}

async function openStatistics(page: Page): Promise<void> {
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Statistics/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeFocused();
}

async function seedAll(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, sessions);
  await seed(page, records);
}

async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Not laid out');
  return rect;
}

test('Statistics shows the G-2 verdict from 5,000 stored hands whatever the filter', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, sessions);
  await seed(page, FIRST_4999);

  await openStatistics(page);
  await expect(page.locator('.stats-totals')).toHaveText('4,999 hands over 5 sessions');
  await expect(majorCard(page).locator('.stats-g2-verdict')).toHaveCount(0);
  await expect(page.getByText('G-2 goal')).toHaveCount(0);

  await seed(page, LAST);
  await openStatistics(page);
  await expect(page.locator('.stats-totals')).toHaveText('5,000 hands over 5 sessions');
  const verdict = majorCard(page).locator('.stats-g2-verdict');
  await expect(verdict).toHaveText(MET);
  await expect(verdict).toBeVisible();
  await expect(
    majorCard(page).getByText('Dashed line: half your first-1,000 rate (G-2)'),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Big bets won per 100 hands' })
      .getByText('Dashed line: break-even (G-3)', { exact: true }),
  ).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  const tableSize = page.getByRole('combobox', { name: 'Table size' });
  const gameType = page.getByRole('combobox', { name: 'Game type' });
  await tableSize.selectOption({ label: 'Heads-up' });
  await expect(majorCard(page).getByText('Play your first hand to see trends.')).toBeVisible();
  await expect(verdict).toHaveText(MET);
  await expect(verdict).toBeVisible();

  await tableSize.selectOption({ label: '6-max' });
  await gameType.selectOption({ label: 'Cash' });
  await expect(verdict).toHaveText(MET);
  await expect(verdict).toBeVisible();

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('the G-2 verdict fits at 1280x720 with default and wide fonts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await seedAll(page);
  for (const [font, css] of FONTS) {
    await openStatistics(page);
    if (css !== null) await page.addStyleTag({ content: css });
    const card = majorCard(page);
    const verdict = card.locator('.stats-g2-verdict');
    await expect(verdict).toHaveText(MET);
    await verdict.scrollIntoViewIfNeeded();

    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth, font).toBeLessThanOrEqual(1280);
    const section = await box(card);
    const rect = await box(verdict);
    expect(rect.x, font).toBeGreaterThanOrEqual(section.x);
    expect(rect.y, font).toBeGreaterThanOrEqual(section.y);
    expect(rect.x + rect.width, font).toBeLessThanOrEqual(section.x + section.width);
    expect(rect.y + rect.height, font).toBeLessThanOrEqual(section.y + section.height);
    const fits = await verdict.evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits, font).toBe(true);
  }
});
