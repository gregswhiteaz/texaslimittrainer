import { expect, test } from '@playwright/test';
import { advanceToHand, header, playToResult } from './support/hand-records';
import { installPausedClock } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-15.6: advanceToHand clicks Deal next hand only when the caller opts in. Under these replay words
// hand 5 is a Major lone preflop fold, so the deal holds after it.

const WORDS = [0x9e3779b9, 1, 2, 3];

test('advanceToHand fails on a hand held for Deal next hand unless the caller opts in', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'tests the e2e helper, not the browser');
  test.setTimeout(60_000);
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  const slice = () => page.clock.runFor(50);
  for (let hand = 1; hand <= 5; hand++) {
    await advanceToHand(page, hand, slice);
    await playToResult(page, hand, slice);
  }
  const dealNext = page.getByRole('button', { name: 'Deal next hand', exact: true });

  await expect(advanceToHand(page, 6, slice)).rejects.toThrow(
    /held for Deal next hand before hand 6/,
  );
  await expect(header(page)).toHaveText(/Hand #5$/);
  await expect(dealNext).toBeVisible();

  await advanceToHand(page, 6, slice, { dealNext: true });
  await expect(header(page)).toHaveText(/Hand #6$/);
});
