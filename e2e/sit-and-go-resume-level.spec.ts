import { expect, test, type Page } from '@playwright/test';
import { seatSession } from '../src/table/session';
import { sessionRecord, type SessionRecord } from '../src/table/session-record';
import { expectNoSeriousAxeViolations } from './support/axe';
import { seedStoredSessions } from './support/hand-records';
import { header } from './support/table-locators';

// TASK-5.6: Home's Resume entry shows a paused sit-and-go's level instead of the stake (REQ-002.6).

const ORIGIN = 'http://localhost:4173';
const SESSION_ID = 'e'.repeat(32);
const STARTED = new Date('2026-11-30T10:00:00Z');

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const resumeButton = (page: Page) => page.getByRole('button', { name: /^Resume session/ });

/** A resumable 6-seat sit-and-go after `handsPlayed` completed hands. */
function seededSession(handsPlayed: number): SessionRecord {
  return sessionRecord(
    { ...seatSession({ gameType: 'sit-and-go', players: 6 }), handNumber: handsPlayed + 1 },
    { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED },
  );
}

/** Stores `record` as the only paused session and reloads Home until it shows the Resume entry. */
async function seedHome(page: Page, record: SessionRecord): Promise<void> {
  await page.evaluate(seedStoredSessions, [record]);
  await page.reload();
  await expect(menu(page)).toHaveAttribute('data-paused', 'shown');
}

test("Home's Resume entry shows the paused sit-and-go's level", async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

  // (a) Paused after hand 24: the next hand is Level 3.
  await seedHome(page, seededSession(24));
  await expect(resumeButton(page).locator('.menu-subtitle')).toHaveText(
    'Sit-and-go · 6 players · Level 3 · 24 hands · paused',
  );
  await expect(resumeButton(page)).not.toContainText('40/80');
  await expectNoSeriousAxeViolations(page);

  // (b) Paused after hand 95: the final level, with no "(final)".
  await seedHome(page, seededSession(95));
  await expect(resumeButton(page).locator('.menu-subtitle')).toHaveText(
    'Sit-and-go · 6 players · Level 10 · 95 hands · paused',
  );

  // (c) Resuming deals hand 96 at the level the Resume entry named.
  await resumeButton(page).click();
  await expect(header(page)).toHaveText(
    /^Sit-and-go · 6 players · Level 10 \(final\) · 600\/1,200 · Hand #96/,
  );

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
