import { expect, test, type Page } from '@playwright/test';
import type { SessionReport } from '../src/table/session-report';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredReports } from './support/hand-records';

// TASK-10.19: a stored report reads its amounts and counts with thousands separators (REQ-060.4).

const ORIGIN = 'http://localhost:4173';

/** Forced wide fonts stand in for Linux's wider system fonts (copied from report-time.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const BASE = {
  sessionId: 'a'.repeat(32),
  startedAt: '2026-12-01T10:00:00.000Z',
  endedAt: '2026-12-01T20:00:00.000Z',
  players: 6,
} as const;

const CASH: SessionReport = {
  ...BASE,
  gameType: 'cash',
  stake: { smallBet: 600, bigBet: 1200 },
  handsPlayed: 12345,
  cash: { buyIn: 24000, rebuys: 1000, finalStack: 25258560, result: 1234560, bbPer100: 8.3 },
  playingMs: 36_000_000,
  errors: { major: 1, minor: 2 },
  leakCounts: [{ category: 'flop-facing-a-bet-call', decisions: 123456, errors: 61728, major: 1 }],
  hints: { hinted: 12345, decisions: 123456 },
};

const SIT_AND_GO: SessionReport = {
  ...BASE,
  gameType: 'sit-and-go',
  stake: { smallBet: 1000, bigBet: 2000 },
  handsPlayed: 1240,
  cash: null,
  finishingPosition: 2,
};

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const reportHeading = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Session report' });
const openReport = (page: Page) =>
  page
    .getByRole('region', { name: 'Last session' })
    .getByRole('button', { name: 'Open session report' });
const headerLine = (page: Page) => page.locator('.report-header-line');
const value = (page: Page, label: string) =>
  page
    .locator('.report-kpis > div')
    .filter({ has: page.locator('dt', { hasText: label }) })
    .locator('dd');

/** Opens Home, stores `report` as the only report and reloads so Home's Last session card shows it. */
async function seed(page: Page, report: SessionReport): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredReports, [report]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

async function open(page: Page): Promise<void> {
  await openReport(page).click();
  await expect(reportHeading(page)).toBeVisible();
}

test('a big stored report reads with thousands separators', async ({ page, browser }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await seed(page, CASH);
  await open(page);
  await expect(headerLine(page)).toHaveText('Cash · 6 players · $600/$1,200 · 12,345 hands');
  const expected: readonly (readonly [string, string])[] = [
    ['Result', '+$1,234,560'],
    ['BB/100', '+8.3'],
    ['Rebuys', '1,000'],
    ['Hands played', '12,345'],
    ['Hints used', '12,345 of 123,456 decisions (10.0%)'],
    ['Hands per hour', '1,235'],
  ];
  for (const [label, text] of expected) await expect(value(page, label), label).toHaveText(text);
  await expect(page.locator('.report-leak-evidence')).toHaveText([
    '61,728 of 123,456 flop calls graded as errors',
  ]);
  await expectNoSeriousAxeViolations(page);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));

  const context = await browser.newContext();
  try {
    const fresh = await context.newPage();
    await seed(fresh, SIT_AND_GO);
    await open(fresh);
    await expect(headerLine(fresh)).toHaveText(
      'Sit-and-go · 6 players · 1,000/2,000 · 1,240 hands',
    );
    expect(await fresh.locator('main').textContent()).not.toContain('$');
  } finally {
    await context.close();
  }
});

test('the grouped report fits at 1280 x 720 with default and wide fonts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await seed(page, CASH);
  for (const [font, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    await open(page);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await expect(headerLine(page), font).toHaveText(/12,345 hands$/);
    const scroll = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(scroll, `${font}: horizontal scroll`).toBeLessThanOrEqual(0);
    const clipped = await page
      .locator('.report-kpis dd, .report-leak-evidence, .report-header-line')
      .evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
    expect(clipped, `${font}: elements`).toHaveLength(11);
    for (const overflow of clipped) expect(overflow, `${font}: clipped`).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: 'Back to Home' }).click();
    await expect(menu(page)).toBeVisible();
  }
});
