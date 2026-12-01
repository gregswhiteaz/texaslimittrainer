import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEFAULT_SESSION_CONFIG, seatSession, type TableState } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import { expectNoSeriousAxeViolations } from './support/axe';
import {
  handOver,
  header,
  playToResult,
  seedStoredSessions,
  storedSessions,
} from './support/hand-records';
import { buttonTabKey } from './support/keyboard';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';
import {
  actionCount,
  box,
  enabledActions,
  nextTurnPaused,
  yourActions,
} from './support/table-locators';

// TASK-3.17: every Table screen control is a native control reachable with Tab, operated with Enter or Space,
// and at least 44 x 44 CSS px at 1280 x 720 (REQ-057.2, REQ-057.4, REQ-031).

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words: 9e3779b9 00000001 00000002 00000003. */
const WORDS = [0x9e3779b9, 1, 2, 3];
const NATIVE_TAGS = ['BUTTON', 'INPUT', 'A', 'SELECT', 'TEXTAREA'];

const statsButtons = (page: Page): Locator =>
  page.getByRole('list', { name: 'Seats' }).locator('button.seat-stats-target');
const panels = (page: Page): Locator => page.locator('[data-part="stats"]');
const userStack = (page: Page): Locator => page.locator('li[data-user] [data-part="stack"]');
const shift = (key: string): string => key.replace('Tab', 'Shift+Tab');

async function openAppAtMyTurn(page: Page): Promise<void> {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await runUntilMyTurn(page);
}

async function expectAtLeast44(locator: Locator, label: string): Promise<void> {
  const rect = await box(locator);
  expect(rect.width, `${label} width`).toBeGreaterThanOrEqual(44);
  expect(rect.height, `${label} height`).toBeGreaterThanOrEqual(44);
}

/** The bot seats' names, in seat-list order. */
async function botNames(page: Page): Promise<string[]> {
  return page
    .getByRole('list', { name: 'Seats' })
    .locator('li[data-seat]:not([data-user]) [data-part="name"]')
    .allTextContents();
}

interface Focused {
  readonly isNew: boolean;
  readonly tag: string;
  readonly tabindex: string | null;
  readonly label: string;
}

/** Describes document.activeElement, numbering each element the first time it is seen. */
function describeFocus(): Focused | null {
  const w = window as unknown as { __focusSeen?: Set<Element> };
  const seen = (w.__focusSeen ??= new Set());
  const el = document.activeElement;
  if (el === null || el === document.body) return null;
  const isNew = !seen.has(el);
  seen.add(el);
  const label =
    el instanceof HTMLInputElement
      ? `radio:${el.value}${el.checked ? ':checked' : ''}`
      : (el.textContent ?? '').trim();
  return { isNew, tag: el.tagName, tabindex: el.getAttribute('tabindex'), label };
}

test("tab reaches every action button, the header controls and every bot seat's stats button", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await openAppAtMyTurn(page);
  const key = await buttonTabKey(page);
  const names = await botNames(page);
  expect(names).toHaveLength(5);
  const actions = await enabledActions(page).allTextContents();
  expect(actions.length).toBeGreaterThan(0);
  const checked = await page.locator('input[name="table-speed"]:checked').getAttribute('value');

  await page.locator('h1').focus();
  const focused: Focused[] = [];
  for (let press = 0; press < 40; press++) {
    await page.keyboard.press(key);
    const now = await page.evaluate(describeFocus);
    if (now === null) continue;
    if (!now.isNew) break;
    focused.push(now);
  }

  const labels = focused.map((f) => f.label);
  expect(labels).toContain(`radio:${checked}:checked`);
  for (const name of [
    'Home',
    'Leave table',
    ...names.map((n) => `${n}'s stats`),
    ...actions,
    'Hint',
  ])
    expect(labels).toContain(name);
  for (const f of focused) {
    expect(NATIVE_TAGS, f.label).toContain(f.tag);
    expect(Number(f.tabindex ?? 0), f.label).toBeLessThanOrEqual(0);
  }

  await axeWithPausedClock(page);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('enter on the focused call button calls', async ({ page }) => {
  await openAppAtMyTurn(page);
  const call = yourActions(page).getByRole('button', { name: /^Call \$\d+$/ });
  await expect(call).toHaveCount(1);
  const amount = Number(/\$(\d+)$/.exec((await call.textContent()) ?? '')?.[1]);
  const stack = Number(((await userStack(page).textContent()) ?? '').replace('$', ''));
  const before = await actionCount(page);

  await call.focus();
  await page.keyboard.press('Enter');

  await expect.poll(() => actionCount(page)).toBe(before + 1);
  await expect(userStack(page)).toHaveText(`$${stack - amount}`);
  await expect(enabledActions(page)).toHaveCount(0);
  await expect(yourActions(page).getByRole('button', { name: /^Call/ })).toBeDisabled();
});

test('space on the focused fold button folds', async ({ page }) => {
  await openAppAtMyTurn(page);
  const before = await actionCount(page);

  await yourActions(page).getByRole('button', { name: 'Fold', exact: true }).focus();
  await page.keyboard.press('Space');

  await expect.poll(() => actionCount(page)).toBe(before + 1);
  await expect(page.locator('li[data-user] [data-part="action"]')).toHaveText('Folded');
  expect(await nextTurnPaused(page)).toBe('done');
});

/** e2e/rebuy.spec.ts A-6: default 6-max, 12 hands played, the user on $4 in the big blind of hand 13. */
function bustSeed(): SessionRecord {
  const seated = seatSession(DEFAULT_SESSION_CONFIG);
  const table: TableState = {
    ...seated,
    stacks: seated.stacks.map((s) => (s.seat === 5 ? { seat: 5, stack: 4 } : s)),
    button: 3,
    handNumber: 13,
  };
  const at = new Date('2026-11-23T10:00:00Z');
  return sessionRecord(table, { sessionId: 'f'.repeat(32), startedAt: at, updatedAt: at });
}

test('tab to rebuy and enter rebuys, and the bust dialog buttons are at least 44 px', async ({
  page,
}) => {
  const key = await buttonTabKey(page);
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Main menu' });
  await expect(menu).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [bustSeed()]);
  await page.reload();
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #13');
  await runUntil(page, async () => (await handOver(page).count()) > 0, {
    label: 'hand 13 has no result',
  });
  const dialog = page.getByRole('dialog', { name: 'Out of chips' });
  await expect(dialog).toBeVisible();
  const rebuy = dialog.getByRole('button', { name: 'Rebuy' });
  const leave = dialog.getByRole('button', { name: 'Leave table' });
  await expectAtLeast44(rebuy, 'Rebuy');
  await expectAtLeast44(leave, 'Leave table');
  await axeWithPausedClock(page);

  await page.keyboard.press(key);
  await expect(leave).toBeFocused();
  await page.keyboard.press(shift(key));
  await expect(rebuy).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(header(page)).toHaveText('Cash · 6 players · $4/$8 · Hand #14');
  // The session is saved after each hand, so the rebuy is stored once hand 14 has a result.
  await playToResult(page, 14, () => page.clock.runFor(50));
  await expect.poll(async () => (await storedSessions(page))[0]?.handsPlayed).toBe(14);
  expect((await storedSessions(page))[0]?.rebuys).toBe(1);
});

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

