import { expect, test } from '@playwright/test';
import type { SessionReport } from '../src/table/session-report';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredReports } from './support/hand-records';

// TASK-10.12: a stored sit-and-go report shows the finishing position as its result (REQ-044.1).

const ORIGIN = 'http://localhost:4173';

const SNG: SessionReport = {
  sessionId: '3'.repeat(32),
  startedAt: '2026-11-21T08:00:00.000Z',
  endedAt: '2026-11-21T10:00:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
  finishingPosition: 3,
};

test('a stored sit-and-go report shows the finishing position as its result', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const menu = page.getByRole('navigation', { name: 'Main menu' });

  await page.goto('/');
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredReports, [SNG]);
  await page.reload();
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');

  await page
    .getByRole('region', { name: 'Last session' })
    .getByRole('button', { name: 'Open session report' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Session report' })).toBeFocused();
  await expect(page.locator('.report-header-line')).toHaveText(
    'Sit-and-go · 6 players · 20/40 · 47 hands',
  );
  await expect(page.locator('.report-kpi dt')).toHaveText(['Result']);
  await expect(page.locator('.report-kpi dd')).toHaveText(['3rd of 6']);
  await expect(page.getByText('BB/100')).toHaveCount(0);
  await expect(page.getByText('Rebuys')).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
