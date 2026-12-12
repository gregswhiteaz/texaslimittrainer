import { describe, expect, it } from 'vitest';
import type { GradeResult } from '../../src/advice/grade';
import type { Recommendation } from '../../src/advice/recommend';
import type { Action } from '../../src/engine/hand';
import { formatCard } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { showsCheckPanel } from '../../src/table/check-panel';
import { decisionEntry, type HandRecordDecision } from '../../src/table/hand-record';
import {
  afterGradedLoneFold,
  afterHandReview,
  isLonePreflopFold,
  opensReview,
} from '../../src/table/review';
import {
  applyBotDecision,
  applyUserAction,
  botTurn,
  completedHand,
  dealHand,
  nextStep,
  seatSession,
  userActions,
  userObservedSnapshot,
  type CompletedHand,
  type SessionConfig,
  type TableState,
  type UserDecision,
} from '../../src/table/session';
import { positionName } from '../../src/table/table-view';
import {
  BB_WALK,
  CALL_THEN_FOLD,
  PREFLOP_FOLD_ONLY,
  RAISE_TAKES_BLINDS,
  REVIEW_DECK,
  userTableAfter,
} from '../support/table-scenarios';

/** The worker path: the `grade` reply for the decision, converted to its stored entry. */
function workerEntry(decision: UserDecision): HandRecordDecision {
  const response = handleAdviceRequest({
    id: 1,
    kind: 'grade',
    view: decision.view,
    userAction: decision.action.type,
    ...(decision.observed === undefined ? {} : { observed: decision.observed }),
  });
  if (!response.ok) throw new Error(response.error.message);
  return decisionEntry(response.value as GradeResult<Recommendation>, decision);
}

/** One bot step decided exactly as the worker does. */
function workerBotStep(table: TableState): TableState {
  const turn = botTurn(table);
  const response = handleAdviceRequest({
    id: 1,
    kind: 'bot',
    view: turn.view,
    style: turn.style,
    seed: turn.seed,
  });
  if (!response.ok) throw new Error(response.error.message);
  return applyBotDecision(table, turn, response.value as Action);
}

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

const CALL_THEN_FLOP_FOLD = userTableAfter(
  REVIEW_DECK,
  '3:fold 4:fold 5:call 6:fold 1:fold 2:check 2:bet 5:fold',
);

describe('TASK-15.2 lone preflop fold review', () => {
  it('the pinned replay words deal a Major aces fold and a Minor small-blind twos fold', () => {
    const cases: [number[], Partial<SessionConfig>, string, string, 'major' | 'minor'][] = [
      [[189, 1, 2, 3], {}, 'As Ac', 'Cutoff', 'major'],
      [[189, 1, 2, 3], { gameType: 'sit-and-go' }, 'As Ac', 'Cutoff', 'major'],
      [[1353, 1, 2, 3], { button: 4 }, '2d 2h', 'Small blind', 'minor'],
      [[1353, 1, 2, 3], { button: 4, gameType: 'sit-and-go' }, '2d 2h', 'Small blind', 'minor'],
    ];
    for (const [words, cfg, cards, position, grade] of cases) {
      const name = JSON.stringify(cfg);
      let table = dealHand(seatSession(cfg), replayCodeFromWords(words));
      while (nextStep(table) === 'bot') table = workerBotStep(table);
      expect(nextStep(table), name).toBe('user');
      const before = table.hand?.actions ?? [];
      const fold = userActions(table).find((a) => a.type === 'fold');
      if (fold === undefined) throw new Error('The user cannot fold');
      table = applyUserAction(table, fold, userObservedSnapshot(table, {}));
      const decision = table.userDecisions[0] as UserDecision;
      expect(decision.view.holeCards.map(formatCard).join(' '), name).toBe(cards);
      const seats = table.seats.map((s) => s.seat).sort((a, b) => a - b);
      expect(positionName(table.config.userSeat, seats, decision.view.button), name).toBe(position);
      const entry = workerEntry(decision);
      expect(entry.grade.grade, name).toBe(grade);

      let botsAfterFold = 0;
      while (nextStep(table) === 'bot') {
        table = workerBotStep(table);
        botsAfterFold++;
      }
      expect(nextStep(table), name).toBe('done');
      if (grade === 'major') {
        expect(botsAfterFold, name).toBeGreaterThanOrEqual(1);
      } else {
        const voluntary = before.filter((a) => a.type !== 'small-blind' && a.type !== 'big-blind');
        expect(voluntary.length, name).toBeGreaterThan(0);
        expect(
          voluntary.every((a) => a.type === 'fold'),
          name,
        ).toBe(true);
        expect(entry.explanation, name).toContain('Calling is also fine');
        expect(botsAfterFold, name).toBe(0);
      }
      const hand = done(table);
      expect(isLonePreflopFold(hand), name).toBe(true);
      expect(afterGradedLoneFold(hand, [entry]), name).toBe('panel');
      expect(showsCheckPanel(0, entry), name).toBe(false);
    }
  });

  it('a lone preflop fold opens the review only when graded Minor or Major', () => {
    const lone = done(PREFLOP_FOLD_ONLY);
    const graded = workerEntry(PREFLOP_FOLD_ONLY.userDecisions[0] as UserDecision);
    const withGrade = (grade: HandRecordDecision['grade']['grade']): HandRecordDecision => ({
      ...graded,
      grade: { ...graded.grade, grade },
    });
    expect(isLonePreflopFold(lone)).toBe(true);
    expect(afterGradedLoneFold(lone, [withGrade('major')])).toBe('panel');
    expect(afterGradedLoneFold(lone, [withGrade('minor')])).toBe('panel');
    expect(afterGradedLoneFold(lone, [withGrade('correct')])).toBe('deal');
    for (const decisions of [[], [graded, graded]]) {
      expect(() => afterGradedLoneFold(lone, decisions)).toThrow(
        new RangeError('Review needs one stored decision per user decision'),
      );
    }

    const others: [string, TableState][] = [
      ['call then fold', CALL_THEN_FOLD],
      ['raise takes the blinds', RAISE_TAKES_BLINDS],
      ['big-blind walk', BB_WALK],
      ['call, fold on the flop', CALL_THEN_FLOP_FOLD],
    ];
    for (const [name, table] of others) {
      const hand = done(table);
      expect(isLonePreflopFold(hand), name).toBe(false);
      expect(afterGradedLoneFold(hand, table.userDecisions.map(workerEntry)), name).toBe(null);
    }

    // The hand-end rule is unchanged (REQ-043.12): only hands with a non-lone-fold decision review.
    const expected: [TableState, boolean][] = [
      [PREFLOP_FOLD_ONLY, false],
      [BB_WALK, false],
      [CALL_THEN_FOLD, true],
      [RAISE_TAKES_BLINDS, true],
      [CALL_THEN_FLOP_FOLD, true],
    ];
    for (const [table, opens] of expected) {
      const hand = done(table);
      expect(opensReview(hand)).toBe(opens);
      expect(afterHandReview(hand, true)).toBe(opens ? 'panel' : 'none');
      expect(afterHandReview(hand, false)).toBe(opens ? 'badge' : 'none');
    }
  });
});
