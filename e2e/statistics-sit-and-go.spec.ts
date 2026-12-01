import { expect, test, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../src/table/session';
import type { SessionRecord } from '../src/table/session-record';
import { cashPool, cloneRecords, cloneSitAndGo, sitAndGoPool } from '../tests/support/stat-records';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredRecords, seedStoredSessions } from './support/hand-records';

// TASK-11.9: the Sit-and-go results card per trend group.

const ORIGIN = 'http://localhost:4173';

test.use({ timezoneId: 'America/New_York' });

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });

/** 500 cash hands, then three 6-player sit-and-gos ending 2nd, 4th and 2nd at hands 650, 850 and 1,000. */
function store(): { records: HandRecord[]; sessions: SessionRecord[] } {
  const cash = cashPool(CASH_STAKES[2] as Stake, 3);
  const sng = sitAndGoPool(3);
  const layout = [
    { id: '1', hands: 500 },
    { id: 'a', hands: 150, finish: 2 },
    { id: 'b', hands: 200, finish: 4 },
    { id: 'c', hands: 150, finish: 2 },
  ];
  const records: HandRecord[] = [];
  const sessions: SessionRecord[] = [];
  layout.forEach(({ id, hands, finish }, i) => {
    const session = {
      sessionId: id.repeat(32),
      startedAt: new Date(Date.UTC(2026, 10, 12, 14 + i)),
      hands,
      ended: true,
    };
    const cloned =
      finish === undefined ? cloneRecords(cash, session) : cloneSitAndGo(sng, session, finish);
    records.push(...cloned.records);
    sessions.push(cloned.session);
  });
  return { records, sessions };
}

test('Statistics shows sit-and-go results per trend group', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

  const { records, sessions } = store();
  await page.evaluate(seedStoredSessions, sessions);
  await page.evaluate(seedStoredRecords, records);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Statistics/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeFocused();

  const card = page.getByRole('region', { name: 'Sit-and-go results' });
  const row = (group: string | RegExp) => card.getByRole('row', { name: group });
  await expect(card.getByRole('columnheader')).toHaveText([
    'Group',
    'Average finish',
    'Sit-and-gos',
  ]);
  await expect(row('Hands 501–1,000').getByRole('cell')).toHaveText(['2.7', '3']);
  await expect(row('Hands 1–500').getByRole('cell')).toHaveText(['—', '0']);
  await expect(
    card.getByText('Lower is better. 1.0 means you won every sit-and-go.'),
  ).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  await page.getByRole('combobox', { name: 'Group by' }).selectOption({ label: 'Session' });
  await expect(card.getByRole('row')).toHaveCount(5);
  await expect(row(/^Session 3, /).getByRole('cell')).toHaveText(['4.0', '1']);
  await expect(row(/^Session 2, /).getByRole('cell')).toHaveText(['2.0', '1']);
  await expectNoSeriousAxeViolations(page);

  await page.getByRole('combobox', { name: 'Game type' }).selectOption({ label: 'Cash' });
  await expect(page.locator('.stats-totals')).toHaveText('500 hands over 1 session');
  await expect(card).toHaveCount(0);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
