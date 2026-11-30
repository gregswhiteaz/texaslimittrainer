import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gradedDecisions, retryFailedGrades } from '../../src/table/decision-grades';
import type { DecisionGrades } from '../../src/table/decision-grades';
import type { HandRecordDecision } from '../../src/table/hand-record';
import type { TableState, UserDecision } from '../../src/table/session';
import { CALL_THEN_FOLD } from '../support/table-scenarios';

// TASK-13.3 A-3: a retried save asks again only for the grades that failed.

const macrotask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const entry = (name: string): HandRecordDecision =>
  ({ explanation: name }) as unknown as HandRecordDecision;

const [first, second] = CALL_THEN_FOLD.userDecisions as [UserDecision, UserDecision];
const TABLE: TableState = {
  ...CALL_THEN_FOLD,
  handNumber: 4,
  userDecisions: [first, second, first],
};

describe('TASK-13.3 retryFailedGrades', () => {
  const unhandled: unknown[] = [];
  const listener = (reason: unknown): void => {
    unhandled.push(reason);
  };
  beforeEach(() => {
    unhandled.length = 0;
    process.on('unhandledRejection', listener);
  });
  afterEach(() => {
    process.off('unhandledRejection', listener);
  });

  const tracker = (failure: Error): DecisionGrades => {
    const failed = Promise.reject(failure);
    failed.catch(() => undefined);
    return {
      handNumber: 4,
      pending: [Promise.resolve(entry('a')), failed, Promise.resolve(entry('c'))],
    };
  };

  it('retryFailedGrades requests only the failed grades again', async () => {
    const asked: UserDecision[] = [];
    const request = (decision: UserDecision): Promise<HandRecordDecision> => {
      asked.push(decision);
      return Promise.resolve(entry("b'"));
    };
    const retried = retryFailedGrades(tracker(new Error('x')), TABLE, request);
    expect(asked).toEqual([]);
    expect(retried.handNumber).toBe(4);

    await expect(gradedDecisions(retried, TABLE)).resolves.toEqual([
      entry('a'),
      entry("b'"),
      entry('c'),
    ]);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toBe(TABLE.userDecisions[1]);
  });

  it('a re-request that rejects again rejects the result, is handled, and can be retried again', async () => {
    const again = new Error('again');
    let calls = 0;
    const failing = (decision: UserDecision): Promise<HandRecordDecision> => {
      calls += 1;
      expect(decision).toBe(TABLE.userDecisions[1]);
      return Promise.reject(again);
    };
    const retried = retryFailedGrades(tracker(new Error('x')), TABLE, failing);
    await macrotask();
    await macrotask();
    expect(unhandled).toEqual([]);
    expect(calls).toBe(1);
    await expect(gradedDecisions(retried, TABLE)).rejects.toBe(again);

    const twice = retryFailedGrades(retried, TABLE, () => Promise.resolve(entry("b''")));
    await expect(gradedDecisions(twice, TABLE)).resolves.toEqual([
      entry('a'),
      entry("b''"),
      entry('c'),
    ]);
    expect(calls).toBe(1);
    await macrotask();
    expect(unhandled).toEqual([]);
  });
});
