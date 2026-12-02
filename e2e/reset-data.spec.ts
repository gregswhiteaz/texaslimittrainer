import { expect, test, type Page } from '@playwright/test';
import type { HandRecord } from '../src/table/hand-record';
import { seatSession } from '../src/table/session';
import { sessionRecord } from '../src/table/session-record';
import { sessionReport } from '../src/table/session-report';
import { mixedGrades, statRecords, type StatSession } from '../tests/support/stat-records';
import {
  scalePools,
  scaleSessionRecord,
  type ScaleSession,
} from '../tests/support/statistics-speed';
import { expectNoSeriousAxeViolations } from './support/axe';
import {
  header,
  playToResult,
  readAllStores,
  readStore,
  seedStoredEntries,
  seedStoredRecords,
  seedStoredReports,
  seedStoredSessions,
} from './support/hand-records';
import {
  armSessionsHold,
  holdSessionsWrite,
  releaseSessionsHold,
  sessionsHoldState,
} from './support/hold-writes';
import {
  axeWithPausedClock,
  installPausedClock,
  runUntilMyTurn,
  slices,
} from './support/paused-clock';
import { stubReplayWords } from './support/table-harness-bundle';

// TASK-12.4: Settings → Reset all data… asks first, then deletes every stored record in one transaction and opens
// Home in its first-use state (REQ-051, REQ-053.1, REQ-057.1).

const ORIGIN = 'http://localhost:4173';
const WORDS = [0x9e3779b9, 1, 2, 3];
const FIRST_USE = 'No sessions yet — start a new game to begin training.';
const FAILED = 'Your data could not be deleted, so nothing was changed.';
const STORES = ['hands', 'meta', 'reports', 'sessions', 'settings'];
const EMPTY = Object.fromEntries(STORES.map((name) => [name, []]));
const SESSION_ID = 'd'.repeat(32);

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const homeHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'TLH Trainer' });
const settingsHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Settings' });
const resetButton = (page: Page) =>
  page.getByRole('button', { name: 'Reset all data…', exact: true });
const resetDialog = (page: Page) => page.getByRole('dialog', { name: 'Delete all your data?' });
const cancelButton = (page: Page) =>
  resetDialog(page).getByRole('button', { name: 'Cancel', exact: true });
const deleteButton = (page: Page) =>
  resetDialog(page).getByRole('button', { name: 'Delete everything', exact: true });
const overlay = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const settingsControl = (page: Page) =>
  page.locator('.table-header-actions').getByRole('button', { name: 'Settings', exact: true });
const stylesToggle = (page: Page) =>
  page.getByRole('checkbox', { name: 'Show opponent styles at the table' });
const allStores = (page: Page) => page.evaluate(readAllStores);
/** TASK-13.8 Q-6: every launch also stores meta['appVersion']. */
const withoutAppVersion = (meta: [IDBValidKey, unknown][] | undefined) =>
  (meta ?? []).filter(([key]) => key !== 'appVersion');
const persistCalls = (page: Page): Promise<number> =>
  page.evaluate(() => Number(localStorage.getItem('tlhPersistCalls') ?? '0'));
const fakeSlice = (page: Page) => () => page.clock.runFor(50);

/** Init script (copied from e2e/persistent-storage.spec.ts, `true` mode): persist() answers true and each
 *  call is counted in localStorage['tlhPersistCalls'], so the count survives a reload. */
function stubPersist(): void {
  Object.defineProperty(StorageManager.prototype, 'persist', {
    configurable: true,
    writable: true,
    value: function () {
      const calls = Number(localStorage.getItem('tlhPersistCalls') ?? '0');
      localStorage.setItem('tlhPersistCalls', String(calls + 1));
      return Promise.resolve(true);
    },
  });
}

/** Init script: while window.__tlhResetFault is true, the next clear() of `meta` aborts its transaction once
 *  it has succeeded (after `hands` was cleared too), then the flag is reset. */
