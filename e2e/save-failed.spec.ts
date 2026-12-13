import { expect, test, type Page } from '@playwright/test';
import { SAVE_FAILED_HEADING, SAVE_FAILED_MESSAGE } from '../src/ui/table/SaveFailedDialog';
import { armFault, gradeFaulted, gradeRequests, installFaults } from './support/fault-injection';
import {
  advanceToHand,
  header,
  playToResult,
  storedRecords,
  storedReports,
  storedSessions,
} from './support/hand-records';
import { axeWithPausedClock, installPausedClock, slices } from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import {
  armWriteFault,
  installWriteFaults,
  writeFaultsFired,
  type WriteFaultStore,
} from './support/write-faults';

// TASK-13.3: a failed hand write stops dealing and shows the Last hand not saved dialog with Retry and Leave
// table (REQ-053.2). See docs/storage/hand-records.md "Write failure".

const WORDS = [0x9e3779b9, 1, 2, 3];
/** Forced wide fonts stand in for Linux's wider system fonts (copied from e2e/default-speed.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const dialog = (page: Page) => page.getByRole('dialog', { name: SAVE_FAILED_HEADING });
const retry = (page: Page) => dialog(page).getByRole('button', { name: 'Retry' });
const leave = (page: Page) => dialog(page).getByRole('button', { name: 'Leave table' });
const handNumbers = async (page: Page): Promise<number[]> =>
  (await storedRecords(page)).map((r) => Number(r.handNumber)).sort((a, b) => a - b);
const handsPlayed = async (page: Page): Promise<unknown> =>
  (await storedSessions(page))[0]?.handsPlayed;
const actionCount = async (page: Page): Promise<string | null> =>
  page.getByRole('region', { name: 'Table' }).getAttribute('data-action-count');

/** Opens a new default game under a paused clock with write faults installed; returns the page errors. */
async function startGame(page: Page, grades = false): Promise<Error[]> {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(installWriteFaults);
  if (grades) await page.addInitScript(installFaults);
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  return errors;
}

/** Folds hands 1 to `hand` − 1, arms `count` faults of `store` during hand `hand`, plays it to its result and
 *  runs 3000 ms of fake time. */
async function failHand(
  page: Page,
  hand: number,
  store: WriteFaultStore,
  count: number,
  { dealNext = false }: { dealNext?: boolean } = {},
): Promise<void> {
  for (let n = 1; n < hand; n++) {
    await advanceToHand(page, n, fakeSlice(page), { dealNext });
    await playToResult(page, n, fakeSlice(page));
  }
  await advanceToHand(page, hand, fakeSlice(page), { dealNext });
  await armWriteFault(page, store, count);
  await playToResult(page, hand, fakeSlice(page));
  await slices(page, 60);
}

async function expectDialogShown(page: Page): Promise<void> {
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText(SAVE_FAILED_MESSAGE);
  await expect(retry(page)).toBeEnabled();
  await expect(leave(page)).toBeEnabled();
}

