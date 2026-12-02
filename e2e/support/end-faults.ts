import type { Page } from '@playwright/test';

// TASK-13.15 A-5: test-only failure of the session end (one strict transaction over sessions, reports and
// hands) from a Playwright init script. Nothing here is imported from src/, so the production bundle carries no hook.

interface EndFaultWindow {
  __tlhEndAttempts?: number;
  __tlhEndCommitted?: () => boolean;
  __tlhReleaseEnd?: () => void;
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

/**
 * Init script (page.addInitScript(holdSessionEnd), after failSessionEnds). The first session-end transaction
 * that starts commits as usual, but its `oncomplete` handler (which settles endSession) waits until
 * `window.__tlhReleaseEnd()` runs, so the app sees the end succeed only then.
 */
export function holdSessionEnd(): void {
  const w = window as EndFaultWindow;
  const transaction = IDBDatabase.prototype.transaction;
  let held = false;
  IDBDatabase.prototype.transaction = function (
    this: IDBDatabase,
    names: string | string[],
    mode?: IDBTransactionMode,
    options?: IDBTransactionOptions,
  ): IDBTransaction {
    const tx = transaction.call(this, names, mode, options);
    const stores = typeof names === 'string' ? [names] : [...names];
    if (held || mode !== 'readwrite' || !stores.includes('reports')) return tx;
    held = true;
    let onComplete: ((event: Event) => void) | null = null;
    let completed: Event | null = null;
    let released = false;
    Object.defineProperty(tx, 'oncomplete', {
      set(handler: ((event: Event) => void) | null) {
        onComplete = handler;
      },
      get: () => onComplete,
    });
    tx.addEventListener('complete', (event) => {
      completed = event;
      if (released) onComplete?.(event);
    });
    w.__tlhEndCommitted = () => completed !== null;
    w.__tlhReleaseEnd = () => {
      released = true;
      if (completed !== null) onComplete?.(completed);
    };
    return tx;
  };
}

/** Whether the held session-end transaction has committed (its completion still withheld from the app). */
export const heldEndCommitted = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as EndFaultWindow).__tlhEndCommitted?.() ?? false);

/** Lets the app see the held session end settle, and returns once the app has rendered its outcome. */
export async function releaseSessionEnd(page: Page): Promise<void> {
  await page.evaluate(() => (window as EndFaultWindow).__tlhReleaseEnd?.());
  // The release settles the app's end promise in microtasks, which schedule React's render as a message task
  // before this later evaluate posts its own; so this message runs after that render.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      }),
  );
}

/** How many session-end transactions have started since the page loaded, failed ones included. */
export const endAttempts = (page: Page): Promise<number> =>
  page.evaluate(() => (window as EndFaultWindow).__tlhEndAttempts ?? 0);
