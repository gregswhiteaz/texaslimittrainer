import { describe, expect, it } from 'vitest';
import type { GradeResult } from '../../src/advice/grade';
import type { Recommendation } from '../../src/advice/recommend';
import type { Action } from '../../src/engine/hand';
import { formatCard } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { CHECK_PANEL_MS, showsCheckPanel } from '../../src/table/check-panel';
import { decisionEntry, type HandRecordDecision } from '../../src/table/hand-record';
import {
  applyBotDecision,
  applyUserAction,
  botTurn,
  completedHand,
  countObserved,
  dealHand,
  nextHand,
  nextStep,
  seatSession,
  userActions,
  userObservedSnapshot,
  type CompletedHand,
  type ObservedCounts,
  type TableState,
  type UserDecision,
} from '../../src/table/session';
import {
  CALL_THEN_FOLD,
  raiseThenFold,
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

/** A stand-in stored entry: only the fields showsCheckPanel reads are meaningful. */
function entry(
  street: HandRecordDecision['street'],
  type: Action['type'],
  grade: HandRecordDecision['grade']['grade'],
): HandRecordDecision {
  return {
    ...workerEntry(CALL_THEN_FOLD.userDecisions[0] as UserDecision),
    street,
    action: { seat: 5, type, amount: 8 } as Action,
    grade: { grade } as HandRecordDecision['grade'],
  };
}

const WORDS = [664, 1, 2, 3];

describe('check panel rule', () => {
  it('the pinned replay words deal 7-2 offsuit and two more Correct lone folds', () => {
    const code = replayCodeFromWords(WORDS);
    let table = seatSession();
    let counts: ObservedCounts = {};
    const shown: string[] = [];
    for (let handIndex = 0; handIndex < 3; handIndex++) {
      table = handIndex === 0 ? dealHand(table, code) : dealHand(nextHand(table), code);
      while (nextStep(table) === 'bot') table = workerBotStep(table);
      expect(nextStep(table)).toBe('user');
      const fold = userActions(table).find((a) => a.type === 'fold');
      if (fold === undefined) throw new Error('The user cannot fold');
      table = applyUserAction(table, fold, userObservedSnapshot(table, counts));
      const decision = table.userDecisions[0] as UserDecision;
      shown.push(decision.view.holeCards.map(formatCard).join(' '));
      const graded = workerEntry(decision);
      expect(graded.grade.grade).toBe('correct');
      expect(showsCheckPanel(0, graded)).toBe(true);

      let botsAfterFold = 0;
      while (nextStep(table) === 'bot') {
        table = workerBotStep(table);
        botsAfterFold++;
      }
      expect(nextStep(table)).toBe('done');
      expect(table.userDecisions).toHaveLength(1);
      if (handIndex === 0) expect(botsAfterFold).toBeGreaterThanOrEqual(1);
      counts = countObserved(counts, done(table));
    }
    expect(shown).toEqual(['7s 2d', '3c 8s', '8h Ac']);
  });

  it('call-then-fold, a flop-only fold, a preflop raise and a wrong fold show no panel', () => {
    const hands: [string, TableState][] = [
      ['call then fold', CALL_THEN_FOLD],
      [
        'call, fold on the flop',
        userTableAfter(REVIEW_DECK, '3:fold 4:fold 5:call 6:fold 1:fold 2:check 2:bet 5:fold'),
      ],
      ['raise then fold', raiseThenFold(userTableAfter(REVIEW_DECK, '3:fold 4:fold'))],
      ['aces folded', userTableAfter({ 4: 'Ah', 10: 'As' }, '3:fold 4:fold 5:fold')],
    ];
    for (const [name, table] of hands) {
      const entries = table.userDecisions.map(workerEntry);
      expect(entries.length, name).toBeGreaterThan(0);
      entries.forEach((e, i) => expect(showsCheckPanel(i, e), `${name} #${i}`).toBe(false));
    }
    const flopFold = (hands[1]?.[1] as TableState).userDecisions;
    expect(flopFold.map((d) => [d.view.street, d.action.type])).toEqual([
      ['preflop', 'call'],
      ['flop', 'fold'],
    ]);
    const aces = workerEntry((hands[3]?.[1] as TableState).userDecisions[0] as UserDecision);
    expect([aces.street, aces.action.type]).toEqual(['preflop', 'fold']);
    expect(aces.grade.grade).not.toBe('correct');

    expect(showsCheckPanel(1, entry('preflop', 'fold', 'correct'))).toBe(false);
    expect(showsCheckPanel(0, entry('flop', 'fold', 'correct'))).toBe(false);
    expect(showsCheckPanel(0, entry('preflop', 'raise', 'correct'))).toBe(false);
    expect(showsCheckPanel(0, entry('preflop', 'fold', 'minor'))).toBe(false);
    expect(showsCheckPanel(0, entry('preflop', 'fold', 'correct'))).toBe(true);
    expect(CHECK_PANEL_MS).toBe(1000);
  });
});
