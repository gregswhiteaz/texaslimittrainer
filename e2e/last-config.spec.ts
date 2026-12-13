import { expect, test, type Page } from '@playwright/test';
import { configForLineUp, DEFAULT_SESSION_CONFIG, seatSession } from '../src/table/session';
import { sessionRecord } from '../src/table/session-record';
import { header, readStore, seedStoredSessions, storedSessions } from './support/hand-records';
import { axeWithPausedClock } from './support/paused-clock';
import { delayMessageChannels, flush } from './support/paused-clock';

// TASK-2.10: Game Config pre-fills the last started session's values (REQ-012.1, REQ-012.2).

const ORIGIN = 'http://localhost:4173';
const NOW = new Date('2026-11-28T12:00:00.000Z').getTime();

const AC1 = {
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  preset: 'Tough',
  styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
};
const AC1_ROWS = [
  'Seat 1 Ava Maniac',
  'Seat 2 Ben Tight-aggressive',
  'Seat 3 Cal Tight-aggressive',
  'Seat 4 Dee Tight-aggressive',
  'Seat 5 Eli Tight-aggressive',
  'Seat 6 Fay Rock',
  'Seat 7 Gus Tight-aggressive',
  'Seat 8 Hal Tight-aggressive',
];
const DEFAULT_ROWS = [
  'Seat 1 Ava Tight-aggressive',
  'Seat 2 Ben Calling station',
  'Seat 3 Cal Maniac',
  'Seat 4 Dee Rock',
  'Seat 5 Eli Tight-aggressive',
];
const LAST_READ_ERROR = 'Last configuration could not be read';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const newGame = (page: Page) => page.getByRole('button', { name: /^New game/ });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const configHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'New game' });
const gameType = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const preset = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Line-up' }).getByRole('radio', { name, exact: true });
const styleSelect = (page: Page, name: string) =>
  page.getByRole('combobox', { name: `Style for ${name}`, exact: true });
const opponents = (page: Page) =>
  page.locator('section[aria-labelledby="config-opponents"] li').filter({ hasNotText: /^You/ });
const speed = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Speed' }).getByRole('radio', { name, exact: true });
const playersSelect = (page: Page) => page.getByLabel('Players at the table');
const stakeSelect = (page: Page) => page.getByLabel('Stakes (small bet / big bet)');
const fieldValue = (page: Page, name: string) =>
  page
    .locator('.config-fields > div')
    .filter({ has: page.locator('dt', { hasText: name }) })
    .locator('dd');
const selectedText = (select: ReturnType<Page['getByLabel']>) =>
  select.evaluate((el: HTMLSelectElement) => el.selectedOptions[0]?.textContent);
const dialog = (page: Page) => page.getByRole('dialog', { name: 'End your paused session?' });

/** Each Opponents row as "Seat n Name <selected style label>". */
function rowTexts(page: Page): Promise<string[]> {
  return opponents(page).evaluateAll((lis) =>
    lis.map((li) =>
      [
        ...[...li.querySelectorAll('span')].map((s) => s.textContent ?? ''),
        li.querySelector('select')?.selectedOptions[0]?.textContent ?? '',
      ].join(' '),
    ),
  );
}

