import { expect, test, type Page } from '@playwright/test';
import { checkState } from './support/a11y-sweep';
import { flush, installPausedClock, runUntilMyTurn, settle, slices } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { handOver, header, yourActions } from './support/table-locators';

// TASK-15.4: the check panel is announced through a polite live region (REQ-103.6) and, with reduce motion on,
// appears and disappears with no fade or scale (REQ-103.7). SPEC-03..SPEC-05.

const ORIGIN = 'http://localhost:4173';
/** TASK-15.1's pinned replay words (A-5): hand 1 deals the user 7s 2d, a Correct fold. */
const WORDS = [664, 1, 2, 3];

const panel = (page: Page) => page.locator('.check-panel');
const announcement = (page: Page) => page.locator('.check-announcement');
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const foldButton = (page: Page) =>
  yourActions(page).getByRole('button', { name: 'Fold', exact: true });
const now = (page: Page): Promise<number> => page.evaluate(() => performance.now());

async function yourCards(page: Page): Promise<string[]> {
  const cards = await page
    .getByRole('group', { name: 'Your cards' })
    .locator('svg[data-card]')
    .evaluateAll((svgs) => svgs.map((s) => s.getAttribute('data-card') ?? ''));
  return cards.sort();
}

/** SPEC-04 (A-6): the panel shows no animation, transition, fade or scale. */
async function expectStill(page: Page, label: string): Promise<void> {
  const state = await panel(page).evaluate((el) => {
    const style = getComputedStyle(el);
    const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
    return {
      animations: el.getAnimations({ subtree: true }).length,
      animationName: style.animationName,
      transitionDurations: style.transitionDuration.split(',').map((d) => d.trim()),
      opacity: style.opacity,
      a: matrix.a,
      d: matrix.d,
    };
  });
  expect(state.animations, label).toBe(0);
  expect(state.animationName, label).toBe('none');
  for (const duration of state.transitionDurations) expect(duration, label).toBe('0s');
  expect(state.opacity, label).toBe('1');
  expect(state.a, label).toBe(1);
  expect(state.d, label).toBe(1);
}

test('with reduce motion the check panel is announced and never animates', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await page.getByRole('radio', { name: 'Cash game', exact: true }).check();
  await page
    .getByRole('radiogroup', { name: 'Speed', exact: true })
    .getByRole('radio', { name: 'Rapid', exact: true })
    .check();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();

  // SPEC-03: the region is there, polite and empty before the fold.
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/Hand #1$/);
  expect(await yourCards(page)).toEqual(['2d', '7s']);
  await expect(announcement(page)).toHaveCount(1);
  await expect(announcement(page)).toHaveAttribute('aria-live', 'polite');
  await expect(announcement(page)).not.toHaveAttribute('role');
  await expect(announcement(page)).toHaveText('');

  // SPEC-03, SPEC-04: the fold shows the panel and the text at once, with no motion.
  const before = await now(page);
  await foldButton(page).click();
  await settle(page);
  await expect(panel(page)).toHaveCount(1);
  await expect(panel(page)).toBeVisible();
  await expect(announcement(page)).toHaveText('Correct fold');
  expect(await now(page)).toBe(before);
  await expect(handOver(page)).toHaveCount(0);
  await expectStill(page, 'first shown');

  // SPEC-05: accessibility and play money with the announcement up.
  await checkState(page, 'table:check-panel-announced', 'paused');
  await expect(announcement(page)).toHaveText('Correct fold');
  expect(await now(page)).toBe(before);

  // At 950 ms both are still up and still.
  await slices(page, 19);
  await flush(page);
  await expect(panel(page)).toHaveCount(1);
  await expect(announcement(page)).toHaveText('Correct fold');
  await expectStill(page, '950 ms');

  // The 1000-1050 ms slice: the panel is gone at once, no fade-out lingers, the region stays and is empty.
  await slices(page, 2);
  await flush(page);
  await expect(panel(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(announcement(page)).toHaveCount(1);
  await expect(announcement(page)).toHaveText('');

  // SPEC-05: no requests beyond the app's own origin.
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
