import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import { decisionCategory, handCategoryDecisions, positionGroup } from '../../src/stats/leaks';
import { handRecord } from '../../src/table/hand-record';
import {
  applyUserAction,
  completedHand,
  dealHand,
  nextStep,
  seatSession,
  stepBot,
  userActions,
  type TableState,
} from '../../src/table/session';

const CODE = replayCodeFromWords([5, 2, 0, 9]);

/** SPEC-06: a 9-seat sit-and-go, user seat 5, button 1, with seats 6, 7 and 8 already busted. */
function nineSeatsThreeEmpty(): TableState {
  const seated = seatSession({ gameType: 'sit-and-go', players: 9, button: 1 });
  return {
    ...seated,
    stacks: seated.stacks.map((s) => (s.seat >= 6 && s.seat <= 8 ? { ...s, stack: 0 } : s)),
  };
}

describe('sit-and-go leak position acceptance', () => {
  it('empty seats are skipped and the user two after the big blind is in the middle group', () => {
    let table = dealHand(nineSeatsThreeEmpty(), CODE);
    while (nextStep(table) === 'bot') table = stepBot(table);
    expect(nextStep(table)).toBe('user');
    const fold = userActions(table).find((a) => a.type === 'fold');
    if (fold === undefined) throw new Error('No fold offered');
    table = applyUserAction(table, fold);
    while (nextStep(table) === 'bot') table = stepBot(table);
    expect(nextStep(table)).toBe('done');

    const done = completedHand(table);
    if (done === null) throw new Error('The hand did not finish');
    const record = handRecord(done, {
      sessionId: '0123456789abcdef0123456789abcdef',
      handNumber: 1,
      config: table.config,
      completedAt: new Date('2026-11-29T10:00:00Z'),
    });
    expect(record.seats.map((s) => s.seat)).toEqual([1, 2, 3, 4, 5, 9]);

    const decisions = handCategoryDecisions(record);
    expect(decisions).toHaveLength(1);
    const [decision] = decisions;
    if (decision === undefined) throw new Error('No decision');
    expect(decision.street).toBe('preflop');
    expect(decision.preflop?.group).toBe('middle');
    expect(decisionCategory(decision.street, decision.action.type, decision.preflop)).toBe(
      'middle-fold',
    );
    expect(positionGroup([1, 2, 3, 4, 5, 6, 7, 8, 9], 1, 5)).toBe('early');
  });
});
