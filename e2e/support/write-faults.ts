import type { Page } from '@playwright/test';

// TASK-13.3 A-2: test-only failure of the hand write (hand record + session state, one transaction) from a
// Playwright init script. Nothing here is imported from src/, so the production bundle carries no hook.

export type WriteFaultStore = 'hands' | 'sessions';

interface WriteFaultWindow {
  __tlhWriteFault?: { store: WriteFaultStore; remaining: number };
  __tlhWriteFaultsFired?: number;
  __tlhHandWritesStarted?: number;
  __tlhUnreportedWrites?: number;
}

/**
 * Init script (page.addInitScript(installWriteFaults)). While `__tlhWriteFault.remaining` > 0, the armed store's
 * write in the next hand-write transaction (readwrite, scope holding both `hands` and `meta`) fails:
 * - `hands`: `add` throws a QuotaExceededError before anything is queued, so nothing commits;
 * - `sessions`: the real `put` is queued, then the transaction is aborted, which rolls everything back.
 * Each fault decrements `remaining` and increments `__tlhWriteFaultsFired`. Every other write passes through.
 *
 * TASK-13.14: every hand-write `add` to `hands` increments `__tlhHandWritesStarted`, faulted or not. While
 * `__tlhUnreportedWrites` > 0, the next hand write commits for real but its transaction reports an error
 * instead of `complete`, so the app believes it failed (also counted in `__tlhWriteFaultsFired`).
 */
export function installWriteFaults(): void {
  const faults = window as WriteFaultWindow;
  faults.__tlhWriteFaultsFired = 0;
  faults.__tlhHandWritesStarted = 0;
  const handWrite = (store: IDBObjectStore): boolean => {
    const scope = store.transaction.objectStoreNames;
    return (
      store.transaction.mode === 'readwrite' && scope.contains('hands') && scope.contains('meta')
    );
  };
  const take = (store: IDBObjectStore): boolean => {
    const fault = faults.__tlhWriteFault;
    if (
      fault === undefined ||
      fault.remaining <= 0 ||
      fault.store !== store.name ||
      !handWrite(store)
    ) {
      return false;
    }
    fault.remaining -= 1;
    faults.__tlhWriteFaultsFired = (faults.__tlhWriteFaultsFired ?? 0) + 1;
    return true;
  };
  const onComplete = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
  // The transaction commits, but whatever complete handler the app sets is replaced by one that reports an error.
  const hideCompletion = (transaction: IDBTransaction): void => {
    Object.defineProperty(transaction, 'oncomplete', {
      configurable: true,
      get: () => onComplete?.get?.call(transaction) as unknown,
      set: () => {
        onComplete?.set?.call(transaction, () => {
          transaction.onerror?.call(transaction, new Event('error'));
        });
      },
    });
  };
  const add = IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add = function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ): IDBRequest<IDBValidKey> {
    if (this.name === 'hands' && handWrite(this)) {
      faults.__tlhHandWritesStarted = (faults.__tlhHandWritesStarted ?? 0) + 1;
      if ((faults.__tlhUnreportedWrites ?? 0) > 0) {
        faults.__tlhUnreportedWrites = (faults.__tlhUnreportedWrites ?? 0) - 1;
        faults.__tlhWriteFaultsFired = (faults.__tlhWriteFaultsFired ?? 0) + 1;
        const request = key === undefined ? add.call(this, value) : add.call(this, value, key);
        hideCompletion(this.transaction);
        return request;
      }
    }
    if (take(this)) throw new DOMException('Injected quota failure', 'QuotaExceededError');
    return key === undefined ? add.call(this, value) : add.call(this, value, key);
  };
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ): IDBRequest<IDBValidKey> {
    const fail = take(this);
    const request = key === undefined ? put.call(this, value) : put.call(this, value, key);
    if (fail) this.transaction.abort();
    return request;
  };
}

/** Arms `count` failures of `store`'s write in the next hand-write transactions. */
export async function armWriteFault(
  page: Page,
  store: WriteFaultStore,
  count: number,
): Promise<void> {
  await page.evaluate(
    ([name, remaining]) => {
      (window as WriteFaultWindow).__tlhWriteFault = { store: name, remaining };
    },
    [store, count] as const,
  );
}

/** How many write faults have fired since the page loaded. */
export const writeFaultsFired = (page: Page): Promise<number> =>
  page.evaluate(() => (window as WriteFaultWindow).__tlhWriteFaultsFired ?? 0);

/** Arms `count` hand writes that commit but are reported to the app as failed. */
export async function armUnreportedWrite(page: Page, count = 1): Promise<void> {
  await page.evaluate((remaining) => {
    (window as WriteFaultWindow).__tlhUnreportedWrites = remaining;
  }, count);
}

/** How many hand-write `add`s to `hands` have started since the page loaded, faulted ones included. */
export const handWritesStarted = (page: Page): Promise<number> =>
  page.evaluate(() => (window as WriteFaultWindow).__tlhHandWritesStarted ?? 0);
