import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SessionReport } from '../../src/table/session-report';
import { endLeftSession } from '../../src/ui/end-left-session';

// TASK-13.15 SPEC-05: one end attempt of a left session as an outcome; it never rejects.

const ID = '0123456789abcdef0123456789abcdef';
const T = new Date('2026-12-02T10:00:00Z');
const R = { sessionId: ID } as SessionReport;

type Result<T> = { resolve: T } | { reject: unknown };

function ender(end: Result<SessionReport | null>, report?: Result<SessionReport | null>) {
  const settle = <T>(result: Result<T>): Promise<T> =>
    'resolve' in result ? Promise.resolve(result.resolve) : Promise.reject(result.reject);
  return {
    endSession: vi.fn(() => settle(end)),
    getReport: vi.fn(() =>
      report === undefined ? Promise.reject(new Error('unexpected')) : settle(report),
    ),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('endLeftSession', () => {
  it('endLeftSession maps every end result to one outcome', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const constraint = new DOMException('ended', 'ConstraintError');
    const unknown = new DOMException('x', 'UnknownError');
    const readFailure = new Error('read');
    const cases: readonly [
      ReturnType<typeof ender>,
      Awaited<ReturnType<typeof endLeftSession>>,
      unknown,
    ][] = [
      [ender({ resolve: R }), { kind: 'report', report: R }, undefined],
      [ender({ resolve: null }), { kind: 'home' }, undefined],
      [ender({ reject: unknown }), { kind: 'failed' }, unknown],
      [ender({ reject: constraint }, { resolve: R }), { kind: 'report', report: R }, undefined],
      [ender({ reject: constraint }, { resolve: null }), { kind: 'failed' }, constraint],
      [ender({ reject: constraint }, { reject: readFailure }), { kind: 'failed' }, readFailure],
    ];
    for (const [fake, outcome, logged] of cases) {
      log.mockClear();
      await expect(endLeftSession(fake, ID, T)).resolves.toEqual(outcome);
      expect(fake.endSession).toHaveBeenCalledTimes(1);
      expect(fake.endSession).toHaveBeenCalledWith(ID, T);
      if (logged === undefined) expect(log).not.toHaveBeenCalled();
      else expect(log.mock.calls).toEqual([['Session could not be ended', logged]]);
    }
    expect(cases[3]?.[0].getReport).toHaveBeenCalledWith(ID);
  });

  it('a RangeError from endSession is a failure without a report read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fake = ender({ reject: new RangeError('Invalid session record') });
    await expect(endLeftSession(fake, ID, T)).resolves.toEqual({ kind: 'failed' });
    expect(fake.getReport).not.toHaveBeenCalled();
  });
});
