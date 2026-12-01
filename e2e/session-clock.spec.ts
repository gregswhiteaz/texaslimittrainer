import { expect, test, type Page } from '@playwright/test';
import { seatSession, type SessionConfig } from '../src/table/session';
import { clockText } from '../src/table/session-clock';
import { parseSessionRecord, sessionRecord, type SessionRecord } from '../src/table/session-record';
import { playToResult, seedStoredSessions, storedSessions } from './support/hand-records';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { box, expectSeatsFit, header, seatItems, yourActions } from './support/table-locators';

// TASK-4.9: the Table header shows the session's playing time and, from 10 complete hands, its pace
// (REQ-072.1, REQ-072.2). Time paused at Home or with the app closed is left out.

const ORIGIN = 'http://localhost:4173';
const SESSION_ID = 'c'.repeat(32);
const WORDS = [0x9e3779b9, 1, 2, 3];
const HOUR = 3_600_000;

/** Forced wide fonts stand in for Linux's wider system fonts (copied from sit-and-go-level-header.spec.ts). */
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

const clock = (page: Page) => page.locator('.table-clock');
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const fakeSlice = (page: Page) => () => page.clock.runFor(50);
const pageNow = (page: Page): Promise<number> => page.evaluate(() => performance.now());
const pageDate = (page: Page): Promise<number> => page.evaluate(() => Date.now());
/** Whole seconds of an `m:ss` or `h:mm:ss` clock text. */
const seconds = (time: string): number =>
  time.split(':').reduce((total, part) => total * 60 + Number(part), 0);

/** A paused session after `handsPlayed` hands with `playingMs` of play, last written `awayMs` before `now`. */
function seededSession(
  handsPlayed: number,
  playingMs: number,
  now: number,
  awayMs = 0,
  config: Partial<SessionConfig> = {},
): SessionRecord {
  return sessionRecord(
    { ...seatSession(config), handNumber: handsPlayed + 1 },
    {
      sessionId: SESSION_ID,
      startedAt: new Date(now - awayMs - playingMs),
      updatedAt: new Date(now - awayMs),
      playingMs,
    },
  );
}

/** Opens Home, stores `make(page's Date.now())` as the only paused session and resumes it. */
async function seedAndResume(
  page: Page,
  make: (now: number) => SessionRecord,
): Promise<SessionRecord> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  const record = make(await pageDate(page));
  await page.evaluate(seedStoredSessions, [record]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toBeVisible();
  return record;
}

/** Runs the fake clock until `total` ms have passed since `t0` (page performance.now()). */
async function runUntilElapsed(page: Page, t0: number, total: number): Promise<void> {
  const remaining = total - ((await pageNow(page)) - t0);
  expect(remaining).toBeGreaterThan(0);
  await page.clock.runFor(remaining);
}

/** Runs 50 ms slices, at most 1 s (the display tick), until the clock reads `text`. */
async function expectClockWithinTick(page: Page, text: string): Promise<void> {
  await runUntil(page, async () => (await clock(page).textContent()) === text, {
    maxFakeMs: 999,
    label: `clock never read ${text}`,
  });
  await expect(clock(page)).toHaveText(text);
}

test.beforeEach(async ({ page }) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
});

test("a new session's header shows 5:00 of playing time after 5 minutes at the table", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(header(page)).toBeVisible();
  const t0 = await pageNow(page);
  await expect(clock(page)).toHaveText('Played 0:00');

  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/^Cash · 6 players · \$4\/\$8 · Hand #\d+$/);
  await axeWithPausedClock(page);
  await runUntilElapsed(page, t0, 300_000);
  await expectClockWithinTick(page, 'Played 5:00');
  await expect(clock(page)).not.toContainText('hands/hr');
  await expect(header(page)).toHaveText(/^Cash · 6 players · \$4\/\$8 · Hand #\d+$/);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('a session resumed after 2 hours away shows the 20 minutes it was played, not 2:20:00', async ({
  page,
}) => {
  await seedAndResume(page, (now) => seededSession(30, 1_200_000, now, 2 * HOUR));
  await expect(clock(page)).toHaveText('Played 20:00 · 90 hands/hr');
  await expect(clock(page)).not.toContainText('2:20:00');
  await expect(header(page)).toHaveText(/ · Hand #31$/);
});

