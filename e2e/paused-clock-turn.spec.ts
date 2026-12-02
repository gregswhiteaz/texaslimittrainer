import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord } from '../src/table/session-record';
import { seedStoredSessions } from './support/hand-records';
import {
  delayMessageChannels,
  installPausedClock,
  runUntil,
  runUntilMyTurn,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';
import { header } from './support/table-locators';

// TASK-1.60: under a slow page task queue, runUntilMyTurn must return only after the turn's queued React
// work (e.g. the session clock's interval) has run, and runUntil must see a render queued by its last slice.

const WORDS = [0x9e3779b9, 1, 2, 3];
const HOUR = 3_600_000;
/** Real ms each MessageChannel message is held back (a slow CI runner). */
const LAG_MS = 20;

interface IntervalWindow {
  __intervals: ('set' | 'clear')[];
}

const clock = (page: Page) => page.locator('.table-clock');
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const pageNow = (page: Page): Promise<number> => page.evaluate(() => performance.now());

/** Init script: records set and clear calls of 1000 ms intervals (the session clock's tick). */
function spyOnSecondIntervals(): void {
  const log: ('set' | 'clear')[] = [];
  (window as unknown as IntervalWindow).__intervals = log;
  const ids = new Set<unknown>();
  const { setInterval: set, clearInterval: clear } = window;
  window.setInterval = ((handler: TimerHandler, ms?: number, ...args: unknown[]) => {
    const id = set(handler, ms, ...args);
    if (ms === 1000) {
      ids.add(id);
      log.push('set');
    }
    return id;
  }) as typeof setInterval;
  window.clearInterval = ((id?: number) => {
    if (ids.delete(id)) log.push('clear');
    clear(id);
  }) as typeof clearInterval;
}

async function openHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

test('a resumed clock reads 15:10 within one tick under a slow page task queue', async ({
  page,
}) => {
  await page.addInitScript(delayMessageChannels, LAG_MS);
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  // The locked session-clock scenario's seed: 50 hands in 15:00, last written 1 hour ago.
  await openHome(page);
  const now = await page.evaluate(() => Date.now());
  const record = sessionRecord(
    { ...seatSession({}), handNumber: 51 },
    {
      sessionId: 'c'.repeat(32),
      startedAt: new Date(now - HOUR - 900_000),
      updatedAt: new Date(now - HOUR),
      playingMs: 900_000,
    },
  );
  await page.evaluate(seedStoredSessions, [record]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toBeVisible();

  const t0 = await pageNow(page);
  await expect(clock(page)).toHaveText('Played 15:00 · 200 hands/hr');
  await runUntilMyTurn(page);
  await page.clock.runFor(10_000 - ((await pageNow(page)) - t0));
  const text = 'Played 15:10 · 198 hands/hr';
  await runUntil(page, async () => (await clock(page).textContent()) === text, {
    maxFakeMs: 999,
    label: `clock never read ${text}`,
  });
  await expect(clock(page)).toHaveText(text);
});

test("runUntilMyTurn returns after the user's turn effects have run", async ({ page }) => {
  await page.addInitScript(delayMessageChannels, LAG_MS);
  await installPausedClock(page);
  await page.addInitScript(spyOnSecondIntervals);
  await page.addInitScript(stubReplayWords, WORDS);
  await openHome(page);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(header(page)).toBeVisible();

  await runUntilMyTurn(page);
  const intervals = await page.evaluate(() => (window as unknown as IntervalWindow).__intervals);
  expect(intervals.at(-1)).toBe('set');
});

test('runUntil sees a change queued by its last slice', async ({ page }) => {
  await page.addInitScript(delayMessageChannels, LAG_MS);
  await installPausedClock(page);
  await openHome(page);
  await page.evaluate(() => {
    setTimeout(() => {
      queueMicrotask(() => {
        // Two hops: Playwright's clock queues its own MessageChannel yield ahead of the first (qa.md Q-3).
        const channel = new MessageChannel();
        let hops = 0;
        channel.port1.onmessage = () => {
          hops += 1;
          if (hops === 1) channel.port2.postMessage(0);
          else document.body.dataset.ticked = '1';
        };
        channel.port2.postMessage(0);
      });
    }, 1000);
  });

  const before = await pageNow(page);
  const seen = await runUntil(
    page,
    () => page.evaluate(() => document.body.dataset.ticked === '1'),
    { maxFakeMs: 999 },
  );
  expect(seen).toBe(true);
  expect((await pageNow(page)) - before).toBe(1000);
});

test('runUntil still throws at its bound without extra fake time', async ({ page }) => {
  await installPausedClock(page);
  await openHome(page);

  const before = await pageNow(page);
  await expect(
    runUntil(page, async () => null, { maxFakeMs: 100, label: 'never' }),
  ).rejects.toThrow(/^never after 100 ms fake \/ \d+ ms real$/);
  expect((await pageNow(page)) - before).toBe(100);
});