function faultMetaClear(): void {
  const fault = window as { __tlhResetFault?: boolean };
  const clear = IDBObjectStore.prototype.clear;
  IDBObjectStore.prototype.clear = function (this: IDBObjectStore): IDBRequest<undefined> {
    const request = clear.call(this);
    if (fault.__tlhResetFault === true && this.name === 'meta') {
      fault.__tlhResetFault = false;
      request.addEventListener('success', () => this.transaction.abort());
    }
    return request;
  };
}

/** Init script: while window.__tlhGradeHold is true, every grade request posted to a Worker is kept back, so the
 *  hand write still waits on its grades and has opened no IndexedDB transaction. window.__tlhReleaseGrades()
 *  ends the hold and posts the kept requests. */
function holdGradeRequests(): void {
  const hold = window as {
    __tlhGradeHold?: boolean;
    __tlhHeldGrades?: number;
    __tlhReleaseGrades?: () => void;
  };
  const held: [Worker, unknown][] = [];
  const postMessage = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: unknown[]) {
    if (hold.__tlhGradeHold === true && (message as { kind?: unknown }).kind === 'grade') {
      held.push([this, message]);
      hold.__tlhHeldGrades = held.length;
      return;
    }
    (postMessage as (...args: unknown[]) => void).call(this, message, ...rest);
  } as typeof Worker.prototype.postMessage;
  hold.__tlhReleaseGrades = () => {
    hold.__tlhGradeHold = false;
    for (const [worker, message] of held.splice(0)) postMessage.call(worker, message);
  };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(stubPersist);
});

/** First launch: waits for Home and for the launch's persistent-storage record and the launch's appVersion
 *  record (TASK-13.8). */
async function launch(page: Page): Promise<void> {
  await page.goto('/');
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect
    .poll(async () => (await allStores(page)).meta?.map(([key]) => key))
    .toEqual(['appVersion', 'persistentStorage']);
}

/** AC#3 seed: 3 ended sessions with their reports and a paused session (500 hands), changed settings, and
 *  lastConfig and actionLog records beside the launch's persistentStorage record; then reloads Home. */
async function seedEverything(page: Page): Promise<void> {
  const start = Date.UTC(2026, 10, 1);
  const sessions: StatSession[] = [150, 150, 150, 50].map((hands, s) => ({
    sessionId: String(s + 1).repeat(32),
    startedAt: new Date(start + s * 3_600_000),
    hands,
    ended: s < 3,
  }));
  const { records, sessions: stored } = statRecords(sessions, mixedGrades);
  const reports = stored.slice(0, 3).map((session) =>
    sessionReport(
      session,
      new Date(session.endedAt ?? ''),
      records.filter((r) => r.sessionId === session.sessionId),
    ),
  );
  await page.evaluate(seedStoredSessions, stored);
  await page.evaluate(seedStoredRecords, records);
  await page.evaluate(seedStoredReports, reports);
  await page.evaluate(seedStoredEntries, [
    [
      'settings',
      'settings',
      {
        defaultSpeed: 'realistic',
        autoOpenReview: false,
        showOpponentStyles: false,
        fourColourDeck: true,
        botBanter: false,
      },
    ],
    [
      'meta',
      'lastConfig',
      {
        gameType: 'cash',
        players: 9,
        stake: { smallBet: 10, bigBet: 20 },
        preset: 'Tough',
        styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
      },
    ],
    ['meta', 'actionLog', { collapsed: true }],
  ] as [string, string, unknown][]);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(page.getByRole('button', { name: /^Resume session/ })).toBeVisible();
}

async function openSettings(page: Page): Promise<void> {
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(settingsHeading(page)).toBeFocused();
  await expect(stylesToggle(page)).toBeEnabled();
}

async function openResetDialog(page: Page): Promise<void> {
  await resetButton(page).click();
  await expect(resetDialog(page)).toBeVisible();
  await expect(cancelButton(page)).toBeFocused();
}

