import { describe, expect, it, vi } from 'vitest';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries, type StoredReviewEntry } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { REVIEW_DECK, userTableAfter } from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

function riverEntries(table: TableState): readonly StoredReviewEntry[] {
  const hand = done(table);
  return storedReviewEntries(hand, hand.userDecisions.map(decisionRecord)).filter(
    (e) => e.street === 'river',
  );
}

function riverEntry(table: TableState, userActionText: string): StoredReviewEntry {
  const entry = riverEntries(table).find((e) => e.userActionText === userActionText);
  if (entry === undefined) throw new Error(`No river entry "${userActionText}"`);
  return entry;
}

const RIVER40 =
  '3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold';

const AC1 = userTableAfter(REVIEW_DECK, `${RIVER40} 2:bet 5:fold`);
const AC2 = userTableAfter(REVIEW_DECK, `${RIVER40} 2:bet 5:raise 2:call`);
const AC3 = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:call 5:raise 6:fold 1:call 2:call 4:fold 1:bet 2:call 5:call 1:check 2:check 5:check 1:bet 2:raise 5:call 1:call',
);
const AC4 = userTableAfter(REVIEW_DECK, `${RIVER40} 2:check 5:bet 2:raise 5:call`);
const AC5 = userTableAfter(REVIEW_DECK, `${RIVER40} 2:bet 5:raise 2:raise 5:call`);

const AC1_TIP =
  "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays " +
  'if Ben is bluffing at least 14.3% of the time (1 in 7).';
const AC3_TIP =
  "Bluff check: Ben's $16 raise into $48 must make you fold 25.0% of the time (1 in 4). Calling $16 to win $64 " +
  'pays if Ben is bluffing at least 20.0% of the time (1 in 5).';
const AC4_TIP =
  "Bluff check: Ben's $16 raise into $48 must make you fold 25.0% of the time (1 in 4). Calling $8 to win $64 " +
  'pays if Ben is bluffing at least 11.1% of the time (1 in 9).';
const AC5_TIP =
  "Bluff check: Ben's $16 raise into $64 must make you fold 20.0% of the time (1 in 5). Calling $8 to win $80 " +
  'pays if Ben is bluffing at least 9.1% of the time (1 in 11).';

const bluffingShare = (tip: string): string | undefined =>
  /bluffing at least (\d+\.\d%)/.exec(tip)?.[1];

describe('river bluff check on folds and raises', () => {
  it("a river fold to Ben's $8 bet shows the bluff check", () => {
    expect(riverEntry(AC1, 'Fold').bluffCheck).toBe(AC1_TIP);
  });

  it("a river raise of Ben's $8 bet shows the same tip as a call", () => {
    const tip = riverEntry(AC2, 'Raise to $16').bluffCheck;
    expect(tip).toBe(AC1_TIP);
    expect(tip).toContain('Calling $8 to win $48');
  });

  it('a bet then a raise names Ben, the last river raiser', () => {
    const entries = riverEntries(AC3);
    expect(entries).toHaveLength(1);
    const tip = entries[0]?.bluffCheck;
    expect(tip).toBe(AC3_TIP);
    expect(tip).not.toContain('Ava');
  });

  it("the user's raised bet shows no tip and the call shows Ben's raise", () => {
    expect(riverEntries(AC4).map((e) => e.userActionText)).toEqual(['Bet $8', 'Call $8']);
    expect(riverEntry(AC4, 'Bet $8')).not.toHaveProperty('bluffCheck');
    expect(riverEntry(AC4, 'Call $8').bluffCheck).toBe(AC4_TIP);
  });

  it("a re-raise counts only Ben's added chips", () => {
    expect(riverEntries(AC5).map((e) => e.userActionText)).toEqual(['Raise to $16', 'Call $8']);
    expect(riverEntry(AC5, 'Call $8').bluffCheck).toBe(AC5_TIP);
    expect(riverEntry(AC5, 'Raise to $16').bluffCheck).toBe(AC1_TIP);
  });

  it('the bluffing share equals required equity for calls, folds and raises', () => {
    const expected = [
      [AC1, ['14.3%']],
      [AC2, ['14.3%']],
      [AC3, ['20.0%']],
      [AC4, ['11.1%']],
      [AC5, ['14.3%', '9.1%']],
    ] as const;
    for (const [table, shares] of expected) {
      const tipped = riverEntries(table).filter((e) => e.bluffCheck !== undefined);
      expect(tipped.map((e) => bluffingShare(e.bluffCheck ?? ''))).toEqual(shares);
      for (const entry of tipped) {
        expect(entry.requiredEquity).not.toBeNull();
        expect(bluffingShare(entry.bluffCheck ?? '')).toBe(entry.requiredEquity);
      }
    }
  });
});
