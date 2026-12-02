import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import {
  advanceToHand,
  playToResult,
  readStore,
  seedStoredSessions,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { buttonTabKey } from './support/keyboard';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import {
  actionCount,
  box,
  checkOrCall,
  clickAction,
  enabledActions,
  handOver,
  header,
  seatItems,
  tableSection,
  toActSeats,
} from './support/table-locators';

// TASK-12.3: Settings opens over the table without pausing or ending the session; play is frozen while it
// is open and resumes from the same point (REQ-050.5, REQ-050.7, REQ-050.8, REQ-057).

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const SESSION_ID = 'd'.repeat(32);
/** REQ-011.2: each Realistic bot waits 0.8–3.0 s before its action shows. */
const MIN_GAP_MS = 800;
const MAX_GAP_MS = 3000;
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/session-clock.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const settingsControl = (page: Page) =>
  page.locator('.table-header-actions').getByRole('button', { name: 'Settings', exact: true });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const closeControl = (page: Page) =>
  overlay(page).getByRole('button', { name: 'Close', exact: true });
const stylesToggle = (page: Page) =>
  overlay(page).getByRole('checkbox', { name: 'Show opponent styles at the table' });
const defaultSpeedRadio = (page: Page, name: string) =>
  overlay(page)
    .getByRole('group', { name: 'Default speed' })
    .getByRole('radio', { name, exact: true });
const clock = (page: Page) => page.locator('.table-clock');
const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const pageNow = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const storedSettings = (page: Page) =>
  page.evaluate(readStore, 'settings') as Promise<Record<string, unknown>[]>;
const benSeat = (page: Page) =>
  seatItems(page).filter({ has: page.locator('[data-part="name"]', { hasText: /^Ben$/ }) });

async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** From Home: New game, optionally Speed Realistic, Start game. */
async function startGame(page: Page, speed?: 'Realistic'): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  if (speed !== undefined) {
    await page
      .getByRole('radiogroup', { name: 'Speed', exact: true })
      .getByRole('radio', { name: speed, exact: true })
      .check();
  }
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
}

/** Opens the overlay with the header control and waits for the settings to be loaded. */
async function openOverlay(page: Page): Promise<void> {
  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(stylesToggle(page)).toBeEnabled();
}

async function closeOverlay(page: Page): Promise<void> {
  await closeControl(page).click();
  await expect(overlay(page)).toBeHidden();
  await expect(settingsControl(page)).toBeFocused();
}

/** Checks or calls at each of the user's turns until the user is to act on the turn street. */
async function playToMyTurnOnTheTurn(page: Page): Promise<void> {
  await runUntil(
    page,
    async () => {
      if ((await enabledActions(page).count()) === 0) return false;
      if ((await tableSection(page).getAttribute('data-street')) === 'turn') return true;
      await checkOrCall(page);
      return false;
    },
    { maxRealMs: 60_000, label: 'never my turn on the turn street' },
  );
}

/** Everything AC#2 lists, as shown. */
async function tableSnapshot(page: Page) {
  const seats = await seatItems(page).evaluateAll((lis) =>
    lis.map((li) => [
      li.getAttribute('data-seat'),
      li.querySelector('[data-part="stack"]')?.textContent ?? '',
    ]),
  );
  return {
    header: await header(page).textContent(),
    street: await tableSection(page).getAttribute('data-street'),
    board: await tableSection(page)
      .locator('[aria-label="Board"] svg[data-card]')
      .evaluateAll((svgs) => svgs.map((s) => s.getAttribute('data-card'))),
    seats,
    pot: await tableSection(page).locator('.table-pot, .table-pots').textContent(),
    toAct: await toActSeats(page).evaluateAll((lis) => lis.map((li) => li.dataset.seat)),
    actionCount: await actionCount(page),
  };
}

/** A paused cash session after `handsPlayed` hands with `playingMs` of play, last written at `now`. */
function seededSession(handsPlayed: number, playingMs: number, now: number): SessionRecord {
  return sessionRecord(
    { ...seatSession(), handNumber: handsPlayed + 1 },
    {
      sessionId: SESSION_ID,
      startedAt: new Date(now - playingMs),
      updatedAt: new Date(now),
      playingMs,
    },
  );
}

test.beforeEach(async ({ page }) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
});

test('settings opens over the table on my turn and closing shows the same hand with me still to act', async ({
  page,
}) => {
  await launch(page);
  await startGame(page);
  await playToMyTurnOnTheTurn(page);
  const before = await tableSnapshot(page);
  expect(before.board).toHaveLength(4);

  await openOverlay(page);
  await expect(overlay(page).getByRole('group', { name: 'Default speed' })).toBeVisible();
  await expect(stylesToggle(page)).toBeVisible();
  await expect(overlay(page).getByRole('button', { name: '← Home' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '← Home' })).toHaveCount(0);
  await expect(tableSection(page)).toBeVisible();
  await expect(tableSection(page).locator('[aria-label="Board"]')).toBeVisible();
  await expect(seatItems(page)).toHaveCount(6);

  await slices(page, 100);
  await closeOverlay(page);
  expect(await tableSnapshot(page)).toEqual(before);
  await expect(enabledActions(page).first()).toBeEnabled();
});