test('leave table, speed, home, hint, stats buttons and leave dialog buttons are at least 44 px', async ({
  context,
  page,
}) => {
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  await openAppAtMyTurn(page);
  await expectAtLeast44(page.getByRole('button', { name: 'Home', exact: true }), 'Home');
  const leaveTable = page.getByRole('button', { name: 'Leave table', exact: true });
  await expectAtLeast44(leaveTable, 'Leave table');
  const speeds = page.getByRole('radiogroup', { name: 'Speed' }).locator('label');
  await expect(speeds).toHaveCount(2);
  for (const label of await speeds.all()) await expectAtLeast44(label, 'Speed label');
  await expectAtLeast44(page.getByRole('button', { name: 'Hint', exact: true }), 'Hint');
  await expect(statsButtons(page)).toHaveCount(5);
  for (const button of await statsButtons(page).all()) await expectAtLeast44(button, 'Stats');

  await leaveTable.click();
  const leaveDialog = page.getByRole('dialog', { name: 'Leave now? Your hand will be folded.' });
  await expect(leaveDialog).toBeVisible();
  const cancel = leaveDialog.getByRole('button', { name: 'Cancel' });
  await expectAtLeast44(cancel, 'Cancel');
  await expectAtLeast44(leaveDialog.getByRole('button', { name: 'Confirm' }), 'Confirm');
  await cancel.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const ten = await context.newPage();
  await openTableScene(ten, scenes, 'ten-seat-hint');
  const seats = ten.getByRole('list', { name: 'Seats' }).locator('li[data-seat]:not([data-user])');
  await expect(seats).toHaveCount(9);
  for (const seat of await seats.all()) {
    const button = seat.locator('> button.seat-stats-target');
    await expectAtLeast44(button, 'Ten-seat stats');
    const [b, s] = [await box(button), await box(seat)];
    for (const side of ['x', 'y', 'width', 'height'] as const)
      expect(Math.abs(b[side] - s[side]), side).toBeLessThanOrEqual(1);
  }
});

test("enter or space opens a seat's stats and escape or moving focus closes them", async ({
  page,
}) => {
  await openTableScene(page, scenes, 'stats-10');
  const key = await buttonTabKey(page);
  const ben = page.getByRole('button', { name: "Ben's stats" });
  const panel = page.getByRole('group', { name: "Ben's stats" });

  await ben.focus();
  await expect(panels(page)).toHaveCount(0);
  await expect(ben).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  expect(await panel.locator('span').allTextContents()).toEqual([
    'VPIP 30%',
    'PFR 20%',
    'Aggression 50%',
    'over 10 hands',
  ]);
  await expect(ben).toHaveAttribute('aria-expanded', 'true');
  await expectNoSeriousAxeViolations(page);

  await page.keyboard.press('Escape');
  await expect(panels(page)).toHaveCount(0);
  await expect(ben).toHaveAttribute('aria-expanded', 'false');
  await expect(ben).toBeFocused();

  await page.keyboard.press('Space');
  await expect(panel).toBeVisible();

  await page.keyboard.press(key);
  await expect(ben).not.toBeFocused();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  await expect(panels(page)).toHaveCount(0);

  await ben.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(panels(page)).toHaveCount(0);

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(panels(page)).toHaveCount(0);
});
