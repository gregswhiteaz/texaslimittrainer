import { expect, test, type Page } from '@playwright/test';
import { checkState } from './support/a11y-sweep';
import {
  installPausedClock,
  runUntilMyTurn,
  settle,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { header, yourActions } from './support/table-locators';

// TASK-15.5: the check panel's 1.0 s pauses while Settings is open; the deal still counts only outside time.

const ORIGIN = 'http://localhost:4173';
/** Pinned replay code words (copied from e2e/check-panel.spec.ts): hand 1 deals the user 7s 2d, a Correct fold. */
const WORDS = [664, 1, 2, 3];

interface PanelRecord {
  shownAt: number[];
  hiddenAt: number[];
  resultAt: number[];
  headers: { text: string; at: number; panel: boolean }[];
}

declare global {
  interface Window {
    __panel: PanelRecord;
  }
}

/** Init script (copied from e2e/check-panel.spec.ts): records when the panel and the result come and go, and
 *  every header change. */
function recordPanel(): void {
  const record: PanelRecord = { shownAt: [], hiddenAt: [], resultAt: [], headers: [] };
  window.__panel = record;
  let hadPanel = false;
  let hadResult = false;
  let header: string | null = null;
  new MutationObserver(() => {
    const now = performance.now();
    const hasPanel = document.querySelector('.check-panel') !== null;
    if (hasPanel && !hadPanel) record.shownAt.push(now);
    if (!hasPanel && hadPanel) record.hiddenAt.push(now);
    hadPanel = hasPanel;
    const hasResult = document.querySelector('.hand-result') !== null;
    if (hasResult && !hadResult) record.resultAt.push(now);
    hadResult = hasResult;
    const text = document.querySelector('.table-header-line')?.textContent ?? null;
    if (text !== null && text !== header) record.headers.push({ text, at: now, panel: hasPanel });
    header = text;
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

const record = (page: Page): Promise<PanelRecord> => page.evaluate(() => window.__panel);
const now = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const panel = (page: Page) => page.locator('.check-panel');
const foldButton = (page: Page) =>
  yourActions(page).getByRole('button', { name: 'Fold', exact: true });
const settingsControl = (page: Page) =>
  page.locator('.table-header-actions').getByRole('button', { name: 'Settings', exact: true });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const closeControl = (page: Page) =>
  overlay(page).getByRole('button', { name: 'Close', exact: true });
const stylesToggle = (page: Page) =>
  overlay(page).getByRole('checkbox', { name: 'Show opponent styles at the table' });

async function yourCards(page: Page): Promise<string[]> {
  const cards = await page
    .getByRole('group', { name: 'Your cards' })
    .locator('svg[data-card]')
    .evaluateAll((svgs) => svgs.map((s) => s.getAttribute('data-card') ?? ''));
  return cards.sort();
}

/** The length of [from, to] that falls inside [start, end]. */
function overlap(from: number, to: number, start: number, end: number): number {
  return Math.max(0, Math.min(to, end) - Math.max(from, start));
}

test('settings opened 0.4 s into the check panel pauses it, and it goes 0.6 s after closing with the deal still 1.5 s of play after the result', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(recordPanel);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/Hand #1$/);
  expect(await yourCards(page)).toEqual(['2d', '7s']);

  // The fold shows the panel at once (no fake time advanced).
  const before = await now(page);
  await foldButton(page).click();
  await settle(page);
  await expect(panel(page)).toBeVisible();
  expect(await now(page)).toBe(before);
  const shownAt = (await record(page)).shownAt[0] as number;
  expect(shownAt).toBe(before);

  // 0.4 s in, Settings opens over the panel.
  await slices(page, 8);
  await expect(panel(page)).toBeVisible();
  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(stylesToggle(page)).toBeEnabled();
  const openAt = await now(page);
  expect(openAt - shownAt).toBe(400);
  await checkState(page, 'table:check-panel-settings', 'paused');

  // 3 s with the overlay open: the panel stays and no hand is dealt.
  for (let second = 0; second < 3; second++) {
    await slices(page, 20);
    await expect(panel(page)).toBeVisible();
    await expect(header(page)).toHaveText(/Hand #1$/);
    expect((await record(page)).hiddenAt).toEqual([]);
  }

  await closeControl(page).click();
  await expect(overlay(page)).toBeHidden();
  const closeAt = await now(page);

  expect(
    await slicesUntil(page, async () => /Hand #2$/.test((await header(page).textContent()) ?? '')),
  ).toBe(true);
  const after = await record(page);
  const hiddenAt = after.hiddenAt[0] as number;
  expect(hiddenAt - closeAt).toBeGreaterThanOrEqual(500);
  expect(hiddenAt - closeAt).toBeLessThanOrEqual(700);

  const resultAt = after.resultAt[0] as number;
  const dealt = after.headers.find((h) => /Hand #2$/.test(h.text));
  expect(dealt).toBeDefined();
  const dealtAt = dealt?.at as number;
  const outside = dealtAt - resultAt - overlap(resultAt, dealtAt, openAt, closeAt);
  expect(outside).toBeGreaterThanOrEqual(1400);
  expect(outside).toBeLessThanOrEqual(1600);
  expect(after.headers.filter((h) => /Hand #2$/.test(h.text)).every((h) => !h.panel)).toBe(true);
  expect(hiddenAt).toBeLessThan(dealtAt);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