test('the session stays active with no report while settings is open', async ({ page }) => {
  await launch(page);
  await startGame(page);
  await playToResult(page, 1, fakeSlice(page));
  await advanceToHand(page, 2, fakeSlice(page));
  await runUntilMyTurn(page);
  const history = await page.evaluate(() => window.history.length);
  await expect
    .poll(async () => (await storedSessions(page)).map((s) => s.handsPlayed))
    .toEqual([1]);

  await openOverlay(page);
  const [session] = await storedSessions(page);
  const sessionId = session?.sessionId;
  expect(sessionId).toMatch(/^[0-9a-f]{32}$/);
  expect(session?.endedAt ?? null).toBeNull();
  expect((await storedReports(page)).filter((r) => r.sessionId === sessionId)).toEqual([]);
  expect(await page.evaluate(() => window.history.length)).toBe(history);
  await expect(tableSection(page)).toBeVisible();
  await expect(menu(page)).toHaveCount(0);

  await closeOverlay(page);
  await playToResult(page, 2, fakeSlice(page));
  await expect
    .poll(async () => (await storedSessions(page)).map((s) => [s.sessionId, s.handsPlayed]))
    .toEqual([[sessionId, 2]]);
  expect(await storedReports(page)).toEqual([]);
});

test('turning styles off in the overlay hides them on the same hand', async ({ page }) => {
  await launch(page);
  await startGame(page);
  await runUntilMyTurn(page);
  const styles = tableSection(page).locator('[data-part="style"]');
  await expect(styles).toHaveCount(5);
  const hand = await header(page).textContent();

  await openOverlay(page);
  await expect(stylesToggle(page)).toBeChecked();
  await stylesToggle(page).uncheck();
  await expect(stylesToggle(page)).not.toBeChecked();
  await closeOverlay(page);

  await expect(header(page)).toHaveText(hand ?? '');
  await expect(styles).toHaveCount(0);
  await expect
    .poll(async () => (await storedSettings(page)).map((s) => s.showOpponentStyles))
    .toEqual([false]);
});

test('tab stays inside the settings overlay and closing returns focus to the settings control', async ({
  page,
}) => {
  await launch(page);
  await startGame(page);
  await runUntilMyTurn(page);
  await openOverlay(page);
  await expect(closeControl(page)).toBeFocused();
  const key = await buttonTabKey(page);

  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const inside = el?.closest('dialog.settings-dialog') != null;
      const name =
        el instanceof HTMLInputElement
          ? `${el.type}${el.type === 'radio' ? `:${el.value}` : ''}`
          : (el?.className ?? '');
      return { inside, name };
    });
  for (const press of [key, `Shift+${key}`]) {
    await closeControl(page).focus();
    const visited = [(await focused()).name];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(press);
      const now = await focused();
      expect(now.inside, `${press} #${i + 1} left the overlay`).toBe(true);
      visited.push(now.name);
    }
    expect(visited).toEqual(
      expect.arrayContaining(['settings-dialog-close', 'radio:rapid', 'checkbox']),
    );
    const pairs = visited.slice(1).map((name, i) => `${visited[i]}>${name}`);
    expect(pairs).toContain(
      press === key
        ? 'settings-reset>settings-dialog-close'
        : 'settings-dialog-close>settings-reset',
    );
  }

  await page.keyboard.press('Escape');
  await expect(overlay(page)).toBeHidden();
  await expect(settingsControl(page)).toBeFocused();

  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(closeControl(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(overlay(page)).toBeHidden();
  await expect(settingsControl(page)).toBeFocused();
});

test('no bot acts while settings is open and the next bot acts at realistic pace after closing', async ({
  page,
}) => {
  await launch(page);
  await startGame(page, 'Realistic');
  await expect(benSeat(page)).toHaveCount(1);
  await runUntil(
    page,
    async () => {
      if ((await benSeat(page).filter({ hasText: 'To act' }).count()) > 0) return true;
      if ((await enabledActions(page).count()) > 0) await checkOrCall(page);
      return false;
    },
    { maxRealMs: 60_000, label: 'Ben never to act' },
  );
  const count = await actionCount(page);

  await openOverlay(page);
  await slices(page, 200);
  expect(await actionCount(page)).toBe(count);
  await expect(benSeat(page)).toContainText('To act');
  await expect(toActSeats(page)).toHaveCount(1);

  await closeControl(page).click();
  await expect(overlay(page)).toBeHidden();
  const closedAt = await pageNow(page);
  expect(await slicesUntil(page, async () => (await actionCount(page)) > count, 60)).toBe(true);
  const gap = (await pageNow(page)) - closedAt;
  expect(await actionCount(page)).toBe(count + 1);
  expect(gap).toBeGreaterThanOrEqual(MIN_GAP_MS);
  expect(gap).toBeLessThanOrEqual(MAX_GAP_MS);
});

