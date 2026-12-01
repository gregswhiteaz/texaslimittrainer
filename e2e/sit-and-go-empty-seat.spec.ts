import { expect, test, type Page } from '@playwright/test';
import { handWrite } from '../src/table/session-record';
import { sitAndGoFinished } from '../tests/support/table-scenarios';
import { expectNoSeriousAxeViolations } from './support/axe';
import { header, seedStoredSessions } from './support/hand-records';
import { buildTableScenes, openTableScene, stubReplayWords } from './support/table-harness-bundle';

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];

let scenes: string;
test.beforeAll(async () => {
  scenes = await buildTableScenes();
});

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });
const seat = (page: Page, n: number) => page.locator(`li[data-seat="${n}"]`);

/** Opens Home, puts `records` into the sessions store, and reloads so Home reads them (as resume.spec.ts). */
async function homeWith(page: Page, records: readonly unknown[]): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.evaluate(seedStoredSessions, [...records]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
}

/** Seat 1 is empty (no name, stack or card back) and the other bots show names, stacks and card backs. */
async function expectSeatOneEmpty(page: Page): Promise<void> {
  await expect(seat(page, 1)).toHaveAttribute('data-empty', '');
  await expect(seat(page, 1).locator('[data-part]')).toHaveCount(0);
  await expect(seat(page, 1).locator('[data-card="back"]')).toHaveCount(0);
  await expect(seat(page, 1)).toHaveText('Empty seat');
  for (const [n, name] of [
    [2, 'Ben'],
    [3, 'Cal'],
    [4, 'Dee'],
    [6, 'Eli'],
  ] as const) {
    await expect(seat(page, n).locator('[data-part="name"]')).toHaveText(name);
    await expect(seat(page, n).locator('[data-part="stack"]')).toHaveText(/^\d[\d,]*$/);
    await expect(seat(page, n).locator('[data-card="back"]')).toHaveCount(1);
  }
  // The empty seat keeps a seat-sized slot (capped sizes, not exact pixels: Linux fonts are wider).
  const box = await seat(page, 1).boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(100);
  expect(box?.width ?? 0).toBeLessThanOrEqual(200);
}

test('a resumed sit-and-go deals past an empty seat with no read error', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const errors: string[] = [];
  page.on('console', (message) => errors.push(message.text()));
  await page.addInitScript(stubReplayWords, WORDS);

  const { session } = handWrite(sitAndGoFinished([0, 1979, 1500, 1500, 1500, 2521]), {
    sessionId: 'c'.repeat(32),
    startedAt: new Date('2026-11-29T10:00:00Z'),
    completedAt: new Date('2026-11-29T10:05:00Z'),
  });
  expect(session.seats[0]?.stack).toBe(0);

  await homeWith(page, [session]);
  await expect(resumeButton(page)).toBeVisible();
  expect(errors.filter((text) => text.includes('Session record could not be read'))).toEqual([]);
  await expectNoSeriousAxeViolations(page);

  await resumeButton(page).click();
  await expect(header(page)).toContainText('Sit-and-go · 6 players');
  await expect(page.getByRole('group', { name: 'Your actions' })).toBeVisible();
  await expectSeatOneEmpty(page);
  await expectNoSeriousAxeViolations(page);
  expect(errors.filter((text) => text.includes('Session record could not be read'))).toEqual([]);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));

  await openTableScene(page, scenes, 'sit-and-go-empty-seat');
  await expectSeatOneEmpty(page);
  await expectNoSeriousAxeViolations(page);
});