test('the stored session holds the playing time at the end of hand 30', async ({ page }) => {
  await seedAndResume(page, (now) => seededSession(29, 1_140_000, now));
  const t0 = await pageDate(page);
  await expect(clock(page)).toHaveText('Played 19:00 · 92 hands/hr');

  await playToResult(page, 30, fakeSlice(page));
  await expect
    .poll(async () => (await storedSessions(page)).find((s) => s.handsPlayed === 30))
    .toBeDefined();
  const stored = (await storedSessions(page)).find((s) => s.handsPlayed === 30);
  const record = parseSessionRecord(stored);
  const playingMs = 1_140_000 + (Date.parse(record.updatedAt) - t0);
  expect(record.playingMs).toBe(playingMs);
  expect(playingMs).toBeGreaterThan(1_140_000);

  // The display catches up within its 1 s tick.
  const shown = await runUntil(
    page,
    async () => {
      const time = /^Played (\S+) · \d+ hands\/hr$/.exec(
        (await clock(page).textContent()) ?? '',
      )?.[1];
      return time !== undefined && seconds(time) >= Math.floor(playingMs / 1000) ? time : null;
    },
    { maxFakeMs: 1000, label: 'clock behind the stored playing time' },
  );
  expect(shown).toBe(clockText(seconds(shown) * 1000));
});

test('the pace appears once 10 hands are complete, at 120 hands/hr for 10 hands in 5 minutes', async ({
  page,
}) => {
  // (a) 9 hands in 5 minutes: no pace until hand 10's result shows.
  await seedAndResume(page, (now) => seededSession(9, 300_000, now));
  await expect(clock(page)).toHaveText('Played 5:00');
  await playToResult(page, 10, fakeSlice(page));
  await runUntil(page, async () => /hands\/hr/.test((await clock(page).textContent()) ?? ''), {
    maxFakeMs: 1000,
    label: 'no pace after hand 10',
  });
  await expect(clock(page)).toHaveText(/^Played \d+:\d\d · \d+ hands\/hr$/);

  // (b) 10 hands in 5 minutes.
  await seedAndResume(page, (now) => seededSession(10, 300_000, now));
  await expect(clock(page)).toHaveText('Played 5:00 · 120 hands/hr');
});

test('a 1-hour pause is left out of the time and the pace', async ({ page }) => {
  await seedAndResume(page, (now) => seededSession(50, 900_000, now, HOUR));
  const t0 = await pageNow(page);
  await expect(clock(page)).toHaveText('Played 15:00 · 200 hands/hr');
  await runUntilMyTurn(page);
  await expect(header(page)).toHaveText(/ · Hand #51$/);
  await runUntilElapsed(page, t0, 900_000);
  await expectClockWithinTick(page, 'Played 30:00 · 100 hands/hr');
});

test('the clock fits under the longest header line at 1280 x 720 with default and wide fonts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const games: readonly (readonly [string, Partial<SessionConfig>, string])[] = [
    [
      'sit-and-go',
      { gameType: 'sit-and-go', players: 10 },
      'Sit-and-go · 10 players · Level 9 · 400/800 · 10 hands to next level · Hand #81',
    ],
    ['cash', { players: 10 }, 'Cash · 10 players · $4/$8 · Hand #81'],
  ];
  for (const [game, config, line] of games) {
    await seedAndResume(page, (now) => seededSession(80, 36_000_000, now, 0, config));
    await expect(clock(page)).toHaveText('Played 10:00:00 · 8 hands/hr');
    await runUntilMyTurn(page);
    const info = page.locator('.table-header-info');
    const actions = page.locator('.table-header-actions');

    for (const [font, css] of FONTS) {
      const label = `${game}, ${font}`;
      if (css !== null) await page.addStyleTag({ content: css });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await expect(header(page), label).toHaveText(line);
      await expect(clock(page), label).toHaveText(/^Played 10:00:\d\d · 8 hands\/hr$/);
      for (const [name, element] of [
        ['header line', header(page)],
        ['clock', clock(page)],
      ] as const) {
        const clipped = await element.evaluate((p) => p.scrollWidth - p.clientWidth);
        expect(clipped, `${label}: ${name} clipped`).toBeLessThanOrEqual(0);
        const rows = await element.evaluate((p) => {
          const range = document.createRange();
          range.selectNodeContents(p);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        });
        expect(rows, `${label}: ${name} rows`).toBe(1);
      }

      const infoBox = await box(info);
      const actionsBox = await box(actions);
      const shareRow =
        infoBox.y < actionsBox.y + actionsBox.height && actionsBox.y < infoBox.y + infoBox.height;
      expect(shareRow, `${label}: header info and actions share one row`).toBe(true);
      expect(infoBox.height, `${label}: header info taller than the actions`).toBeLessThanOrEqual(
        actionsBox.height,
      );

      await expectSeatsFit(page, 10);
      const headerBox = await box(page.locator('.table-header'));
      for (const rect of await seatItems(page).evaluateAll((lis) =>
        lis.map((li) => {
          const r = li.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        }),
      )) {
        expect(intersects(rect, headerBox), `${label}: a seat overlaps the header`).toBe(false);
      }

      const actionsRect = await box(yourActions(page));
      expect(actionsRect.y, `${label}: Your actions top`).toBeGreaterThanOrEqual(0);
      expect(
        actionsRect.y + actionsRect.height,
        `${label}: Your actions bottom`,
      ).toBeLessThanOrEqual(720);
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(scroll, `${label}: horizontal scroll`).toBeLessThanOrEqual(0);
    }
  }
});