/** Home in its first-use state: no snapshot and no Resume session. */
async function expectFirstUseHome(page: Page): Promise<void> {
  await expect(homeHeading(page)).toBeFocused();
  await expect(page.locator('.home-first-use')).toHaveText(FIRST_USE);
  await expect(page.getByRole('region', { name: 'Last session' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Resume session/ })).toHaveCount(0);
}

/** Settings and Game Config show the defaults (AC#6). Ends on Home. */
async function expectDefaults(page: Page): Promise<void> {
  await openSettings(page);
  const speed = page.getByRole('group', { name: 'Default speed' });
  await expect(speed.getByRole('radio', { name: 'Rapid', exact: true })).toBeChecked();
  await expect(
    page.getByRole('checkbox', { name: 'Open the hand review panel after every hand' }),
  ).toBeChecked();
  await expect(stylesToggle(page)).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Two-colour', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Bot banter' })).toBeChecked();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: '← Home' }).click();

  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'New game' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Cash game', exact: true })).toBeChecked();
  const selected = (label: string) =>
    page.getByLabel(label).evaluate((el: HTMLSelectElement) => el.selectedOptions[0]?.textContent);
  expect(await selected('Players at the table')).toBe('6 (6-max)');
  expect(await selected('Stakes (small bet / big bet)')).toBe('$4 / $8');
  await expect(
    page
      .getByRole('radiogroup', { name: 'Line-up' })
      .getByRole('radio', { name: 'Mixed', exact: true }),
  ).toBeChecked();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Speed' })
      .getByRole('radio', { name: 'Rapid', exact: true }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(homeHeading(page)).toBeVisible();
}

test('Reset all data opens a confirmation with Cancel focused', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await launch(page);
  await openSettings(page);
  await openResetDialog(page);

  await expect(resetDialog(page)).toHaveAccessibleDescription(/permanently deleted/);
  await expect(resetDialog(page)).toHaveAccessibleDescription(/There is no backup/);
  await expect(resetDialog(page).getByRole('button')).toHaveText(['Cancel', 'Delete everything']);
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});

test('Cancel, Enter and Escape leave every stored record unchanged', async ({ page }) => {
  await launch(page);
  await seedEverything(page);
  const before = await allStores(page);
  expect(before.hands).toHaveLength(500);
  expect(before.sessions).toHaveLength(4);
  expect(before.reports).toHaveLength(3);
  expect(before.meta?.map(([key]) => key).sort()).toEqual([
    'actionLog',
    'appVersion',
    'lastConfig',
    'persistentStorage',
  ]);
  await openSettings(page);

  const dismissals: [string, () => Promise<void>][] = [
    ['Cancel', () => cancelButton(page).click()],
    ['Enter', () => page.keyboard.press('Enter')],
    ['Escape', () => page.keyboard.press('Escape')],
  ];
  for (const [name, dismiss] of dismissals) {
    await openResetDialog(page);
    await dismiss();
    await expect(resetDialog(page), name).toBeHidden();
    await expect(resetButton(page), name).toBeFocused();
    expect(await allStores(page), name).toEqual(before);
  }
});

test('Delete everything clears every store and opens first-use Home with default settings', async ({
  page,
}) => {
  await launch(page);
  await seedEverything(page);
  await openSettings(page);
  await openResetDialog(page);
  await deleteButton(page).click();

  await expectFirstUseHome(page);
  expect(await allStores(page)).toEqual(EMPTY);
  await expectDefaults(page);

  // The seeded collapsed action log is forgotten in memory too: a new game shows it expanded.
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Action log' }).getByRole('button'),
  ).toHaveAttribute('aria-expanded', 'true');
  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(stylesToggle(page)).toBeEnabled();
  await openResetDialog(page);
  await deleteButton(page).click();
  await expectFirstUseHome(page);
  expect(await allStores(page)).toEqual(EMPTY);

  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect(page.locator('.home-first-use')).toHaveText(FIRST_USE);
  await expect(page.getByRole('region', { name: 'Last session' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Resume session/ })).toHaveCount(0);
  await expectDefaults(page);
  const after = await allStores(page);
  expect({ ...after, meta: [] }).toEqual(EMPTY);
});

