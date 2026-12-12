import { expect, test, type Page } from '@playwright/test';
import { checkState } from './support/a11y-sweep';
import {
  flush,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
  settle,
  slices,
  slicesUntil,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { handOver, header, yourActions } from './support/table-locators';

// TASK-15.3: the check panel rule in every game type and speed, after a hint and on Leave table
// (SPEC-01..SPEC-03, SPEC-07).

const ORIGIN = 'http://localhost:4173';
/** TASK-15.1's pinned replay words (A-1): hand 1 deals the user 7s 2d, hand 2 3c 8s, hand 3 8h Ac. */
const WORDS = [664, 1, 2, 3];

interface Case {
  readonly name: string;
  readonly game: 'Cash game' | 'Sit-and-go';
  readonly speed: 'Rapid' | 'Realistic';
}

const CASES: readonly Case[] = [
  { name: 'cash, Rapid', game: 'Cash game', speed: 'Rapid' },
  { name: 'cash, Realistic', game: 'Cash game', speed: 'Realistic' },
  { name: 'sit-and-go, Rapid', game: 'Sit-and-go', speed: 'Rapid' },
  { name: 'sit-and-go, Realistic', game: 'Sit-and-go', speed: 'Realistic' },
];

interface PanelRecord {
  /** performance.now() each time a .check-panel appears and disappears. */
  shownAt: number[];
  hiddenAt: number[];
}

declare global {
  interface Window {
    __panelModes: PanelRecord;
  }
}

/** Init script (pattern copied from e2e/check-panel.spec.ts, locked): records when the check panel comes and goes. */
function recordPanel(): void {
  const record: PanelRecord = { shownAt: [], hiddenAt: [] };
  window.__panelModes = record;
  let hadPanel = false;
  new MutationObserver(() => {
    const now = performance.now();
    const hasPanel = document.querySelector('.check-panel') !== null;
    if (hasPanel && !hadPanel) record.shownAt.push(now);
    if (!hasPanel && hadPanel) record.hiddenAt.push(now);
    hadPanel = hasPanel;
  }).observe(document, { subtree: true, childList: true });
}

const record = (page: Page): Promise<PanelRecord> => page.evaluate(() => window.__panelModes);
const now = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const panel = (page: Page) => page.locator('.check-panel');
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const foldButton = (page: Page) =>
  yourActions(page).getByRole('button', { name: 'Fold', exact: true });

async function yourCards(page: Page): Promise<string[]> {
  const cards = await page
    .getByRole('group', { name: 'Your cards' })
    .locator('svg[data-card]')
    .evaluateAll((svgs) => svgs.map((s) => s.getAttribute('data-card') ?? ''));
  return cards.sort();
}

/** Clicks Fold: the panel is shown with no fake time advanced since the click. Returns when it appeared. */
async function foldShowsPanelAtOnce(page: Page): Promise<number> {
  const before = await now(page);
  const shown = (await record(page)).shownAt.length;
  await foldButton(page).click();
  await settle(page);
  await expect(panel(page)).toHaveCount(1);
  await expect(panel(page)).toBeVisible();
  expect(await now(page)).toBe(before);
  const { shownAt } = await record(page);
  expect(shownAt).toHaveLength(shown + 1);
  expect(shownAt.at(-1)).toBe(before);
  return before;
}

async function nextHandTurn(page: Page, handNumber: number): Promise<void> {
  expect(
    await slicesUntil(page, async () =>
      new RegExp(`Hand #${handNumber}$`).test((await header(page).textContent()) ?? ''),
    ),
  ).toBe(true);
  await runUntilMyTurn(page);
}

for (const c of CASES) {
  test(`the check panel rule holds in every mode (${c.name})`, async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await installPausedClock(page);
    await page.addInitScript(stubReplayWords, WORDS);
    await page.addInitScript(recordPanel);
    await page.goto('/');
    await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

    await menu(page)
      .getByRole('button', { name: /^New game/ })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
    await page.getByRole('radio', { name: c.game, exact: true }).check();
    await page
      .getByRole('radiogroup', { name: 'Speed', exact: true })
      .getByRole('radio', { name: c.speed, exact: true })
      .check();
    await page.getByRole('button', { name: 'Start game', exact: true }).click();

    // SPEC-01: hand #1, 7-2 offsuit folded; the panel shows at once, before the bots finish, for 1.0 s.
    await runUntilMyTurn(page);
    await expect(header(page)).toHaveText(/Hand #1$/);
    expect(await yourCards(page)).toEqual(['2d', '7s']);
    const shownAt = await foldShowsPanelAtOnce(page);
    await expect(handOver(page)).toHaveCount(0);

    // SPEC-07: accessibility and play money with the panel up (one case is enough, A-7).
    if (c.game === 'Sit-and-go' && c.speed === 'Realistic') {
      await checkState(page, 'table:check-panel', 'paused');
      await expect(panel(page)).toBeVisible();
      expect(await now(page)).toBe(shownAt);
    }

    await slices(page, 19);
    await flush(page);
    await expect(panel(page)).toHaveCount(1);
    await slices(page, 2);
    await flush(page);
    await expect(panel(page)).toHaveCount(0);
    const hiddenAt = (await record(page)).hiddenAt[0] as number;
    expect(hiddenAt - shownAt).toBeGreaterThanOrEqual(900);
    expect(hiddenAt - shownAt).toBeLessThanOrEqual(1100);

    // SPEC-02: hand #2, 3-8 offsuit folded after viewing a hint; the panel still shows.
    await nextHandTurn(page, 2);
    expect(await yourCards(page)).toEqual(['3c', '8s']);
    await page.locator('button.hint-toggle').click();
    await expect(page.locator('#hint-card [data-part="hint-action"]')).toHaveText(
      /^Recommended: \S/,
    );
    await foldShowsPanelAtOnce(page);

    // SPEC-03: hand #3, Leave table at the user's preflop turn; the forced fold shows no panel.
    await nextHandTurn(page, 3);
    expect(await yourCards(page)).toEqual(['8h', 'Ac']);
    await expect(panel(page)).toHaveCount(0);
    const shownBefore = (await record(page)).shownAt.length;
    await page.getByRole('button', { name: 'Leave table' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
    const report = page.getByRole('heading', { level: 1, name: 'Session report' });
    await runUntil(page, async () => report.isVisible(), { label: 'no Session report' });
    expect((await record(page)).shownAt).toHaveLength(shownBefore);

    // SPEC-07: no requests beyond the app's own origin.
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
  });
}
