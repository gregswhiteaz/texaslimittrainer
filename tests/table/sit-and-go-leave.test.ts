import { describe, expect, it } from 'vitest';
import { seatSession, type SessionConfig } from '../../src/table/session';
import {
  parseSessionRecord,
  sessionRecord,
  withLeftFinishingPosition,
  type SessionRecord,
} from '../../src/table/session-record';

const META = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: new Date('2026-11-30T10:00:00Z'),
  updatedAt: new Date('2026-11-30T11:00:00Z'),
};

/** The record of a table before hand 41 with `stacks` in ascending seat order. */
function recordWith(stacks: readonly number[], config: Partial<SessionConfig>): SessionRecord {
  const seated = seatSession(config);
  return sessionRecord(
    {
      ...seated,
      stacks: seated.stacks.map(({ seat }, i) => ({ seat, stack: stacks[i] as number })),
      handNumber: 41,
    },
    META,
  );
}

const sitAndGo = (stacks: readonly number[]): SessionRecord =>
  recordWith(stacks, { gameType: 'sit-and-go', players: stacks.length });

function expectParses(record: SessionRecord): void {
  expect(parseSessionRecord(record)).toEqual(record);
}

describe('sit-and-go leave', () => {
  it('withLeftFinishingPosition counts 1 plus the bots holding chips only when no position is set', () => {
    const cases: [readonly number[], number][] = [
      [[0, 2500, 2500, 2500, 1500, 0], 4],
      [[0, 0, 0, 0, 1500, 7500], 2],
      [[1500, 1500], 2],
      [Array<number>(10).fill(1500), 10],
    ];
    for (const [stacks, position] of cases) {
      const record = sitAndGo(stacks);
      expect('finishingPosition' in record).toBe(false);
      const left = withLeftFinishingPosition(record);
      expect(left).toEqual({ ...record, finishingPosition: position });
      expectParses(left);
    }

    const over = sitAndGo([0, 0, 0, 4210, 0, 4790]);
    expect(over.finishingPosition).toBe(3);
    expect(withLeftFinishingPosition(over)).toBe(over);
    expectParses(over);

    const edited: { finishingPosition?: number } & Omit<SessionRecord, 'finishingPosition'> = {
      ...over,
    };
    delete edited.finishingPosition;
    expect('finishingPosition' in edited).toBe(false);
    const left = withLeftFinishingPosition(edited);
    expect(left.finishingPosition).toBe(3);
    expectParses(left);

    const cash = recordWith([1000, 1000, 1000, 1000, 1000, 1000], {});
    expect(withLeftFinishingPosition(cash)).toBe(cash);
    expect('finishingPosition' in withLeftFinishingPosition(cash)).toBe(false);
    expectParses(cash);
  });
});
