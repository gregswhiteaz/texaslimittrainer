import { expect, type Page } from '@playwright/test';

// Raw IndexedDB access to tlh-trainer from the page, independent of src/storage (TASK-3.9, TASK-3.10), and a
// helper that plays the user's hands by folding.

/** Runs in the page: every value in tlh-trainer's `store` ('hands', 'sessions', 'reports', 'settings' or 'meta') in key
 *  order, after opening the database at v6 (creating the stores as the app does if they are missing). */
export function readStore(store: string): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        open.result.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      }
      if (event.oldVersion < 2) open.result.createObjectStore('sessions', { keyPath: 'sessionId' });
      if (event.oldVersion < 3) open.result.createObjectStore('reports', { keyPath: 'sessionId' });
      if (event.oldVersion < 4) {
        open.result.createObjectStore('settings').put(
          {
            defaultSpeed: 'rapid',
            autoOpenReview: true,
            showOpponentStyles: true,
            fourColourDeck: false,
            botBanter: true,
            cardBack: 'blue',
          },
          'settings',
        );
      }
      if (event.oldVersion < 5) open.result.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction(store, 'readonly').objectStore(store).getAll();
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    };
  });
}

/** Runs in the page: adds `records` straight into tlh-trainer/hands (v6) in one transaction. */
export function seedStoredRecords(records: unknown[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        open.result.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      }
      if (event.oldVersion < 2) open.result.createObjectStore('sessions', { keyPath: 'sessionId' });
      if (event.oldVersion < 3) open.result.createObjectStore('reports', { keyPath: 'sessionId' });
      if (event.oldVersion < 4) {
        open.result.createObjectStore('settings').put(
          {
            defaultSpeed: 'rapid',
            autoOpenReview: true,
            showOpponentStyles: true,
            fourColourDeck: false,
            botBanter: true,
            cardBack: 'blue',
          },
          'settings',
        );
      }
      if (event.oldVersion < 5) open.result.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('hands', 'readwrite');
      const store = transaction.objectStore('hands');
      for (const record of records) store.add(record);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Runs in the page: puts `records` as they are into tlh-trainer/sessions (v6) in one transaction. */
export function seedStoredSessions(records: unknown[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        open.result.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      }
      if (event.oldVersion < 2) open.result.createObjectStore('sessions', { keyPath: 'sessionId' });
      if (event.oldVersion < 3) open.result.createObjectStore('reports', { keyPath: 'sessionId' });
      if (event.oldVersion < 4) {
        open.result.createObjectStore('settings').put(
          {
            defaultSpeed: 'rapid',
            autoOpenReview: true,
            showOpponentStyles: true,
            fourColourDeck: false,
            botBanter: true,
            cardBack: 'blue',
          },
          'settings',
        );
      }
      if (event.oldVersion < 5) open.result.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('sessions', 'readwrite');
      const store = transaction.objectStore('sessions');
      for (const record of records) store.put(record);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Runs in the page: puts `records` as they are into tlh-trainer/reports (v6) in one transaction. */
export function seedStoredReports(records: unknown[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        open.result.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      }
      if (event.oldVersion < 2) open.result.createObjectStore('sessions', { keyPath: 'sessionId' });
      if (event.oldVersion < 3) open.result.createObjectStore('reports', { keyPath: 'sessionId' });
      if (event.oldVersion < 4) {
        open.result.createObjectStore('settings').put(
          {
            defaultSpeed: 'rapid',
            autoOpenReview: true,
            showOpponentStyles: true,
            fourColourDeck: false,
            botBanter: true,
            cardBack: 'blue',
          },
          'settings',
        );
      }
      if (event.oldVersion < 5) open.result.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('reports', 'readwrite');
      const store = transaction.objectStore('reports');
      for (const record of records) store.put(record);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Runs in the page: every store of tlh-trainer (v6, created as readStore does) as `[key, value]` pairs in key
 *  order, read with a cursor in one transaction (TASK-12.4 A-5). */
export function readAllStores(): Promise<Record<string, [IDBValidKey, unknown][]>> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        open.result.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      }
      if (event.oldVersion < 2) open.result.createObjectStore('sessions', { keyPath: 'sessionId' });
      if (event.oldVersion < 3) open.result.createObjectStore('reports', { keyPath: 'sessionId' });
      if (event.oldVersion < 4) {
        open.result.createObjectStore('settings').put(
          {
            defaultSpeed: 'rapid',
            autoOpenReview: true,
            showOpponentStyles: true,
            fourColourDeck: false,
            botBanter: true,
            cardBack: 'blue',
          },
          'settings',
        );
      }
      if (event.oldVersion < 5) open.result.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const names = Array.from(db.objectStoreNames);
      const transaction = db.transaction(names, 'readonly');
      const all: Record<string, [IDBValidKey, unknown][]> = {};
      for (const name of names) {
        const entries: [IDBValidKey, unknown][] = [];
        all[name] = entries;
        const cursor = transaction.objectStore(name).openCursor();
        cursor.onsuccess = () => {
          const at = cursor.result;
          if (at === null) return;
          entries.push([at.key, at.value]);
          at.continue();
        };
      }
      transaction.oncomplete = () => {
        db.close();
        resolve(all);
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Runs in the page: puts each `[store, key, value]` into tlh-trainer (v6) in one transaction; a null key
 *  means the store's key path gives the key. */
export function seedStoredEntries(entries: [string, IDBValidKey | null, unknown][]): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        open.result.createObjectStore('hands', { keyPath: ['sessionId', 'handNumber'] });
      }
      if (event.oldVersion < 2) open.result.createObjectStore('sessions', { keyPath: 'sessionId' });
      if (event.oldVersion < 3) open.result.createObjectStore('reports', { keyPath: 'sessionId' });
      if (event.oldVersion < 4) {
        open.result.createObjectStore('settings').put(
          {
            defaultSpeed: 'rapid',
            autoOpenReview: true,
            showOpponentStyles: true,
            fourColourDeck: false,
            botBanter: true,
            cardBack: 'blue',
          },
          'settings',
        );
      }
      if (event.oldVersion < 5) open.result.createObjectStore('meta');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction(
        [...new Set(entries.map(([store]) => store))],
        'readwrite',
      );
      for (const [store, key, value] of entries) {
        if (key === null) transaction.objectStore(store).put(value);
        else transaction.objectStore(store).put(value, key);
      }
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}

/** Runs in the page: clones each session's hands from its pool (pool[i % length], hand i + 1, completedAt
 *  startedAt + (i + 1) s) and adds them raw to tlh-trainer/hands (v6), one transaction per session. The 100,000-hand
 *  seed of TASK-11.12 A-2, shared from TASK-13.9 on. */
export async function seedScaleHands({
  pools,
  sessions,
}: {
  pools: Record<string, unknown[]>;
  sessions: { sessionId: string; startedAt: number; hands: number; pool: string }[];
}): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('tlh-trainer', 6);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  for (const { sessionId, startedAt, hands, pool } of sessions) {
    const records = pools[pool] as object[];
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('hands', 'readwrite');
      const store = transaction.objectStore('hands');
      for (let i = 0; i < hands; i++) {
        store.add({
          ...structuredClone(records[i % records.length]),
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

export const storedRecords = (page: Page): Promise<Record<string, unknown>[]> =>
  page.evaluate(readStore, 'hands') as Promise<Record<string, unknown>[]>;

export const storedSessions = (page: Page): Promise<Record<string, unknown>[]> =>
  page.evaluate(readStore, 'sessions') as Promise<Record<string, unknown>[]>;

export const storedReports = (page: Page): Promise<Record<string, unknown>[]> =>
  page.evaluate(readStore, 'reports') as Promise<Record<string, unknown>[]>;

export const storedCount = async (page: Page): Promise<number> =>
  (await storedRecords(page)).length;

export const header = (page: Page) => page.locator('.table-header-line');
export const handOver = (page: Page) => page.getByRole('status').filter({ hasText: 'Hand over' });
const yourActions = (page: Page) => page.getByRole('group', { name: 'Your actions' });
const enabledActions = (page: Page) =>
  page.locator('[aria-label="Your actions"] button:not(:disabled)');

/** The hand number in the header, or null before the table shows one. */
export async function headerHand(page: Page): Promise<number | null> {
  if ((await header(page).count()) === 0) return null;
  const match = /Hand #(\d+)$/.exec((await header(page).textContent()) ?? '');
  return match ? Number(match[1]) : null;
}

async function actionCount(page: Page): Promise<number> {
  return Number(
    await page.getByRole('region', { name: 'Table' }).getAttribute('data-action-count'),
  );
}

/** Clicks Fold, or Check/Call when the user cannot fold (`play: 'call'` always checks or calls). A sit-and-go
 *  Call has no $ (TASK-5.3). */
async function act(page: Page, play: 'fold' | 'call'): Promise<void> {
  const texts = await yourActions(page).getByRole('button').allTextContents();
  const name =
    play === 'fold' && texts.includes('Fold')
      ? 'Fold'
      : texts.includes('Check')
        ? 'Check'
        : /^Call \$?\d+$/;
  const before = await actionCount(page);
  await yourActions(page)
    .getByRole('button', { name, exact: typeof name === 'string' })
    .click();
  await expect.poll(() => actionCount(page)).toBeGreaterThan(before);
}

/**
 * Advances with `advance` (one fake or real slice) and acts at each of the user's turns until hand
 * `handNumber`'s result is shown.
 */
export async function playToResult(
  page: Page,
  handNumber: number,
  advance: () => Promise<void>,
  { play = 'fold', maxSlices = 2000 }: { play?: 'fold' | 'call'; maxSlices?: number } = {},
): Promise<void> {
  for (let slice = 0; slice < maxSlices; slice++) {
    if ((await headerHand(page)) === handNumber) {
      if ((await handOver(page).count()) > 0) return;
      if ((await enabledActions(page).count()) > 0) {
        await act(page, play);
        continue;
      }
    }
    await advance();
  }
  throw new Error(`playToResult: hand ${handNumber} has no result after ${maxSlices} slices`);
}

/** Advances until the header shows hand `handNumber`. A hand held for Deal next hand (a graded lone preflop
 *  fold holds since TASK-15.2) fails the helper unless the caller passes `{ dealNext: true }` to click it.
 *  A numeric `options` is `maxSlices`. */
export async function advanceToHand(
  page: Page,
  handNumber: number,
  advance: () => Promise<void>,
  options: number | { maxSlices?: number; dealNext?: boolean } = 400,
): Promise<void> {
  const { maxSlices = 400, dealNext = false } =
    typeof options === 'number' ? { maxSlices: options } : options;
  const dealNextButton = page.getByRole('button', { name: 'Deal next hand', exact: true });
  for (let slice = 0; slice < maxSlices; slice++) {
    if ((await headerHand(page)) === handNumber) return;
    if (await dealNextButton.isVisible()) {
      if (!dealNext) {
        throw new Error(
          `advanceToHand: the next hand is held for Deal next hand before hand ${handNumber}; pass { dealNext: true } to click it`,
        );
      }
      await dealNextButton.click();
    }
    await advance();
  }
  throw new Error(`advanceToHand: hand ${handNumber} not dealt after ${maxSlices} slices`);
}
