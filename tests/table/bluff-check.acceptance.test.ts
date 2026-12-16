import { describe, expect, it, vi } from 'vitest';
import { formatCard } from '../../src/engine/cards';
import { decisionRecord } from '../../src/table/hand-record';
import { handName } from '../../src/table/hand-result';
import type { AmountUnit } from '../../src/table/money';
import { bluffLabels, storedReviewEntries, type StoredReviewEntry } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import {
  REVIEW_BEN_BLUFFS,
  REVIEW_BEN_VALUE_CALLED,
  REVIEW_BLUFF_CHECK,
  REVIEW_DECK,
  sitAndGoTableAfter,
  userTableAfter,
} from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

function entriesOf(table: TableState, unit?: AmountUnit): readonly StoredReviewEntry[] {
  const hand = done(table);
  return storedReviewEntries(hand, hand.userDecisions.map(decisionRecord), unit);
}

function riverCall(table: TableState, unit?: AmountUnit): StoredReviewEntry {
  const entry = entriesOf(table, unit).find(
    (e) => e.street === 'river' && e.decision.action.type === 'call',
  );
  if (entry === undefined) throw new Error('No river call entry');
  return entry;
}

const AC1_TIP =
  "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays " +
  'if Ben is bluffing at least 14.3% of the time (1 in 7).';

const AC2 = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:call 6:call 1:call 2:check 1:bet 2:call 5:call 6:call 1:bet 2:call 5:call 6:fold 1:bet 2:fold 5:call',
);
const AC3 = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:check 5:check 1:bet 2:fold 5:call 1:bet 5:call',
);
const AC4_LEVEL_1 = sitAndGoTableAfter(
  1,
  REVIEW_DECK,
  '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:bet 5:call 1:call 1:check 2:bet 5:call 1:fold 2:bet 5:call',
);
const AC4_LEVEL_7 = sitAndGoTableAfter(
  7,
  REVIEW_DECK,
  '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold',
);
const AC5 = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:bet 5:call 2:bet 5:call 2:check 5:check',
);
const AC6 = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:check 2:check 5:check 2:check 5:bet 2:call',
);

const bluffingShare = (tip: string): string | undefined =>
  /bluffing at least (\d+\.\d%)/.exec(tip)?.[1];

describe('bluff check tip', () => {
  it("a river call of Ben's $8 bet into $40 shows the bluff check", () => {
    const entry = riverCall(REVIEW_BLUFF_CHECK);
    expect(entry.userActionText).toBe('Call $8');
    expect(entry.bluffCheck).toBe(AC1_TIP);
  });

  it("the bluffing share equals the entry's required equity", () => {
    const ac2 = riverCall(AC2);
    expect(ac2.bluffCheck).toContain(
      "Ava's $8 bet into $56 must make you fold 12.5% of the time (1 in 8)",
    );
    expect(ac2.requiredEquity).toBe('11.1%');
    expect(bluffingShare(ac2.bluffCheck ?? '')).toBe('11.1%');
    for (const [table, unit] of [
      [REVIEW_BLUFF_CHECK, 'dollars'],
      [AC3, 'dollars'],
      [AC4_LEVEL_1, 'chips'],
      [AC4_LEVEL_7, 'chips'],
    ] as const) {
      const entry = riverCall(table, unit);
      expect(entry.requiredEquity).not.toBeNull();
      expect(bluffingShare(entry.bluffCheck ?? '')).toBe(entry.requiredEquity);
    }
  });

  it('one in n rounds 4.5 and 5.5 up', () => {
    expect(riverCall(AC3).bluffCheck).toBe(
      "Bluff check: Ava's $8 bet into $28 must make you fold 22.2% of the time (1 in 5). Calling $8 to win $36 " +
        'pays if Ava is bluffing at least 18.2% of the time (1 in 6).',
    );
  });

  it('sit and go tips use chips with thousands separators', () => {
    const level1 = riverCall(AC4_LEVEL_1, 'chips').bluffCheck;
    const level7 = riverCall(AC4_LEVEL_7, 'chips').bluffCheck;
    expect(level1).toBe(
      "Bluff check: Ben's 40 bet into 200 must make you fold 16.7% of the time (1 in 6). Calling 40 to win 240 " +
        'pays if Ben is bluffing at least 14.3% of the time (1 in 7).',
    );
    expect(level7).toBe(
      "Bluff check: Ben's 400 bet into 1,200 must make you fold 25.0% of the time (1 in 4). Calling 400 to win " +
        '1,600 pays if Ben is bluffing at least 20.0% of the time (1 in 5).',
    );
    expect(level1).not.toContain('$');
    expect(level7).not.toContain('$');
  });

  it('flop and turn calls show no tip', () => {
    const entries = entriesOf(AC5);
    const flop = entries.find((e) => e.street === 'flop');
    const turn = entries.find((e) => e.street === 'turn');
    expect(flop?.userActionText).toBe('Call $4');
    expect(turn?.userActionText).toBe('Call $8');
    expect(flop).not.toHaveProperty('bluffCheck');
    expect(turn).not.toHaveProperty('bluffCheck');
  });

  it('a river check or bet shows no tip', () => {
    const check = entriesOf(AC5).find((e) => e.street === 'river');
    const bet = entriesOf(AC6).find((e) => e.street === 'river');
    expect(check?.userActionText).toBe('Check');
    expect(bet?.userActionText).toBe('Bet $8');
    expect(check).not.toHaveProperty('bluffCheck');
    expect(bet).not.toHaveProperty('bluffCheck');
  });

  it('the tip is the same whether the bettor bluffed or not', () => {
    const bluffed = done(REVIEW_BEN_BLUFFS);
    const valued = done(REVIEW_BEN_VALUE_CALLED);
    expect(bluffLabels(bluffed).map((b) => b.text)).toEqual([
      'Ben bluffed the river with a missed flush draw.',
    ]);
    expect(bluffLabels(valued)).toEqual([]);
    const tip = riverCall(REVIEW_BEN_BLUFFS).bluffCheck;
    expect(tip).toBe(
      "Bluff check: Ben's $8 bet into $26 must make you fold 23.5% of the time (1 in 4). Calling $8 to win $34 " +
        'pays if Ben is bluffing at least 19.0% of the time (1 in 5).',
    );
    expect(riverCall(REVIEW_BEN_VALUE_CALLED).bluffCheck).toBe(tip);
    for (const hand of [bluffed, valued]) {
      const ben = hand.shown?.shown.find((s) => s.seat === 2)?.holeCards;
      if (ben === undefined) throw new Error('Ben did not show');
      const forbidden = [
        'bluffed',
        'semi-bluff',
        'missed',
        'value',
        ...ben.map(formatCard),
        handName([...ben, ...hand.board]),
      ];
      for (const word of forbidden) expect(tip).not.toContain(word);
    }
  });
});
