import { describe, expect, it, vi } from 'vitest';
import { SHORT_STACK_NOTE } from '../../src/advice/explanations';
import { APPROXIMATE_LABELS } from '../../src/advice/recommend';
import { decisionRecord, type HandRecordDecision } from '../../src/table/hand-record';
import { storedReviewEntries, type StoredReviewEntry } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { raiseThenFold, SHOWDOWN, sitAndGoUserAt, userTurnAt } from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

function storedEntries(table: TableState): readonly StoredReviewEntry[] {
  const hand = done(table);
  return storedReviewEntries(hand, hand.userDecisions.map(decisionRecord));
}

const KNOWN_TEXT = new Set<string | undefined>([
  ...Object.values(APPROXIMATE_LABELS),
  SHORT_STACK_NOTE,
]);

describe('TASK-9.9 stored review entry labels', () => {
  it('stored review entries carry the label and note only when present', () => {
    const six = storedEntries(raiseThenFold(userTurnAt(6)));
    expect(six).toHaveLength(2);
    for (const entry of six) {
      expect('approximateLabel' in entry).toBe(false);
      expect('shortStackNote' in entry).toBe(false);
    }

    const eight = storedEntries(raiseThenFold(userTurnAt(8)));
    expect(eight).toHaveLength(2);
    for (const entry of eight) {
      expect(entry.approximateLabel).toBe('approximate (based on full ring)');
      expect('shortStackNote' in entry).toBe(false);
    }

    const ten = storedEntries(raiseThenFold(sitAndGoUserAt(10)));
    expect(ten).toHaveLength(2);
    expect('shortStackNote' in (ten[0] as StoredReviewEntry)).toBe(false);
    expect(ten[1]?.shortStackNote).toBe(SHORT_STACK_NOTE);

    for (const entry of [...six, ...eight, ...ten]) {
      for (const value of [entry.approximateLabel, entry.shortStackNote]) {
        if (value !== undefined) expect(KNOWN_TEXT.has(value)).toBe(true);
      }
    }

    const hand = done(raiseThenFold(userTurnAt(8)));
    const decisions = hand.userDecisions.map(decisionRecord);
    const swapped = [decisions[1], decisions[0]] as HandRecordDecision[];
    const message = 'Review needs one stored decision per user decision';
    expect(() => storedReviewEntries(hand, [])).toThrow(new RangeError(message));
    expect(() =>
      storedReviewEntries({ ...hand, userDecisions: hand.userDecisions.slice(1) }, swapped),
    ).toThrow(new RangeError(message));
  });

  it('postflop entries carry the short-stack note from their own view', () => {
    const hand = done(SHOWDOWN);
    const decisions = hand.userDecisions.map(decisionRecord);
    const short: CompletedHand = {
      ...hand,
      userDecisions: hand.userDecisions.map((d) => ({
        ...d,
        view: {
          ...d.view,
          gameType: 'sit-and-go',
          players: d.view.players.map((p) =>
            p.seat === d.view.seat ? { ...p, stack: 9 * d.view.stakes.bigBet } : p,
          ),
        },
      })),
    };
    const entries = storedReviewEntries(short, decisions);
    expect(entries.map((e) => e.street)).toEqual(['preflop', 'flop', 'turn', 'river']);
    expect(entries.filter((e) => e.decision.basis === 'equity')).toHaveLength(3);
    for (const entry of entries) {
      expect(entry.shortStackNote).toBe(SHORT_STACK_NOTE);
      expect('approximateLabel' in entry).toBe(false);
    }
  });
});
