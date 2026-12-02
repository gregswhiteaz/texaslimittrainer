import { sharedHandStore } from '../../storage/hand-store';
import { MigrationError, NewerDataError } from '../../storage/migrations';
import { loadStrategy } from './strategy-load';

/** Starts the strategy load and the storage open (with every due migration, TASK-13.6) together, and settles
 *  once both have. A failed migration is logged with its step and cause and rejects with its MigrationError,
 *  whatever the strategy did (TASK-13.7 A-5). So does a VersionError (the stored database is newer than this build),
 *  as NewerDataError (TASK-13.8 A-6). Otherwise rejects with the strategy error, if any; any other
 *  storage error is logged and does not stop launch (13.6 A-3): store calls then fail as before. */
export async function launchReady(
  strategy: () => Promise<void> = () => loadStrategy(),
  storage: () => Promise<void> = () => sharedHandStore().ready(),
): Promise<void> {
  const [strategyResult, storageResult] = await Promise.allSettled([strategy(), storage()]);
  if (storageResult.status === 'rejected') {
    const error: unknown = storageResult.reason;
    if (error instanceof MigrationError) {
      console.error(error.message, error.cause);
      throw error;
    }
    if (
      error !== null &&
      typeof error === 'object' &&
      (error as { name?: unknown }).name === 'VersionError'
    ) {
      console.error('Stored data is newer than this version', error);
      throw new NewerDataError(error);
    }
    console.error('Stored data could not be opened', error);
  }
  if (strategyResult.status === 'rejected') throw strategyResult.reason;
}
