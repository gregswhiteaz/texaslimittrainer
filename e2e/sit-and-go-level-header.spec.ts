import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import { advanceToHand, playToResult, seedStoredSessions } from './support/hand-records';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { box, expectSeatsFit, header, seatItems, yourActions } from './support/table-locators';

// TASK-5.5: the sit-and-go Table header shows the level, its limits and the hands left in the level
// (REQ-008.3, REQ-008.8, REQ-008.12), also after a resume (REQ-004.3).

const ORIGIN = 'http://localhost:4173';
const SESSION_ID = 'f'.repeat(32);
const STARTED = new Date('2026-11-29T10:00:00Z');
const WORDS = [0x9e3779b9, 1, 2, 3];

/** Forced wide fonts stand in for Linux's wider system fonts (copied from seat-chips.spec.ts). */
const FONTS: readonly (readonly [string, string | null])[] = [
  ['default', null],
  ['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'],
];

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const actionCount = async (page: Page): Promise<number> =>
  Number(await page.getByRole('region', { name: 'Table' }).getAttribute('data-action-count'));

/** A resumable `players`-seat sit-and-go after `handsPlayed` completed hands, every seat on 1,500. */
function seededSession(handsPlayed: number, players = 6): SessionRecord {
  return sessionRecord(
    { ...seatSession({ gameType: 'sit-and-go', players }), handNumber: handsPlayed + 1 },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED },
  );
}

/** Home → Resume session, once Home has loaded its stored session. */
async function resume(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toBeVisible();
}

/** Stores `record` as the only paused session and resumes it from Home. */
async function seedAndResume(page: Page, record: SessionRecord): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [record]);
  await page.reload();
  await resume(page);
}

test.beforeEach(async ({ page }) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
});

test('a resumed sit-and-go shows the level, limits and hands to the next level', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  // (a) Paused after hand 24: hand 25 is Level 3 with 6 hands left in it.
  await seedAndResume(page, seededSession(24));
  await expect(header(page)).toHaveText(
    'Sit-and-go · 6 players · Level 3 · 40/80 · 6 hands to next level · Hand #25',
  );
  await runUntilMyTurn(page);
  await axeWithPausedClock(page);

  // (b) Paused after hand 29: hand 30 is the last of Level 3, and hand 31 starts Level 4.
  await seedAndResume(page, seededSession(29));
  await expect(header(page)).toHaveText(
    'Sit-and-go · 6 players · Level 3 · 40/80 · 1 hand to next level · Hand #30',
  );
  await playToResult(page, 30, fakeSlice(page));
  await advanceToHand(page, 31, fakeSlice(page));
  await expect(header(page)).toHaveText(
    'Sit-and-go · 6 players · Level 4 · 60/120 · 10 hands to next level · Hand #31',
  );

  // (c) The app closes during hand 30: it resumes at hand 30, still Level 3.
  await seedAndResume(page, seededSession(29));
  await runUntil(page, async () => (await actionCount(page)) > 0, { label: 'hand 30 not started' });
  await page.reload();
  await resume(page);
  await expect(header(page)).toHaveText(
    'Sit-and-go · 6 players · Level 3 · 40/80 · 1 hand to next level · Hand #30',
  );

  // (d) Paused after hand 90: hand 91 is the final level, with no countdown.
  await seedAndResume(page, seededSession(90));
  await expect(header(page)).toHaveText(
    'Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #91',
  );
  await expect(header(page)).not.toContainText('to next level');
  await runUntilMyTurn(page);
  await axeWithPausedClock(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('the longest level header fits 1280 x 720 on one row with default and wide fonts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await seedAndResume(page, seededSession(80, 10));
  await runUntilMyTurn(page);
  const line = header(page);
  const actions = page.locator('.table-header-actions');

  for (const [font, css] of FONTS) {
    if (css !== null) await page.addStyleTag({ content: css });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await expect(line, font).toHaveText(
      'Sit-and-go · 10 players · Level 9 · 400/800 · 10 hands to next level · Hand #81',
    );
    const clipped = await line.evaluate((p) => p.scrollWidth - p.clientWidth);
    expect(clipped, `${font}: header line clipped`).toBeLessThanOrEqual(0);
    const rows = await line.evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    });
    expect(rows, `${font}: header line rows`).toBe(1);

    const lineBox = await box(line);
    const actionsBox = await box(actions);
    const shareRow =
      lineBox.y < actionsBox.y + actionsBox.height && actionsBox.y < lineBox.y + lineBox.height;
    expect(shareRow, `${font}: header line and actions share one row`).toBe(true);

    await expectSeatsFit(page, 10);
    const headerBox = await box(page.locator('.table-header'));
    for (const rect of await seatItems(page).evaluateAll((lis) =>
      lis.map((li) => {
        const r = li.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    )) {
      expect(intersects(rect, headerBox), `${font}: a seat overlaps the header`).toBe(false);
    }

    const actionsRect = await box(yourActions(page));
    expect(actionsRect.y, `${font}: Your actions top`).toBeGreaterThanOrEqual(0);
    expect(actionsRect.y + actionsRect.height, `${font}: Your actions bottom`).toBeLessThanOrEqual(
      720,
    );
  }
});
