import { sharedAdviceClient, type AdviceClient } from '../advice/advice-client';

/** A worker that has not answered `'ready'` by then counts as failed (TASK-2.12 A-1). */
export const STRATEGY_LOAD_TIMEOUT_MS = 10_000;

/** Resolves when the advice worker reports ready. Rejects on worker failure, or after timeoutMs, when it
 *  disposes the client so the next sharedAdviceClient() builds a fresh worker. Clears its timer when it settles. */
export function loadStrategy(
  client: () => AdviceClient = () => sharedAdviceClient(),
  timeoutMs: number = STRATEGY_LOAD_TIMEOUT_MS,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const advice = client();
    const timer = setTimeout(() => {
      advice.dispose();
      reject(new Error(`Advice worker not ready after ${timeoutMs} ms`));
    }, timeoutMs);
    advice.ready().then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
