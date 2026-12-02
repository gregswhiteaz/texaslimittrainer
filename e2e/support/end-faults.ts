import type { Page } from '@playwright/test';

// TASK-13.15 A-5: test-only failure of the session end (one strict transaction over sessions, reports and
// hands) from a Playwright init script. Nothing here is imported from src/, so the production bundle carries no hook.

interface EndFaultWindow {
  __tlhEndAttempts?: number;
}

/**
 * Init script (page.addInitScript(failSessionEnds, count)). Every read-write transaction whose scope includes
 * `reports` counts in `__tlhEndAttempts`; the first `count` of them throw an UnknownError before anything is
 * written, so those end attempts reject and change nothing.
 */
export function failSessionEnds(count: number): void {
  const w = window as EndFaultWindow;
  w.__tlhEndAttempts = 0;
  const transaction = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction = function (
    this: IDBDatabase,
    names: string | string[],
    mode?: IDBTransactionMode,
    options?: IDBTransactionOptions,
  ): IDBTransaction {
    const stores = typeof names === 'string' ? [names] : [...names];
    if (mode === 'readwrite' && stores.includes('reports')) {
      w.__tlhEndAttempts = (w.__tlhEndAttempts ?? 0) + 1;
      if (w.__tlhEndAttempts <= count) throw new DOMException('Injected failure', 'UnknownError');
    }
    return transaction.call(this, names, mode, options);
  };
}

/** How many session-end transactions have started since the page loaded, failed ones included. */
export const endAttempts = (page: Page): Promise<number> =>
  page.evaluate(() => (window as EndFaultWindow).__tlhEndAttempts ?? 0);
