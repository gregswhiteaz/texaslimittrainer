import type { Page } from '@playwright/test';

// TASK-13.3 A-2: test-only failure of the hand write (hand record + session state, one transaction) from a
// Playwright init script. Nothing here is imported from src/, so the production bundle carries no hook.

export type WriteFaultStore = 'hands' | 'sessions';

interface WriteFaultWindow {
  __tlhWriteFault?: { store: WriteFaultStore; remaining: number };
  __tlhWriteFaultsFired?: number;
}

/**
 * Init script (page.addInitScript(installWriteFaults)). While `__tlhWriteFault.remaining` > 0, the armed store's
 * write in the next hand-write transaction (readwrite, scope holding both `hands` and `meta`) fails:
 * - `hands`: `add` throws a QuotaExceededError before anything is queued, so nothing commits;
 * - `sessions`: the real `put` is queued, then the transaction is aborted, which rolls everything back.
 * Each fault decrements `remaining` and increments `__tlhWriteFaultsFired`. Every other write passes through.
 */
export function installWriteFaults(): void {
  const faults = window as WriteFaultWindow;
  faults.__tlhWriteFaultsFired = 0;
  const take = (store: IDBObjectStore): boolean => {
    const fault = faults.__tlhWriteFault;
    const scope = store.transaction.objectStoreNames;
    if (
      fault === undefined ||
      fault.remaining <= 0 ||
      fault.store !== store.name ||
      store.transaction.mode !== 'readwrite' ||
      !scope.contains('hands') ||
      !scope.contains('meta')
    ) {
      return false;
    }
    fault.remaining -= 1;
    faults.__tlhWriteFaultsFired = (faults.__tlhWriteFaultsFired ?? 0) + 1;
    return true;
  };
  const add = IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add = function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ): IDBRequest<IDBValidKey> {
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
