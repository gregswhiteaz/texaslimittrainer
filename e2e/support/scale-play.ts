import { expect, type Page } from '@playwright/test';
import type { HintSpeedSample, ReviewSpeedHand } from './table-harness-bundle';

// TASK-13.10: the table-playing loops of the hint and review timing pages, copied unchanged from the locked
// e2e/hint-speed.spec.ts (TASK-8.3) and e2e/review-speed.spec.ts (TASK-9.8), which keep their own copies.

const tableSection = (page: Page) => page.getByRole('region', { name: 'Table' });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
const reviewPanel = (page: Page) => page.locator('aside.review-panel');
export const handsEnded = (page: Page) => page.evaluate(() => window.__tlhReviewSpeed.hands.length);

async function actionCount(page: Page): Promise<number> {
  return Number(await tableSection(page).getAttribute('data-action-count'));
}

export interface Turn {
  street: string;
  actionCount: number;
  /** The timed sample and the card's opponent range lines, when Hint was clicked. */
  hint: { sample: HintSpeedSample; opponents: number } | null;
}

/**
 * Waits for the user's turn or the bust dialog. Rebuys on a bust; otherwise clicks Hint when wantHint(street),
 * waits for the painted ready card, then checks, else calls, else takes the first action.
 */
export async function playTurn(
  page: Page,
  wantHint: (street: string) => boolean,
): Promise<Turn | 'rebuy'> {
  await page
    .locator('[aria-label="Your actions"] button:not(:disabled), button.bust-rebuy')
    .first()
    .waitFor();
  const rebuy = page.getByRole('button', { name: 'Rebuy', exact: true });
  if (await rebuy.isVisible()) {
    await rebuy.click();
    return 'rebuy';
  }
  const street = (await tableSection(page).getAttribute('data-street')) ?? '';
  const before = await actionCount(page);
  let hint: Turn['hint'] = null;
  if (wantHint(street)) {
    await page.locator('button.hint-toggle').click();
    await expect(page.locator('[data-part="hint-action"]')).toHaveText(/^Recommended: \S/);
    await page.waitForFunction(
      () => (window.__tlhHintSpeed.hints.at(-1)?.paintedAt ?? null) !== null,
    );
    const sample = await page.evaluate(() => window.__tlhHintSpeed.hints.at(-1) as HintSpeedSample);
    const opponents = await page.locator('#hint-card ul[aria-label="Opponent ranges"] li').count();
    hint = { sample, opponents };
  }
  const check = yourActions(page).getByRole('button', { name: 'Check', exact: true });
  const call = yourActions(page).getByRole('button', { name: /^Call\b/ });
  const action = (await check.count()) > 0 ? check : (await call.count()) > 0 ? call : null;
  await (action ?? yourActions(page).getByRole('button').first()).click();
  await expect.poll(() => actionCount(page)).not.toBe(before);
  return { street, actionCount: before, hint };
}

/** Counts hands from the user's turns: a preflop turn after a later street, or not after this hand's last. */
export function handCounter(): (turn: Turn) => number {
  let hands = 0;
  let last: Turn | null = null;
  return (turn) => {
    if (
      turn.street === 'preflop' &&
      (last === null || last.street !== 'preflop' || turn.actionCount <= last.actionCount)
    ) {
      hands += 1;
    }
    last = turn;
    return hands;
  };
}

/** The first offered action button whose label matches one of `names`, in that order of preference. */
async function firstOffered(page: Page, names: readonly RegExp[]) {
  for (const name of names) {
    const button = yourActions(page).getByRole('button', { name });
    if ((await button.count()) > 0) return button.first();
  }
  return yourActions(page).getByRole('button').first();
}

/**
 * Plays until a review panel is painted: before decision `target` raises or bets, else calls, else checks; from it
 * on folds, except at the hand's first preflop decision or with no Fold offered, where it checks, else calls.
 * Rebuys on a bust. Reads the painted hand and its entry count, then deals next.
 */
export async function playReviewedHand(
  page: Page,
  target: number,
): Promise<{ hand: ReviewSpeedHand; entries: number }> {
  let decisions = 0;
  let ended = await handsEnded(page);
  for (;;) {
    await page
      .locator(
        '[aria-label="Your actions"] button:not(:disabled), aside.review-panel, button.bust-rebuy',
      )
      .first()
      .waitFor();
    if (await reviewPanel(page).isVisible()) break;
    const rebuy = page.locator('button.bust-rebuy');
    if (await rebuy.isVisible()) {
      await rebuy.click();
      continue;
    }
    // A hand that ended without a panel (no user decision) restarts the count.
    const now = await handsEnded(page);
    if (now !== ended) {
      ended = now;
      decisions = 0;
    }
    decisions += 1;
    const street = (await tableSection(page).getAttribute('data-street')) ?? '';
    const before = await actionCount(page);
    const firstPreflop = decisions === 1 && street === 'preflop';
    const names =
      decisions < target
        ? [/^Raise\b/, /^Bet\b/, /^Call\b/, /^Check$/]
        : firstPreflop
          ? [/^Check$/, /^Call\b/]
          : [/^Fold$/, /^Check$/, /^Call\b/];
    await (await firstOffered(page, names)).click();
    await expect.poll(() => actionCount(page)).not.toBe(before);
  }
  await page.waitForFunction(
    () => (window.__tlhReviewSpeed.hands.at(-1)?.paintedAt ?? null) !== null,
  );
  const entries = await reviewPanel(page).locator('li[data-entry]').count();
  const hand = await page.evaluate(() => window.__tlhReviewSpeed.hands.at(-1) as ReviewSpeedHand);
  await page.locator('button.deal-next').click();
  await expect(reviewPanel(page)).toHaveCount(0);
  return { hand, entries };
}
