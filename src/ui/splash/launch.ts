import { sharedHandStore } from '../../storage/hand-store';
import { loadStrategy } from './strategy-load';

/** Starts the strategy load and the storage open (with every due migration, TASK-13.6) together, and settles
 *  once both have. Rejects with the strategy error, if any. A storage error is logged and does not stop launch
 *  (A-3): store calls then fail as before. */
export async function launchReady(
  strategy: () => Promise<void> = () => loadStrategy(),
  storage: () => Promise<void> = () => sharedHandStore().ready(),
): Promise<void> {
  const [strategyResult, storageResult] = await Promise.allSettled([strategy(), storage()]);
  if (storageResult.status === 'rejected') {
    console.error('Stored data could not be opened', storageResult.reason);
  }
  if (strategyResult.status === 'rejected') throw strategyResult.reason;
}