/** Runs in the page: the meta record under `key` in tlh-trainer (already created by the app). */
function readMeta(key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction('meta', 'readonly').objectStore('meta').get(key);
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

/** Runs in the page: puts `value` under `key` in tlh-trainer/meta (already created by the app). */
function seedMeta([key, value]: [string, unknown]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('meta', 'readwrite');
      transaction.objectStore('meta').put(value, key);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

const storedLast = (page: Page) => page.evaluate(readMeta, 'lastConfig');

async function launch(page: Page): Promise<void> {
  // Opt-in forced lag (`TLH_E2E_MC_LAG=<ms>`), as in installPausedClock, to reproduce a slow page.
  const lag = Number(process.env.TLH_E2E_MC_LAG);
  if (Number.isInteger(lag) && lag > 0) await page.addInitScript(delayMessageChannels, lag);
  await page.clock.install({ time: NOW });
  await page.clock.pauseAt(NOW + 1000);
  await page.goto('/');
  await expect(homeHeading(page)).toBeVisible();
}

/** From a loaded app: stores `value` as the last configuration and reloads. */
async function reloadWithLast(page: Page, value: unknown): Promise<void> {
  // Lets the loaded page's launch read of the store run before the seed write lands.
  await flush(page);
  await page.evaluate(seedMeta, ['lastConfig', value] as [string, unknown]);
  await page.reload();
  await expect(homeHeading(page)).toBeVisible();
}

async function openGameConfig(page: Page): Promise<void> {
  await newGame(page).click();
  await expect(configHeading(page)).toBeVisible();
}

/** From the Table: the Home control, then New game. */
async function homeThenNewGame(page: Page): Promise<void> {
  await button(page, 'Home').click();
  await expect(homeHeading(page)).toBeVisible();
  await openGameConfig(page);
}

async function expectAc1(page: Page): Promise<void> {
  await expect(gameType(page, 'Cash game')).toBeChecked();
  expect(await selectedText(playersSelect(page))).toBe('9');
  expect(await selectedText(stakeSelect(page))).toBe('$10 / $20');
  await expect(preset(page, 'Tough')).toBeChecked();
  await expect.poll(() => rowTexts(page)).toEqual(AC1_ROWS);
  await expect(speed(page, 'Rapid')).toBeChecked();
}

async function expectDefaults(page: Page): Promise<void> {
  await expect(gameType(page, 'Cash game')).toBeChecked();
  expect(await selectedText(playersSelect(page))).toBe('6 (6-max)');
  expect(await selectedText(stakeSelect(page))).toBe('$4 / $8');
  await expect(preset(page, 'Mixed')).toBeChecked();
  await expect.poll(() => rowTexts(page)).toEqual(DEFAULT_ROWS);
  await expect(speed(page, 'Rapid')).toBeChecked();
}

/** Sit-and-go, 3 players, Soft: the user sits at seat 3. */
async function expectSitAndGo3(page: Page): Promise<void> {
  await expect(gameType(page, 'Sit-and-go')).toBeChecked();
  await expect(stakeSelect(page)).toHaveCount(0);
  expect(await selectedText(playersSelect(page))).toBe('3');
  await expect(preset(page, 'Soft')).toBeChecked();
  await expect
    .poll(() => rowTexts(page))
    .toEqual(['Seat 1 Ava Calling station', 'Seat 2 Ben Rock']);
}

/** Changes every field away from the sit-and-go 3-player Soft values. */
async function changeEverything(page: Page): Promise<void> {
  await gameType(page, 'Cash game').check();
  await playersSelect(page).selectOption({ label: '10 (full ring)' });
  await stakeSelect(page).selectOption({ label: '$20 / $40' });
  await preset(page, 'Tough').check();
  await styleSelect(page, 'Ava').selectOption({ label: 'Rock' });
  await expect(styleSelect(page, 'Ava')).toHaveValue('Rock');
}

test("game config shows the last started session's game type, size, stake, preset and seat styles", async ({
  page,
}) => {
  await launch(page);
  await openGameConfig(page);
  await playersSelect(page).selectOption({ label: '9' });
  await stakeSelect(page).selectOption({ label: '$10 / $20' });
  await preset(page, 'Tough').check();
  await styleSelect(page, 'Fay').selectOption({ label: 'Rock' });
  await button(page, 'Start game').click();
  await expect(header(page)).toHaveText('Cash · 9 players · $10/$20 · Hand #1');
  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);

  await homeThenNewGame(page);
  await expectAc1(page);
  expect(await storedLast(page)).toEqual(AC1);
  await axeWithPausedClock(page);

  await page.reload();
  await expect(homeHeading(page)).toBeVisible();
  await openGameConfig(page);
  await expectAc1(page);
});

test('a fresh install shows cash game, 6 players, $4 / $8, the mixed seats and rapid', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await launch(page);
  await openGameConfig(page);
  await expectDefaults(page);

  await playersSelect(page).selectOption({ label: '9' });
  await button(page, 'Cancel').click();
  await expect(homeHeading(page)).toBeVisible();
  expect(await storedLast(page)).toBeUndefined();
  for (const value of await page.evaluate(readStore, 'meta')) {
    if (Object.keys(value as object).join() === 'version') continue; // TASK-13.8 Q-5: the appVersion record
    expect(Object.keys(value as object)).toEqual(['granted']);
  }

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('resuming an older paused session or cancelling game config keeps the last started values', async ({
  page,
}) => {
  await launch(page);
  const older = new Date(NOW - 3_600_000);
  const recordB = sessionRecord(
    { ...seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed')), handNumber: 3 },
    { sessionId: 'b'.repeat(32), startedAt: older, updatedAt: new Date(NOW - 1_800_000) },
  );
  await page.evaluate(seedStoredSessions, [recordB]);
  await reloadWithLast(page, AC1);

  // AC#3: resuming B does not change the last configuration.
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toHaveText(/^Cash · 6 players · \$4\/\$8 · Hand #/);
  await homeThenNewGame(page);
  await expectAc1(page);
  expect(await storedLast(page)).toEqual(AC1);

  // A sit-and-go 3-player Soft start (ending the paused B) becomes the last configuration.
  await gameType(page, 'Sit-and-go').check();
  await playersSelect(page).selectOption({ label: '3' });
  await preset(page, 'Soft').check();
  await button(page, 'Start game').click();
  await button(page, 'End session and start').click();
  await expect(header(page)).toHaveText(/^Sit-and-go · 3 players · /);
  await expect
    .poll(async () => (await storedSessions(page)).some((s) => s.sessionId !== recordB.sessionId))
    .toBe(true);
  const started = {
    gameType: 'sit-and-go',
    players: 3,
    preset: 'Soft',
    styles: ['Calling station', 'Rock'],
  };
  expect(await storedLast(page)).toEqual(started);

  // AC#4: Cancel, ← Home and a cancelled end-session dialog keep it.
  await homeThenNewGame(page);
  await expectSitAndGo3(page);
  await changeEverything(page);
  await button(page, 'Cancel').click();
  await openGameConfig(page);
  await expectSitAndGo3(page);

  await changeEverything(page);
  await button(page, '← Home').click();
  await openGameConfig(page);
  await expectSitAndGo3(page);

  await changeEverything(page);
  await button(page, 'Start game').click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog(page)).toBeHidden();
  await button(page, 'Cancel').click();
  await openGameConfig(page);
  await expectSitAndGo3(page);
  expect(await storedLast(page)).toEqual(started);

  // End session and start writes the new values.
  await playersSelect(page).selectOption({ label: '9' });
  await button(page, 'Start game').click();
  await button(page, 'End session and start').click();
  await expect(header(page)).toHaveText(/^Sit-and-go · 9 players · /);
  const nine = {
    gameType: 'sit-and-go',
    players: 9,
    preset: 'Soft',
    styles: [
      'Calling station',
      'Rock',
      'Calling station',
      'Rock',
      'Calling station',
      'Rock',
      'Calling station',
      'Rock',
    ],
  };
  await expect.poll(() => storedLast(page)).toEqual(nine);
  await homeThenNewGame(page);
  await expect(gameType(page, 'Sit-and-go')).toBeChecked();
  expect(await selectedText(playersSelect(page))).toBe('9');
  await expect(preset(page, 'Soft')).toBeChecked();
});

test('a stored sit-and-go is selected and a stored stake outside the list falls back to $4 / $8', async ({
  page,
}) => {
  await launch(page);
  await reloadWithLast(page, {
    gameType: 'sit-and-go',
    players: 4,
    preset: 'Soft',
    styles: ['Calling station', 'Rock', 'Calling station'],
  });
  await openGameConfig(page);
  await expect(gameType(page, 'Sit-and-go')).toBeChecked();
  await expect(stakeSelect(page)).toHaveCount(0);
  expect(await selectedText(playersSelect(page))).toBe('4');
  await expect(preset(page, 'Soft')).toBeChecked();
  await gameType(page, 'Cash game').check();
  expect(await selectedText(stakeSelect(page))).toBe('$4 / $8');

  await reloadWithLast(page, {
    gameType: 'cash',
    players: 6,
    stake: { smallBet: 5, bigBet: 10 },
    preset: 'Mixed',
    styles: ['TAG', 'Calling station', 'Maniac', 'Rock', 'TAG'],
  });
  await openGameConfig(page);
  expect(await selectedText(stakeSelect(page))).toBe('$4 / $8');
  await expect(stakeSelect(page).locator('option', { hasText: '$5 / $10' })).toHaveCount(0);
  await expect(fieldValue(page, 'Buy-in')).toHaveText('$160 (20 big bets)');
  await button(page, 'Start game').click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #1');
  await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
  const [session] = await storedSessions(page);
  expect((session?.config as { stake?: unknown }).stake).toEqual({ smallBet: 4, bigBet: 8 });
});

test('an invalid stored last configuration shows the defaults and the next start replaces it', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await launch(page);
  await reloadWithLast(page, { gameType: 'cash', players: 6, preset: 'Mixed', styles: ['TAG'] });
  await openGameConfig(page);
  await expectDefaults(page);
  // The app reads the last configuration once per page load. The flush in reloadWithLast lets the first
  // page's read finish before the invalid record is written, so only the reloaded page logs the error.
  expect(errors.filter((e) => e.startsWith(LAST_READ_ERROR))).toHaveLength(1);

  await playersSelect(page).selectOption({ label: '4' });
  await button(page, 'Start game').click();
  await expect(header(page)).toHaveText('Cash · 4 players · $4/$8 · Hand #1');
  await expect
    .poll(() => storedLast(page))
    .toEqual({
      gameType: 'cash',
      players: 4,
      stake: { smallBet: 4, bigBet: 8 },
      preset: 'Mixed',
      styles: ['TAG', 'Calling station', 'Maniac'],
    });
});
