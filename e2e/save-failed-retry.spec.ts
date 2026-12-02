import { expect, test, type Page } from '@playwright/test';
import { SAVE_FAILED_HEADING, SAVE_FAILED_MESSAGE } from '../src/ui/table/SaveFailedDialog';
import {
  advanceToHand,
  header,
  playToResult,
  storedRecords,
  storedSessions,
} from './support/hand-records';
import { installPausedClock, slices } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import {
  armUnreportedWrite,
  armWriteFault,
  handWritesStarted,
  installWriteFaults,
  writeFaultsFired,
} from './support/write-faults';

// TASK-13.14: the save-failed dialog's Retry starts one write at a time, treats an already-stored hand as saved,
// and puts focus back on Retry after a failed retry. See docs/storage/hand-records.md "Write failure".
// Helpers copied from e2e/save-failed.spec.ts (A-3).

const WORDS = [0x9e3779b9, 1, 2, 3];

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const dialog = (page: Page) => page.getByRole('dialog', { name: SAVE_FAILED_HEADING });
const retry = (page: Page) => dialog(page).getByRole('button', { name: 'Retry' });
const leave = (page: Page) => dialog(page).getByRole('button', { name: 'Leave table' });
const handNumbers = async (page: Page): Promise<number[]> =>
  (await storedRecords(page)).map((r) => Number(r.handNumber)).sort((a, b) => a - b);
const handsPlayed = async (page: Page): Promise<unknown> =>
  (await storedSessions(page))[0]?.handsPlayed;

/** Opens a new default game under a paused clock with write faults installed; returns the page errors. */
async function startGame(page: Page): Promise<Error[]> {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(installWriteFaults);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  return errors;
}

/** Plays hand 1 to its result, runs `arm` during hand 2, plays hand 2 to its result and runs 3000 ms of fake
 *  time. */
async function failHand2(page: Page, arm: () => Promise<void>): Promise<void> {
  await advanceToHand(page, 1, fakeSlice(page));
  await playToResult(page, 1, fakeSlice(page));
  await advanceToHand(page, 2, fakeSlice(page));
  await arm();
  await playToResult(page, 2, fakeSlice(page));
  await slices(page, 60);
}

async function expectDialogShown(page: Page): Promise<void> {
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText(SAVE_FAILED_MESSAGE);
  await expect(retry(page)).toBeEnabled();
  await expect(leave(page)).toBeEnabled();
}

test('two Retry activations in one task start one write, close the dialog and deal on', async ({
  page,
}) => {
  const errors = await startGame(page);
  await failHand2(page, () => armWriteFault(page, 'hands', 1));
  await expectDialogShown(page);
  const n0 = await handWritesStarted(page);

  await retry(page).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(dialog(page)).toBeHidden();
  await expect.poll(() => handNumbers(page)).toEqual([1, 2]);
  expect(await handsPlayed(page)).toBe(2);
  await advanceToHand(page, 3, fakeSlice(page), (1500 + 1000) / 50);
  expect((await handWritesStarted(page)) - n0).toBe(1);
  await expect(dialog(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test('a retry that finds the hand already stored closes the dialog and deals on', async ({
  page,
}) => {
  const errors = await startGame(page);
  await failHand2(page, () => armUnreportedWrite(page));
  await expectDialogShown(page);
  expect(await handNumbers(page)).toEqual([1, 2]);
  expect(await handsPlayed(page)).toBe(2);

  await retry(page).click();
  await expect(dialog(page)).toBeHidden();
  expect(await handNumbers(page)).toEqual([1, 2]);
  expect(await handsPlayed(page)).toBe(2);
  await advanceToHand(page, 3, fakeSlice(page), (1500 + 1000) / 50);
  expect(await writeFaultsFired(page)).toBe(1);
  expect(errors).toEqual([]);
});

test('after a mouse-clicked Retry fails, focus is back on Retry', async ({ page }) => {
  await startGame(page);
  await failHand2(page, () => armWriteFault(page, 'hands', 2));
  await expectDialogShown(page);

  await retry(page).click();
  await expect.poll(() => writeFaultsFired(page)).toBe(2);
  await slices(page, 60);
  await expect(retry(page)).toBeEnabled();
  await expect(retry(page)).toBeFocused();
  await expect(dialog(page)).toBeVisible();
  await expect(header(page)).toHaveText(/Hand #2$/);
});
