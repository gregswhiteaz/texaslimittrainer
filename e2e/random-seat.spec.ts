import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  advanceToHand,
  header,
  playToResult,
  storedRecords,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock, runUntilMyTurn } from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];
/** Words 5, 3 at 6 players: the user at seat 4, the button at seat 2 (spec §5). */
const SEATING = [5, 3];

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const newGame = (page: Page) => page.getByRole('button', { name: /^New game/ });
const youRow = (page: Page) =>
  page.locator('section[aria-labelledby="config-opponents"] li').filter({ hasText: /^You/ });

interface CountWindow {
  __seatingRequests: number;
}

/** Init script: counts every 2-word Uint32Array request (one seating draw). */
function countSeatingRequests(): void {
  const w = window as unknown as CountWindow;
  w.__seatingRequests = 0;
  const original = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = ((array: ArrayBufferView<ArrayBuffer>) => {
    if (array instanceof Uint32Array && array.length === 2) w.__seatingRequests += 1;
    return original(array);
  }) as typeof crypto.getRandomValues;
}

const seatingRequests = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as CountWindow).__seatingRequests);

async function open(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(stubSeatingWords, SEATING);
  await page.addInitScript(countSeatingRequests);
  await page.goto('/');
  await newGame(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
}

async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const b = await locator.boundingBox();
  if (b === null) throw new Error('no bounding box');
  return b;
}

test('a session drawn at seat 4 with the button on 2 seats the user at the bottom centre with blinds from seats 3 and 4', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await open(page);

  await expect(youRow(page)).toHaveText(/^You\s*Seat chosen at random each session$/);
  await axeWithPausedClock(page);

  await button(page, 'Start game').click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await runUntilMyTurn(page);

  const user = page.locator('li[data-user]');
  await expect(user).toHaveAttribute('data-seat', '4');
  const felt = await box(page.locator('.table-felt'));
  const mine = await box(user);
  expect(Math.abs(mine.x + mine.width / 2 - (felt.x + felt.width / 2))).toBeLessThanOrEqual(2);
  const others = page.locator('li[data-seat]:not([data-user])');
  expect(await others.count()).toBe(5);
  for (const other of await others.all()) {
    const theirs = await box(other);
    expect(theirs.y + theirs.height).toBeLessThan(mine.y + mine.height);
  }
  await expect(page.locator('[data-part="dealer"]')).toHaveCount(1);
  await expect(page.locator('li[data-seat="2"] [data-part="dealer"]')).toHaveCount(1);
  await expect(user.locator('[data-part="position"]')).toHaveText('Big blind');
  await axeWithPausedClock(page);

  await expect
    .poll(async () => (await storedSessions(page))[0]?.config)
    .toMatchObject({
      userSeat: 4,
      button: 2,
    });

  await playToResult(page, 1, fakeSlice(page));
  await expect.poll(async () => (await storedRecords(page)).length).toBeGreaterThan(0);
  const [record] = await storedRecords(page);
  expect(record).toMatchObject({ button: 2, userSeat: 4 });
  const actions = (record?.actions ?? []) as { seat: number; type: string }[];
  expect(actions.slice(0, 2).map(({ seat, type }) => [seat, type])).toEqual([
    [3, 'small-blind'],
    [4, 'big-blind'],
  ]);

  expect(await seatingRequests(page)).toBe(1);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('seating is drawn for each new session and kept on resume', async ({ page }) => {
  await open(page);
  await button(page, 'Start game').click();
  await advanceToHand(page, 1, fakeSlice(page));
  await expect(page.locator('li[data-user]')).toHaveAttribute('data-seat', '4');
  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
  const first = (await storedSessions(page))[0];

  await button(page, 'Home').click();
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toHaveText(/^Cash · 6 players · \$4\/\$8 · Hand #/);
  await expect(page.locator('li[data-user]')).toHaveAttribute('data-seat', '4');
  expect(await seatingRequests(page)).toBe(1);

  await button(page, 'Home').click();
  await newGame(page).click();
  await button(page, 'Start game').click();
  await button(page, 'End session and start').click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await expect
    .poll(async () => (await storedSessions(page)).some((s) => s.sessionId !== first?.sessionId))
    .toBe(true);
  const fresh = (await storedSessions(page)).find((s) => s.sessionId !== first?.sessionId);
  expect(fresh?.config).toMatchObject({ userSeat: 4, button: 2 });
  expect(await seatingRequests(page)).toBe(2);
});