test('after a reset the next launch asks for persistent storage again', async ({ page }) => {
  await launch(page);
  expect(await persistCalls(page)).toBe(1);
  expect(withoutAppVersion((await allStores(page)).meta)).toEqual([
    ['persistentStorage', { granted: true }],
  ]);

  await openSettings(page);
  await openResetDialog(page);
  await deleteButton(page).click();
  await expectFirstUseHome(page);
  expect((await allStores(page)).meta).toEqual([]);
  expect(await persistCalls(page)).toBe(1);

  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await expect.poll(() => persistCalls(page)).toBe(2);
  await expect
    .poll(async () => withoutAppVersion((await allStores(page)).meta))
    .toEqual([['persistentStorage', { granted: true }]]);
});

test('reset from the table overlay deletes the active session and writes no report', async ({
  page,
}) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await launch(page);
  const now = await page.evaluate(() => Date.now());
  const { records } = statRecords(
    [{ sessionId: SESSION_ID, startedAt: new Date(now - 3_600_000), hands: 29, ended: false }],
    mixedGrades,
  );
  const session = sessionRecord(
    { ...seatSession(), handNumber: 30 },
    { sessionId: SESSION_ID, startedAt: new Date(now - 3_600_000), updatedAt: new Date(now) },
  );
  expect(session.handsPlayed).toBe(29);
  await page.evaluate(seedStoredSessions, [session]);
  await page.evaluate(seedStoredRecords, records);
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await page.getByRole('button', { name: /^Resume session/ }).click();
  await expect(header(page)).toHaveText(/ · Hand #30$/);
  await runUntilMyTurn(page);

  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(stylesToggle(page)).toBeEnabled();
  await openResetDialog(page);
  await page.keyboard.press('Escape');
  await expect(resetDialog(page)).toBeHidden();
  await expect(overlay(page)).toBeVisible();
  await expect(resetButton(page)).toBeFocused();

  await openResetDialog(page);
  await axeWithPausedClock(page);
  await deleteButton(page).click();
  await expectFirstUseHome(page);
  const emptied = async () => {
    const stores = await allStores(page);
    return [stores.sessions, stores.hands, stores.reports];
  };
  expect(await emptied()).toEqual([[], [], []]);
  await slices(page, 100);
  expect(await emptied()).toEqual([[], [], []]);
  await expect(page.locator('.home-first-use')).toHaveText(FIRST_USE);
});

test('a held hand write finishes before the reset clears it', async ({ page }) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(holdSessionsWrite);
  await launch(page);
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
  await armSessionsHold(page, ['hands', 'meta', 'sessions']);
  await playToResult(page, 1, fakeSlice(page));
  await expect.poll(() => sessionsHoldState(page)).toBe('held');

  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await openResetDialog(page);
  await deleteButton(page).click();
  await expect(resetDialog(page)).toBeVisible();
  await expect(cancelButton(page)).toBeDisabled();
  await expect(deleteButton(page)).toBeDisabled();
  expect(await sessionsHoldState(page)).toBe('held');

  await releaseSessionsHold(page);
  await expectFirstUseHome(page);
  expect(await allStores(page)).toEqual(EMPTY);
});

