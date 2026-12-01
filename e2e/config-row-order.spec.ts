import { expect, test, type Page } from '@playwright/test';
import { header } from './support/hand-records';
import { axeWithPausedClock } from './support/paused-clock';
import { stubReplayWords, stubSeatingWords } from './support/table-harness-bundle';

const WORDS = [0x9e3779b9, 1, 2, 3];

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const opponents = (page: Page) =>
  page.locator('section[aria-labelledby="config-opponents"] li').filter({ hasNotText: /^You/ });

async function open(page: Page, seating: readonly number[]): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(stubSeatingWords, seating);
  await page.goto('/');
  await page.getByRole('button', { name: /^New game/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
}

/** Each Opponents row as "Seat k Name <selected style label>". */
async function rowTexts(page: Page): Promise<string[]> {
  return opponents(page).evaluateAll((lis) =>
    lis.map((li) =>
      [
        ...[...li.querySelectorAll('span')].map((s) => s.textContent ?? ''),
        li.querySelector('select')?.selectedOptions[0]?.textContent ?? '',
      ].join(' '),
    ),
  );
}

/** The table's bot names ordered clockwise from the user: by (seat - userSeat + n) mod n. */
async function botsClockwiseAtTable(page: Page, n: number): Promise<string[]> {
  const userSeat = Number(await page.locator('li[data-user]').getAttribute('data-seat'));
  const bots = await page.locator('li[data-seat]:not([data-user])').evaluateAll((lis) =>
    lis.map((li) => ({
      seat: Number((li as HTMLElement).dataset.seat),
      name: li.querySelector('[data-part="name"]')?.textContent ?? '',
    })),
  );
  const distance = (seat: number) => (seat - userSeat + n) % n;
  return bots.sort((a, b) => distance(a.seat) - distance(b.seat)).map((b) => b.name);
}

const seatName = (page: Page, seat: number) =>
  page.locator(`li[data-seat="${seat}"] [data-part="name"]`);
const seatStyle = (page: Page, seat: number) =>
  page.locator(`li[data-seat="${seat}"] [data-part="style"]`);

test("row k's bot sits k seats clockwise from the user at 6 and 9 players", async ({ browser }) => {
  // Run 1: 6-max Mixed, words 5, 3 put the user at seat 4.
  const first = await browser.newContext();
  const page = await first.newPage();
  await open(page, [5, 3]);
  await page.getByRole('combobox', { name: 'Style for Cal', exact: true }).selectOption({
    label: 'Rock',
  });
  const rows = [
    'Seat 1 Ava Tight-aggressive',
    'Seat 2 Ben Calling station',
    'Seat 3 Cal Rock',
    'Seat 4 Dee Rock',
    'Seat 5 Eli Tight-aggressive',
  ];
  await expect.poll(() => rowTexts(page)).toEqual(rows);
  await axeWithPausedClock(page);

  await button(page, 'Start game').click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await expect(page.locator('li[data-user]')).toHaveAttribute('data-seat', '4');
  const sixMax = ['Ava', 'Ben', 'Cal', 'Dee', 'Eli'];
  for (const [i, seat] of [5, 6, 1, 2, 3].entries()) {
    await expect(seatName(page, seat)).toHaveText(sixMax[i] as string);
  }
  await expect(seatStyle(page, 1)).toHaveText('Rock');
  expect(await botsClockwiseAtTable(page, 6)).toEqual(rows.map((r) => r.split(' ')[2]));
  await first.close();

  // Run 2: 9 players Tough, words 7, 0 put the user at seat 3.
  const second = await browser.newContext();
  const tough = await second.newPage();
  await open(tough, [7, 0]);
  await tough.getByLabel('Players at the table').selectOption('9');
  await tough
    .getByRole('radiogroup', { name: 'Line-up' })
    .getByRole('radio', { name: 'Tough', exact: true })
    .check();
  const nine = ['Ava', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal'];
  const toughRows = nine.map(
    (name, i) => `Seat ${i + 1} ${name} ${i === 0 ? 'Maniac' : 'Tight-aggressive'}`,
  );
  await expect.poll(() => rowTexts(tough)).toEqual(toughRows);

  await button(tough, 'Start game').click();
  await expect(header(tough)).toHaveText('Cash · 9 players · $4/$8 · Hand #1');
  await expect(tough.locator('li[data-user]')).toHaveAttribute('data-seat', '3');
  for (const [i, seat] of [4, 5, 6, 7, 8, 9, 1, 2].entries()) {
    await expect(seatName(tough, seat)).toHaveText(nine[i] as string);
  }
  await expect(seatStyle(tough, 4)).toHaveText('Maniac');
  expect(await botsClockwiseAtTable(tough, 9)).toEqual(toughRows.map((r) => r.split(' ')[2]));
  await second.close();
});
