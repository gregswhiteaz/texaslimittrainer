import { expect, test } from '@playwright/test';
import { storedSessions } from './support/hand-records';
import { axeWithPausedClock, installPausedClock, runUntil } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { enabledActions, header, seatItems } from './support/table-locators';

const ORIGIN = 'http://localhost:4173';

test('Start game opens a 6-player sit-and-go at 1,500 chips that posts blinds 10 and 20', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, [0x9e3779b9, 1, 2, 3]);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('radio', { name: 'Sit-and-go', exact: true }).check();
  await expect(page.getByLabel('Players at the table')).toHaveValue('6');
  await page.getByRole('button', { name: 'Start game', exact: true }).click();

  // (a) The header names the game, the table size, level 1, its limits and the hands to the next level.
  await expect(header(page)).toHaveText(
    /^Sit-and-go · 6 players · Level 1 · 20\/40 · 10 hands to next level · Hand #1/,
  );

  // (b) You and 5 bots, each at 1,500 chips before anything is played.
  await expect(seatItems(page)).toHaveCount(6);
  const user = seatItems(page).and(page.locator('li[data-user]'));
  await expect(user).toHaveCount(1);
  await expect(user.locator('[data-part="name"]')).toHaveText('You');
  const stacks = seatItems(page).locator('[data-part="stack"]');
  await expect(stacks).toHaveCount(6);
  expect(await stacks.allInnerTexts()).toEqual(Array.from({ length: 6 }, () => '1,500'));

  // (c) The first two Action log entries post the small blind 10 and the big blind 20.
  await runUntil(page, async () => (await enabledActions(page).count()) > 0, {
    label: 'not the user’s turn',
  });
  const entries = page.getByRole('region', { name: 'Action log' }).getByRole('listitem');
  await expect(entries.nth(0)).toHaveText(/^(\S+ posts|You post) small blind 10$/);
  await expect(entries.nth(1)).toHaveText(/^(\S+ posts|You post) big blind 20$/);

  // (d) The start record: sit-and-go, 6 players, no stake or buy-in, 1,500 a seat.
  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
  const [record] = await storedSessions(page);
  const config = record?.config as Record<string, unknown>;
  expect(config.gameType).toBe('sit-and-go');
  expect(config.players).toBe(6);
  expect('stake' in config).toBe(false);
  expect(record?.rebuys).toBe(0);
  expect(record?.level).toBe(1);
  const seats = record?.seats as { stack: number }[];
  expect(seats).toHaveLength(6);
  for (const seat of seats) expect(seat.stack).toBe(1500);
  const json = JSON.stringify(record);
  expect(json).not.toContain('"stake"');
  expect(json).not.toContain('"buyIn"');

  // (e) Accessible, and (f) nothing but the app's own files.
  await axeWithPausedClock(page);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
