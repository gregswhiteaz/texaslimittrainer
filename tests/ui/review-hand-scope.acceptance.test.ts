import { describe, expect, it } from 'vitest';
import { decisionRecord } from '../../src/table/hand-record';
import { storedReviewEntries } from '../../src/table/review';
import { completedHand, type CompletedHand } from '../../src/table/session';
import {
  reviewFromBadge,
  scopeToHand,
  type BadgeState,
  type HandScoped,
} from '../../src/ui/table/Table';
import { REVIEW_DECK, userTableAfter } from '../support/table-scenarios';

// TASK-12.6 SPEC-07 (AC#5): a review or badge of an earlier hand is dropped when the shown hand changes.

const MOVES =
  '3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:bet 2:call 2:check 5:check 2:bet 5:fold';
const h7 = completedHand(userTableAfter(REVIEW_DECK, MOVES)) as CompletedHand;
const E = storedReviewEntries(h7, h7.userDecisions.map(decisionRecord));

describe('reviews are scoped to the hand shown', () => {
  it('a badge click racing the next deal leaves no earlier review held and the next hand is not held', () => {
    expect(h7).not.toBeNull();
    expect(E.length).toBeGreaterThan(0);
    const badge: BadgeState = { hand: h7, entries: E };
    const state: HandScoped = { handNumber: 7, review: null, badge };

    // (a) the review a badge click opens
    const clicked = reviewFromBadge(badge);
    expect(clicked).toEqual({ hand: h7, entries: E, open: true });
    expect(reviewFromBadge(null)).toBeNull();
    expect(reviewFromBadge({ hand: h7, entries: null })).toBeNull();

    // (b) click first, then the table shows hand 8: nothing of hand 7 is kept, so hand 8 is not held
    const afterClick: HandScoped = { ...state, review: clicked, badge: null };
    const next = scopeToHand(afterClick, 8);
    expect(next).toEqual({ handNumber: 8, review: null, badge: null });
    expect(next.review !== null).toBe(false);

    // (c) the same hand keeps everything (same object), so a review held for it still holds the next deal
    expect(scopeToHand(afterClick, 7)).toBe(afterClick);
    expect(scopeToHand(afterClick, 7).review !== null).toBe(true);
    expect(scopeToHand(state, 7)).toBe(state);

    // (d) hand change first (badge dropped), then a click from the old closure, then the next render
    const dealt = scopeToHand(state, 8);
    expect(dealt.badge).toBeNull();
    const staleClick: HandScoped = { handNumber: 7, review: reviewFromBadge(badge), badge: null };
    expect(staleClick.review).not.toBeNull();
    expect(scopeToHand(staleClick, 8).review).toBeNull();
  });
});