test('a hand write still waiting on its grades finishes before the reset clears it', async ({
  page,
}) => {
  await installPausedClock(page);
  await page.addInitScript(stubReplayWords, WORDS);
  await page.addInitScript(holdGradeRequests);
  await launch(page);
  await menu(page)
    .getByRole('button', { name: /^New game/ })
    .click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(header(page)).toBeVisible();
  await page.evaluate(() => {
    (window as { __tlhGradeHold?: boolean }).__tlhGradeHold = true;
  });
  await playToResult(page, 1, fakeSlice(page));
  expect(
    await page.evaluate(() => (window as { __tlhHeldGrades?: number }).__tlhHeldGrades ?? 0),
  ).toBeGreaterThan(0);
  expect((await allStores(page)).hands).toEqual([]);

  await settingsControl(page).click();
  await expect(overlay(page)).toBeVisible();
  await openResetDialog(page);
  await deleteButton(page).click();
  await expect(resetDialog(page)).toBeVisible();
  await expect(cancelButton(page)).toBeDisabled();
  await expect(deleteButton(page)).toBeDisabled();
  const waiting = await allStores(page);
  expect(waiting.hands).toEqual([]);
  expect(waiting.sessions).toHaveLength(1);

  await page.evaluate(() => (window as { __tlhReleaseGrades?: () => void }).__tlhReleaseGrades?.());
  await expectFirstUseHome(page);
  expect(await allStores(page)).toEqual(EMPTY);
  await slices(page, 100);
  expect(await allStores(page)).toEqual(EMPTY);
});

test('a failed reset changes nothing and shows an alert', async ({ page }) => {
  await page.addInitScript(faultMetaClear);
  await launch(page);
  await seedEverything(page);
  const before = await allStores(page);
  await openSettings(page);
  await openResetDialog(page);

  await page.evaluate(() => {
    (window as { __tlhResetFault?: boolean }).__tlhResetFault = true;
  });
  await deleteButton(page).click();
  await expect(resetDialog(page).getByRole('alert')).toHaveText(FAILED);
  await expect(resetDialog(page)).toBeVisible();
  await expect(cancelButton(page)).toBeEnabled();
  await expect(cancelButton(page)).toBeFocused();
  await expect(deleteButton(page)).toBeEnabled();
  expect(await allStores(page)).toEqual(before);

  await deleteButton(page).click();
  await expectFirstUseHome(page);
  expect(await allStores(page)).toEqual(EMPTY);
});

/** Runs in the page (copied from e2e/statistics-speed.spec.ts): clones each session's hands from its pool and adds
 *  them raw to tlh-trainer/hands, one transaction per session. */
async function seedScaleHands({
  pool,
  sessions,
}: {
  pool: unknown[];
  sessions: { sessionId: string; startedAt: number; hands: number }[];
}): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  for (const { sessionId, startedAt, hands } of sessions) {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('hands', 'readwrite');
      const store = transaction.objectStore('hands');
      for (let i = 0; i < hands; i++) {
        store.add({
          ...structuredClone(pool[i % pool.length] as object),
          sessionId,
          handNumber: i + 1,
          completedAt: new Date(startedAt + (i + 1) * 1000).toISOString(),
        });
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
  db.close();
}

test('with 100,000 stored hands Settings opens and Delete everything empties storage', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'storage scale checked in Chromium on every push (A-7)');
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await launch(page);

  const layout = Array.from({ length: 500 }, (_, s): ScaleSession => ({
    sessionId: s.toString(16).padStart(32, '0'),
    startedAt: new Date(Date.UTC(2026, 0, 1) + s * 3_600_000),
    hands: 200,
    ended: true,
    players: 6,
    gameType: 'cash',
    lineUp: 'Mixed',
  }));
  const pool = scalePools()['cash 6 Mixed'] as readonly HandRecord[];
  await page.evaluate(seedStoredSessions, layout.map(scaleSessionRecord));
  await page.evaluate(seedScaleHands, {
    pool: pool as unknown[],
    sessions: layout.map((s) => ({
      sessionId: s.sessionId,
      startedAt: s.startedAt.getTime(),
      hands: s.hands,
    })),
  });
  await page.reload();
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');

  await openSettings(page);
  await expect(resetButton(page)).toBeEnabled();
  expect(pageErrors).toEqual([]);
  await openResetDialog(page);
  await deleteButton(page).click();
  await expectFirstUseHome(page);
  expect(await page.evaluate(readStore, 'hands')).toEqual([]);
  expect(pageErrors).toEqual([]);
});
