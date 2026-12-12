import { describe, expect, it, vi } from 'vitest';
import type { GradeResult } from '../../src/advice/grade';
import type { Recommendation } from '../../src/advice/recommend';
import type { Action } from '../../src/engine/hand';
import { formatCard } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { showsCheckPanel } from '../../src/table/check-panel';
import { NO_GRADES, requestNewGrades } from '../../src/table/decision-grades';
import { decisionEntry, type HandRecordDecision } from '../../src/table/hand-record';
import {
  applyBotDecision,
  applyUserAction,
  botTurn,
  dealHand,
  foldUserToLeave,
  nextStep,
  seatSession,
  userActions,
  userObservedSnapshot,
  type TableState,
  type UserDecision,
} from '../../src/table/session';

// TASK-15.3: the check panel rule after a hint (SPEC-04) and on Leave table (SPEC-05).

/** Pinned replay code words (TASK-15.1 A-8): hand 1 deals the user 7s 2d. */
const WORDS = [664, 1, 2, 3];

/** The worker path: the `grade` reply for the decision, converted to its stored entry (copied from
 *  tests/table/check-panel.acceptance.test.ts, locked). */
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

/** Hand 1 dealt from WORDS and played by the bots to the user's first preflop turn. */
function userTurn(): TableState {
  let table = dealHand(seatSession(), replayCodeFromWords(WORDS));
  while (nextStep(table) === 'bot') table = workerBotStep(table);
  expect(nextStep(table)).toBe('user');
  expect(table.userDecisions).toHaveLength(0);
  return table;
}

function fold(table: TableState): Action {
  const action = userActions(table).find((a) => a.type === 'fold');
  if (action === undefined) throw new Error('The user cannot fold');
  return action;
}

describe('check panel rule in every situation', () => {
  it('a hinted Correct lone fold still shows the check panel', () => {
    const table = userTurn();
    const observed = userObservedSnapshot(table, {});
    const entries = [true, false].map((hinted) => {
      const folded = applyUserAction(table, fold(table), observed, hinted);
      const decision = folded.userDecisions[0] as UserDecision;
      expect(decision.view.holeCards.map(formatCard)).toEqual(['7s', '2d']);
      return workerEntry(decision);
    });
    expect(entries.map((e) => e.hinted)).toEqual([true, false]);
    for (const entry of entries) {
      expect(entry.grade.grade).toBe('correct');
      expect(showsCheckPanel(0, entry)).toBe(true);
    }
    const [hinted, plain] = entries as [HandRecordDecision, HandRecordDecision];
    expect({ ...hinted, hinted: false }).toEqual(plain);
  });

  it('a fold forced by Leave table requests no grade and shows no check panel', async () => {
    const table = userTurn();
    const userSeat = table.config.userSeat;

    const folded = foldUserToLeave(table);
    expect(folded.hand?.players.find((p) => p.seat === userSeat)?.folded).toBe(true);
    expect(folded.userDecisions).toHaveLength(0);
    const request = vi.fn((d: UserDecision) => Promise.resolve(workerEntry(d)));
    const onGraded = vi.fn();
    requestNewGrades(NO_GRADES, folded, request, onGraded);
    await Promise.resolve();
    await Promise.resolve();
    expect(request).not.toHaveBeenCalled();
    expect(onGraded).not.toHaveBeenCalled();

    // Control: the user's own Fold is a decision, graded once, and shows the panel.
    const chosen = applyUserAction(table, fold(table), userObservedSnapshot(table, {}));
    const grades = requestNewGrades(NO_GRADES, chosen, request, onGraded);
    await Promise.all(grades.pending);
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(1);
    expect(onGraded).toHaveBeenCalledTimes(1);
    const [index, entry] = onGraded.mock.calls[0] as [number, HandRecordDecision];
    expect(index).toBe(0);
    expect(showsCheckPanel(index, entry)).toBe(true);
  });
});
