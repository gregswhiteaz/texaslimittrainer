import { describe, expect, it } from 'vitest';
import type { EquityInput, EquityResult } from '../../src/advice/equity';
import { gradeDecision, gradeView, type ActionType } from '../../src/advice/grade';
import { recommend, type Recommendation } from '../../src/advice/recommend';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { handleAdviceRequest } from '../../src/table/advice-service';

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const SIX_MAX = 'approximate (based on 6-max)';
const FULL_RING = 'approximate (based on full ring)';

type Step = [SeatNumber, Action['type'], number?];

/** Seats 1..n with button 1 and an unshuffled deck, after `steps`; the view of the seat to act. */
function viewAt(n: number, steps: Step[] = []): PlayerView {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: Array.from({ length: n }, (_, i) => ({ seat: i + 1, stack: 160 })),
    button: 1,
    deck: Array.from({ length: 52 }, (_, i) => i),
  });
  for (const [seat, type, amount] of steps) {
    const action = (amount === undefined ? { seat, type } : { seat, type, amount }) as Action;
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    state = result.state;
  }
  return playerView(state, state.toAct as SeatNumber);
}

/** First preflop decision: the seat after the big blind (the button when n is 2 or 3). */
const preflopView = (n: number) => viewAt(n);

/** Everyone limps, the big blind checks; the first flop decision (seat 2). */
function flopView(n: number): PlayerView {
  const callers: SeatNumber[] =
    n === 2 ? [1] : [...Array.from({ length: n - 3 }, (_, i) => i + 4), 1, 2];
  const bigBlind: SeatNumber = n === 2 ? 2 : 3;
  const view = viewAt(n, [
    // The small blind (the button heads-up) owes 2, everyone else 4.
    ...callers.map((seat): Step => [seat, 'call', seat === (n === 2 ? 1 : 2) ? 2 : 4]),
    [bigBlind, 'check'],
  ]);
  expect(view.street).toBe('flop');
  return view;
}

/** Stubbed equity so multiway flop advice doesn't sample. */
const equity = (input: EquityInput): EquityResult => ({
  hero: { win: 0.3, tie: 0, equity: 0.3 },
  opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
  method: 'sampled',
  trials: 1,
});

function workerRecommend(view: PlayerView): Recommendation {
  const reply = handleAdviceRequest({ id: 1, kind: 'recommend', view });
  expect(reply.ok).toBe(true);
  if (!reply.ok) throw new Error(reply.error.message);
  return reply.value as Recommendation;
}

describe('TASK-7.16 approximate advice label', () => {
  it('AC#1 advice at 3, 4, 5 and 7 players is labelled approximate (based on 6-max)', () => {
    for (const n of [3, 4, 5, 7]) {
      const view = preflopView(n);
      expect(view.players).toHaveLength(n);
      expect(recommend(view).approximateLabel).toBe(SIX_MAX);
      expect(workerRecommend(view).approximateLabel).toBe(SIX_MAX);
    }
    for (const n of [4, 7]) {
      expect(recommend(flopView(n), { equity }).approximateLabel).toBe(SIX_MAX);
    }
  });

  it('AC#2 advice at 8 players is labelled approximate (based on full ring)', () => {
    const view = preflopView(8);
    expect(recommend(view).approximateLabel).toBe(FULL_RING);
    expect(workerRecommend(view).approximateLabel).toBe(FULL_RING);
    expect(recommend(flopView(8), { equity }).approximateLabel).toBe(FULL_RING);
  });

  it('AC#3 advice at 2, 6, 9 and 10 players carries no approximate label', () => {
    const results: Recommendation[] = [];
    for (const n of [2, 6, 9, 10]) {
      const view = preflopView(n);
      expect(view.players).toHaveLength(n);
      results.push(recommend(view));
      const worker = workerRecommend(view);
      expect(worker.approximateLabel).toBeNull();
      results.push(worker);
    }
    for (const n of [2, 10]) results.push(recommend(flopView(n), { equity }));
    for (const result of results) {
      expect(result.approximateLabel).toBeNull();
      const strings: string[] = [];
      JSON.stringify(result, (_key, value: unknown) => {
        if (typeof value === 'string') strings.push(value);
        return value;
      });
      expect(strings.length).toBeGreaterThan(0);
      expect(strings.filter((s) => s.includes('approximate'))).toEqual([]);
    }
  });

  it('AC#4 a graded decision at 5 players carries the same approximate label as the recommendation', () => {
    const preflop = preflopView(5);
    const flop = flopView(5);
    const cases: [PlayerView, ActionType][] = [
      [preflop, 'fold'],
      [flop, 'check'],
    ];
    for (const [view, action] of cases) {
      const graded = gradeView(view, action, { equity });
      const expected = recommend(view, { equity });
      expect(graded.recommendation.approximateLabel).toBe(SIX_MAX);
      expect(graded.recommendation.approximateLabel).toBe(expected.approximateLabel);
      const direct = gradeDecision(expected, action);
      expect([graded.grade, graded.ruleId, graded.marginPts]).toEqual([
        direct.grade,
        direct.ruleId,
        direct.marginPts,
      ]);
    }

    const reply = handleAdviceRequest({ id: 1, kind: 'grade', view: preflop, userAction: 'fold' });
    expect(reply.ok).toBe(true);
    if (!reply.ok) throw new Error(reply.error.message);
    const workerGrade = reply.value as ReturnType<typeof gradeView>;
    expect(workerGrade.recommendation.approximateLabel).toBe(SIX_MAX);
    expect(workerGrade.recommendation.approximateLabel).toBe(recommend(preflop).approximateLabel);
    const direct = gradeDecision(recommend(preflop), 'fold');
    expect([workerGrade.grade, workerGrade.ruleId, workerGrade.marginPts]).toEqual([
      direct.grade,
      direct.ruleId,
      direct.marginPts,
    ]);
  });
});