test('the next hand is dealt 1.0 s after closing when settings opened 0.5 s into the auto-deal wait', async ({
  page,
}) => {
  await launch(page);
  await startGame(page);
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/ · Hand #1$/);
  await clickAction(page, 'Fold');
  expect(await slicesUntil(page, async () => (await handOver(page).count()) > 0)).toBe(true);
  await slices(page, 10);
  await expect(handOver(page)).toBeVisible();

  await openOverlay(page);
  for (let second = 0; second < 10; second++) {
    await slices(page, 20);
    await expect(header(page)).toHaveText(/ · Hand #1$/);
    await expect(handOver(page)).toBeVisible();
  }
  await closeControl(page).click();
  await expect(overlay(page)).toBeHidden();

  await slices(page, 19);
  await expect(header(page)).toHaveText(/ · Hand #1$/);
  expect(
    await slicesUntil(
      page,
      async () => /Hand #2$/.test((await header(page).textContent()) ?? ''),
      2,
    ),
  ).toBe(true);
});

test('the clock and stored playing time leave out the 60 s settings was open', async ({ page }) => {
  await launch(page);
  await page.evaluate(seedStoredSessions, [
    seededSession(5, 720_000, await page.evaluate(() => Date.now())),
  ]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toHaveText(/ · Hand #6$/);
  const t0 = await pageNow(page);
  await runUntilMyTurn(page);
  expect((await pageNow(page)) - t0).toBeLessThan(1000);
  await expect(clock(page)).toHaveText('Played 12:00');

  await openOverlay(page);
  await page.clock.runFor(60_000);
  await expect(clock(page)).toHaveText('Played 12:00');
  await closeOverlay(page);
  await expect(clock(page)).toHaveText('Played 12:00');

  await playToResult(page, 6, fakeSlice(page));
  const elapsed = (await pageNow(page)) - t0;
  await expect.poll(async () => (await storedSessions(page))[0]?.handsPlayed).toBe(6);
  const [stored] = await storedSessions(page);
  expect(Math.abs(Number(stored?.playingMs) - (720_000 + elapsed - 60_000))).toBeLessThanOrEqual(
    100,
  );
});

test('a default speed chosen in the overlay keeps the session at rapid and applies to the next new game', async ({
  page,
}) => {
  await launch(page);
  await startGame(page);
  await runUntilMyTurn(page);
  const headerSpeed = (name: string) =>
    page
      .locator('.table-header-actions')
      .getByRole('radiogroup', { name: 'Speed', exact: true })
      .getByRole('radio', { name, exact: true });
  await expect(headerSpeed('Rapid')).toBeChecked();
  const hand = Number(/Hand #(\d+)$/.exec((await header(page).textContent()) ?? '')?.[1]);

  await openOverlay(page);
  await expect(defaultSpeedRadio(page, 'Rapid')).toBeChecked();
  await defaultSpeedRadio(page, 'Realistic').check();
  await expect(defaultSpeedRadio(page, 'Realistic')).toBeChecked();
  await closeOverlay(page);
  await expect(headerSpeed('Rapid')).toBeChecked();

  await playToResult(page, hand, fakeSlice(page));
  await expect
    .poll(async () => (await storedSessions(page)).map((s) => s.handsPlayed))
    .toEqual([hand]);
  const [stored] = await storedSessions(page);
  expect((stored?.config as { speed?: unknown } | undefined)?.speed).toBe('rapid');
  await expect
    .poll(async () => (await storedSettings(page)).map((s) => s.defaultSpeed))
    .toEqual(['realistic']);

  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'TLH Trainer' })).toBeFocused();
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Speed', exact: true })
      .getByRole('radio', { name: 'Realistic', exact: true }),
  ).toBeChecked();
});

test('the settings overlay passes axe, has 44 px targets, fits 1280 x 720 and makes no outside requests', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1280, height: 720 });
  await launch(page);
  await startGame(page);
  await runUntilMyTurn(page);
  await openOverlay(page);
  await axeWithPausedClock(page);

  for (const [font, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    for (const [name, target] of [
      ['Settings control', settingsControl(page)],
      ['Close', closeControl(page)],
      ['Rapid', defaultSpeedRadio(page, 'Rapid')],
      ['Realistic', defaultSpeedRadio(page, 'Realistic')],
      ['styles checkbox', stylesToggle(page)],
    ] as const) {
      const rect = await box(target);
      expect(rect.width, `${name} width, ${font}`).toBeGreaterThanOrEqual(44);
      expect(rect.height, `${name} height, ${font}`).toBeGreaterThanOrEqual(44);
    }
    const dialog = await box(overlay(page));
    expect(dialog.x, font).toBeGreaterThanOrEqual(0);
    expect(dialog.y, font).toBeGreaterThanOrEqual(0);
    expect(dialog.x + dialog.width, font).toBeLessThanOrEqual(1280);
    expect(dialog.y + dialog.height, font).toBeLessThanOrEqual(720);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, font).toBeLessThanOrEqual(0);
  }

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
