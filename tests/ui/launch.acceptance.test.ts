import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPEN_TIMEOUT_MS, openHandStore } from '../../src/storage/hand-store';
import { launchReady } from '../../src/ui/splash/launch';
import { rawContents, seedV1, testSchema, v1Fixture } from '../support/schema-fixture';

// TASK-13.6 (AC#5): the launch splash stays up until the database open, with every due migration, has finished.

/** A promise with its settle functions. */
function deferred(): { promise: Promise<void>; resolve: () => void; reject: (e: Error) => void } {
  let resolve: () => void = () => undefined;
  let reject: (e: Error) => void = () => undefined;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets every queued callback run. */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 10));

/** 'pending' until `promise` settles, then 'resolved' or 'rejected'. */
function track(promise: Promise<void>): () => string {
  let state = 'pending';
  promise.then(
    () => (state = 'resolved'),
    () => (state = 'rejected'),
  );
  return () => state;
}

describe('Launch acceptance (TASK-13.6)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('launch waits for every migration step before Home', async () => {
    const factory = new IDBFactory();
    await seedV1(factory, 'fixture', v1Fixture());
    const log: string[] = [];
    const store = openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema(log));
    let logAtLaunch: string[] = [];
    await launchReady(
      () => Promise.resolve(),
      () => store.ready(),
    ).then(() => {
      logAtLaunch = [...log];
    });
    expect(logAtLaunch).toEqual(['1→2', '2→3']);
    const raw = await rawContents(factory, 'fixture');
    expect(raw.version).toBe(3);
    expect(raw.hands).toHaveLength(1000);
    expect(raw.hands.some((h) => Object.hasOwn(h as object, 'fixtureV2'))).toBe(false);

    const storage = deferred();
    const waiting = track(
      launchReady(
        () => Promise.resolve(),
        () => storage.promise,
      ),
    );
    await settle();
    expect(waiting()).toBe('pending');
    storage.resolve();
    await settle();
    expect(waiting()).toBe('resolved');

    const error = new Error('strategy failed');
    const later = deferred();
    const failing = launchReady(
      () => Promise.reject(error),
      () => later.promise,
    );
    const failed = track(failing);
    await settle();
    expect(failed()).toBe('pending');
    later.resolve();
    await expect(failing).rejects.toBe(error);
  });

  it('launch continues to Home when storage fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = new Error('x');
    await expect(
      launchReady(
        () => Promise.resolve(),
        () => Promise.reject(error),
      ),
    ).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith('Stored data could not be opened', error);
  });
});