test('a quota error saving hand 9 stops dealing and shows the message with Retry and Leave table', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = await startGame(page);
  await failHand(page, 9, 'hands', 1, { dealNext: true });

  await expect(header(page)).toHaveText(/Hand #9$/);
  await expectDialogShown(page);
  await expect(retry(page)).toBeFocused();
  expect(await writeFaultsFired(page)).toBe(1);
  expect(await handNumbers(page)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(await handsPlayed(page)).toBe(8);
  expect(errors).toEqual([]);
  await axeWithPausedClock(page);
});

test('a failed session-state write after the hand stops dealing and shows the same message', async ({
  page,
}) => {
  await startGame(page);
  await failHand(page, 2, 'sessions', 1);

  await expect(header(page)).toHaveText(/Hand #2$/);
  await expectDialogShown(page);
  expect(await writeFaultsFired(page)).toBe(1);
  expect(await handNumbers(page)).toEqual([1]);
  expect(await handsPlayed(page)).toBe(1);
});

test('Retry after storage recovers stores the hand and the session and deals the next hand', async ({
  page,
}) => {
  await startGame(page);
  await failHand(page, 2, 'hands', 1);
  await expectDialogShown(page);

  await retry(page).click();
  await expect(dialog(page)).toBeHidden();
  await expect.poll(() => handNumbers(page)).toEqual([1, 2]);
  expect(await handsPlayed(page)).toBe(2);
  await advanceToHand(page, 3, fakeSlice(page), (1500 + 1000) / 50);
  expect(await writeFaultsFired(page)).toBe(1);
});

test('Retry while storage still fails deals nothing and shows the message again', async ({
  page,
}) => {
  await startGame(page);
  await failHand(page, 2, 'hands', 2);
  await expectDialogShown(page);

  await retry(page).click();
  await expect.poll(() => writeFaultsFired(page)).toBe(2);
  await slices(page, 60);
  await expect(header(page)).toHaveText(/Hand #2$/);
  await expectDialogShown(page);
  expect(await handNumbers(page)).toEqual([1]);

  await retry(page).click();
  await expect(dialog(page)).toBeHidden();
  await expect.poll(() => handNumbers(page)).toEqual([1, 2]);
  await advanceToHand(page, 3, fakeSlice(page), (1500 + 1000) / 50);
});

test('Leave table from the message ends the session and shows its report', async ({ page }) => {
  await startGame(page);
  await failHand(page, 2, 'hands', 1);
  await expectDialogShown(page);

  await leave(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Session report' })).toBeVisible();
  await expect(header(page)).toHaveCount(0);
  await expect.poll(async () => (await storedReports(page))[0]?.handsPlayed).toBe(1);
  const sessions = await storedSessions(page);
  expect(sessions).toHaveLength(1);
  expect(typeof sessions[0]?.endedAt).toBe('string');
  await slices(page, 60);
  expect(await handNumbers(page)).toEqual([1]);
});

test('the message held for 60 seconds deals no hand and no bot acts', async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page);
  await failHand(page, 2, 'hands', 1);
  await expectDialogShown(page);
  const before = await actionCount(page);

  await slices(page, 60_000 / 50);
  await expect(header(page)).toHaveText(/Hand #2$/);
  expect(await actionCount(page)).toBe(before);
  await expect(dialog(page)).toBeVisible();
  expect(await handNumbers(page)).toEqual([1]);
});

test('Retry after a failed grade requests it again, stores the hand, opens the review and deals on', async ({
  page,
}) => {
  await startGame(page, true);
  await advanceToHand(page, 1, fakeSlice(page));
  await armFault(page, 'reject-grade');
  await playToResult(page, 1, fakeSlice(page), { play: 'call' });
  expect(await gradeFaulted(page)).toBe(true);
  await slices(page, 60);

  await expectDialogShown(page);
  await expect(page.locator('aside')).toHaveCount(0);
  expect(await storedRecords(page)).toEqual([]);

  const requested = await gradeRequests(page);
  await retry(page).click();
  await expect.poll(() => handNumbers(page)).toEqual([1]);
  expect(await gradeRequests(page)).toBe(requested + 1);
  const [record] = await storedRecords(page);
  expect(record?.decisions).toHaveLength(requested);
  await expect(page.getByRole('complementary', { name: 'Hand #1 review' })).toBeVisible();

  await page.getByRole('button', { name: 'Deal next hand' }).click();
  await advanceToHand(page, 2, fakeSlice(page), 20);
  await expect(header(page)).toHaveText(/Hand #2$/);
});

test('the save-failed message fits at 1280x720 with wide fonts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startGame(page);
  await failHand(page, 2, 'hands', 1);
  await expectDialogShown(page);

  for (const [name, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    const box = await dialog(page).boundingBox();
    if (box === null) throw new Error(`${name}: dialog has no box`);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.y, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(1280);
    expect(box.y + box.height, name).toBeLessThanOrEqual(720);
    for (const button of [retry(page), leave(page)]) {
      const inner = await button.boundingBox();
      if (inner === null) throw new Error(`${name}: button has no box`);
      expect(inner.height, name).toBeGreaterThanOrEqual(44);
      expect(inner.x, name).toBeGreaterThanOrEqual(box.x);
      expect(inner.y, name).toBeGreaterThanOrEqual(box.y);
      expect(inner.x + inner.width, name).toBeLessThanOrEqual(box.x + box.width);
      expect(inner.y + inner.height, name).toBeLessThanOrEqual(box.y + box.height);
    }
    const overflow = await dialog(page).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, name).toBeLessThanOrEqual(0);
  }
});
