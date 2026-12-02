import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAppVersionRecord } from '../../src/storage/app-version-record';

// TASK-13.8: the version record parser, checkUpdate's failure paths and the once-per-page-load launch check.

const shared = vi.hoisted(() => ({
  store: null as {
    readLastRunVersion: () => Promise<string | null>;
    writeLastRunVersion: (version: string) => Promise<void>;
  } | null,
}));

vi.mock('../../src/storage/hand-store', () => ({ sharedHandStore: () => shared.store }));
vi.mock('../../src/ui/app-version', () => ({ APP_VERSION: '1.0.1' }));

type Module = typeof import('../../src/pwa/update-notice');
let notice: Module;

beforeEach(async () => {
  vi.resetModules();
  notice = await import('../../src/pwa/update-notice');
});

afterEach(() => {
  vi.restoreAllMocks();
  shared.store = null;
});

function fakeStore(read: () => Promise<string | null>, write = () => Promise.resolve()) {
  return { readLastRunVersion: vi.fn(read), writeLastRunVersion: vi.fn(write) };
}

describe('parseAppVersionRecord', () => {
  it('returns the version of a valid record and null for anything else', () => {
    expect(parseAppVersionRecord({ version: '1.0.0' })).toBe('1.0.0');
    for (const value of [undefined, null, [], {}, { version: '' }, { version: 3 }, '1.0.0']) {
      expect(parseAppVersionRecord(value)).toBeNull();
    }
  });
});

describe('updateNoticeText', () => {
  it('names the version', () => {
    expect(notice.updateNoticeText('2.3.4')).toBe('Updated to version 2.3.4');
  });
});

describe('checkUpdate', () => {
  it('an invalid stored record (read as null) is overwritten with no notice', async () => {
    const store = fakeStore(() => Promise.resolve(null));
    expect(await notice.checkUpdate(store, '1.0.1')).toBeNull();
    expect(store.writeLastRunVersion.mock.calls).toEqual([['1.0.1']]);
  });

  it('the same version writes nothing; a different one is written and returned', async () => {
    const same = fakeStore(() => Promise.resolve('1.0.1'));
    expect(await notice.checkUpdate(same, '1.0.1')).toBeNull();
    expect(same.writeLastRunVersion).not.toHaveBeenCalled();
    const older = fakeStore(() => Promise.resolve('1.0.0'));
    expect(await notice.checkUpdate(older, '1.0.1')).toBe('1.0.1');
    expect(older.writeLastRunVersion.mock.calls).toEqual([['1.0.1']]);
  });

  it('a failed read rejects with its error and writes nothing', async () => {
    const error = new Error('read failed');
    const store = fakeStore(() => Promise.reject(error));
    await expect(notice.checkUpdate(store, '1.0.1')).rejects.toBe(error);
    expect(store.writeLastRunVersion).not.toHaveBeenCalled();
  });

  it('a failed write rejects with its error', async () => {
    const error = new Error('write failed');
    const store = fakeStore(
      () => Promise.resolve('1.0.0'),
      () => Promise.reject(error),
    );
    await expect(notice.checkUpdate(store, '1.0.1')).rejects.toBe(error);
  });
});

describe('launchUpdateNotice', () => {
  it('checks the shared store against APP_VERSION once per page load', async () => {
    shared.store = fakeStore(() => Promise.resolve('1.0.0'));
    const first = notice.launchUpdateNotice();
    expect(notice.launchUpdateNotice()).toBe(first);
    expect(await first).toBe('1.0.1');
    expect(shared.store.readLastRunVersion).toHaveBeenCalledTimes(1);
    expect(shared.store.writeLastRunVersion).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['read', fakeStore(() => Promise.reject(new Error('read failed')))],
    [
      'write',
      fakeStore(
        () => Promise.resolve('1.0.0'),
        () => Promise.reject(new Error('write failed')),
      ),
    ],
  ])('a failed %s resolves null and logs once', async (step, store) => {
    shared.store = store;
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await notice.launchUpdateNotice()).toBeNull();
    expect(await notice.launchUpdateNotice()).toBeNull();
    expect(log.mock.calls).toEqual([
      ['App version could not be recorded', new Error(`${step} failed`)],
    ]);
  });
});
