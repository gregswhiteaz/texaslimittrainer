import { expect, type Locator, type Page } from '@playwright/test';
import { runUntil } from './paused-clock';

export const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
export const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
export const enabledActions = (page: Page) =>
  page.locator('[aria-label="Your actions"] button:not(:disabled)');
export const handOver = (page: Page) => page.getByRole('status').filter({ hasText: 'Hand over' });
export const winnerLines = (page: Page) => handOver(page).locator('li[data-seat]');
export const header = (page: Page) => page.locator('.table-header-line');
export const seatItems = (page: Page) =>
  page.getByRole('list', { name: 'Seats' }).locator('li[data-seat]');

/** Seat list items whose visible text contains "To act". */
export const toActSeats = (page: Page) =>
  page.getByRole('list', { name: 'Seats' }).getByRole('listitem').filter({ hasText: 'To act' });

/** seat '' = nobody to act; else exactly one seat, that seat, with its "To act" text visible. */
export async function expectToAct(page: Page, seat: string): Promise<void> {
  const seats = toActSeats(page);
  if (seat === '') {
    await expect(seats).toHaveCount(0);
    return;
  }
  await expect(seats).toHaveCount(1);
  await expect(seats).toHaveAttribute('data-seat', seat);
  await expect(seats.getByText('To act', { exact: true })).toBeVisible();
}

export async function actionCount(page: Page): Promise<number> {
  return Number(await tableSection(page).getAttribute('data-action-count'));
}

/** Waits for the user's turn (enabled buttons) or the end of the hand. */
export async function nextTurn(page: Page): Promise<'user' | 'done'> {
  await page
    .locator('[aria-label="Your actions"] button:not(:disabled), [role="status"]')
    .first()
    .waitFor();
  return (await handOver(page).count()) > 0 ? 'done' : 'user';
}

/** Under the paused clock: runs 50 ms slices until the user's turn (enabled buttons) or the end of the hand. */
export async function nextTurnPaused(page: Page): Promise<'user' | 'done'> {
  const enabled = enabledActions(page);
  return runUntil(page, async () => {
    if ((await enabled.count()) > 0) return 'user';
    if ((await handOver(page).count()) > 0) return 'done';
    return null;
  });
}

/** Clicks `name` (exact when a string) in Your actions and waits until the click has been applied. */
export async function clickAction(page: Page, name: string | RegExp): Promise<void> {
  const before = await actionCount(page);
  await yourActions(page)
    .getByRole('button', { name, exact: typeof name === 'string' })
    .click();
  await expect.poll(() => actionCount(page)).toBeGreaterThan(before);
}

export async function checkOrCall(page: Page): Promise<void> {
  const check = yourActions(page).getByRole('button', { name: 'Check', exact: true });
  await clickAction(page, (await check.count()) > 0 ? 'Check' : /^Call \$\d+$/);
}

export async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (rect === null) throw new Error('Element is not rendered');
  return rect;
}

/** No horizontal scroll, `count` seats, every seat inside x ∈ [0, 1280] and no two seats overlapping. */
export async function expectSeatsFit(page: Page, count = 6): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const boxes = await seatItems(page).evaluateAll((lis) =>
    lis.map((li) => {
      const r = li.getBoundingClientRect();
      return { seat: li.getAttribute('data-seat'), x: r.x, y: r.y, w: r.width, h: r.height };
    }),
  );
  expect(boxes).toHaveLength(count);
  for (const [i, a] of boxes.entries()) {
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w).toBeLessThanOrEqual(1280);
    for (const b of boxes.slice(i + 1)) {
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      expect(apart, `seats ${a.seat} and ${b.seat} overlap`).toBe(true);
    }
  }
}
