import { describe, expect, it } from 'vitest';
import type { EquityInput, EquityResult } from '../../src/advice/equity';
import { SHORT_STACK_NOTE } from '../../src/advice/explanations';
import { gradeDecision, gradeView, type GradeResult } from '../../src/advice/grade';
import { recommendPreflop } from '../../src/advice/preflop';
import { approximateLabel, recommend, type Recommendation } from '../../src/advice/recommend';
import {
  applyAction,
  createHand,
  type Action,
  type GameType,
  type SeatNumber,
} from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import { handleAdviceRequest } from '../../src/table/advice-service';

const CASH_STAKES = { smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 };
const DEEP = 1500;
const ONE_SENTENCE = /^[^.!?]+[.!?]$/;

type Step = [SeatNumber, Action['type'], number?];

/** Seats 1..stacks.length with button 1 and an unshuffled deck, after `steps`; the view of the seat to act. */
function viewAt(game: GameType, stacks: number[], steps: Step[] = []): PlayerView {
  let state = createHand({
    stakes: game === 'sit-and-go' ? sitAndGoStakes(1) : CASH_STAKES,
    seats: stacks.map((stack, i) => ({ seat: i + 1, stack })),
    button: 1,
    deck: Array.from({ length: 52 }, (_, i) => i),
    gameType: game,
    level: game === 'sit-and-go' ? 1 : null,
  });
  for (const [seat, type, amount] of steps) {
    const action = (amount === undefined ? { seat, type } : { seat, type, amount }) as Action;
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    state = result.state;
  }
  return playerView(state, state.toAct as SeatNumber);
}

/** 3 seats; seat 1 (the button, not a blind) first to act preflop with `behind` chips. */
function preflopView(game: GameType, behind: number): PlayerView {
  const view = viewAt(game, [behind, DEEP, DEEP]);
  expect(view.street).toBe('preflop');
  expect(view.seat).toBe(1);
  expect(view.players[0]?.stack).toBe(behind);
  return view;
}

/** 3 seats limp; the small blind (seat 2) first to act on the flop with `behind` chips. */
function flopView(game: GameType, behind: number): PlayerView {
  const view = viewAt(
    game,
    [DEEP, behind + 20, DEEP],
    [
      [1, 'call', 20],
      [2, 'call', 10],
      [3, 'check'],
    ],
  );
  expect(view.street).toBe('flop');
  expect(view.seat).toBe(2);
  expect(view.players[1]?.stack).toBe(behind);
  return view;
}

/** Heads-up: the button limps, the big blind (seat 2) first to act on the flop with `behind` chips. */
function headsUpFlopView(game: GameType, behind: number): PlayerView {
  const view = viewAt(
    game,
    [DEEP, behind + 20],
    [
      [1, 'call', 10],
      [2, 'check'],
    ],
  );
  expect(view.street).toBe('flop');
  expect(view.seat).toBe(2);
  expect(view.players[1]?.stack).toBe(behind);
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

/** The result without its note, after checking that the note is SHORT_STACK_NOTE. */
function withoutNote(result: Recommendation): Recommendation {
  const { shortStackNote: note, ...rest } = result;
  expect(note).toBe(SHORT_STACK_NOTE);
  return rest;
}

function expectNote(result: Recommendation): void {
  expect(result.shortStackNote).toBe(SHORT_STACK_NOTE);
  expect(result.explanation).not.toContain(SHORT_STACK_NOTE);
}

function expectNoNote(result: Recommendation): void {
  expect('shortStackNote' in result).toBe(false);
  expect(JSON.stringify(result)).not.toContain(SHORT_STACK_NOTE);
}

describe('TASK-7.17 short-stack note in sit-and-go advice', () => {
  it('AC#1 a sit-and-go stack of 9 big bets adds exactly one short-stack sentence', () => {
    expect(SHORT_STACK_NOTE.length).toBeGreaterThan(0);
    expect(SHORT_STACK_NOTE).toMatch(ONE_SENTENCE);
    expect(9 * sitAndGoStakes(1).bigBet).toBe(360);

    const flop = flopView('sit-and-go', 360);
    const results = [recommend(flop, { equity }), workerRecommend(flop)];
    for (const result of results) {
      expect(result.basis).toBe('equity');
      expectNote(result);
    }
  });

  it('AC#2 a sit-and-go stack of exactly 10 big bets adds no note', () => {
    expect(10 * sitAndGoStakes(1).bigBet).toBe(400);
    const preflop = preflopView('sit-and-go', 400);
    const flop = flopView('sit-and-go', 400);
    for (const result of [
      recommend(preflop),
      recommend(flop, { equity }),
      workerRecommend(preflop),
      workerRecommend(flop),
    ]) {
      expectNoNote(result);
    }
  });

  it('AC#3 a cash stack of 5 big bets adds no note', () => {
    const preflop = preflopView('cash', 200);
    const flop = flopView('cash', 200);
    expect(preflop.gameType).toBe('cash');
    expect(preflop.level).toBeNull();
    for (const result of [
      recommend(preflop),
      recommend(flop, { equity }),
      workerRecommend(preflop),
      workerRecommend(flop),
    ]) {
      expectNoNote(result);
    }
  });

  it('AC#4 sit-and-go and cash advice match apart from the note', () => {
    expect(sitAndGoStakes(1)).toStrictEqual(CASH_STAKES);
    const pairs: [Recommendation, Recommendation][] = [
      [recommend(preflopView('sit-and-go', 360)), recommend(preflopView('cash', 360))],
      [
        recommend(flopView('sit-and-go', 360), { equity }),
        recommend(flopView('cash', 360), { equity }),
      ],
      [recommend(headsUpFlopView('sit-and-go', 360)), recommend(headsUpFlopView('cash', 360))],
    ];
    for (const [sitAndGo, cash] of pairs) {
      expectNote(sitAndGo);
      expectNoNote(cash);
      expect(withoutNote(sitAndGo)).toStrictEqual(cash);
    }
  });

  it('AC#5 a sit-and-go preflop chart recommendation at 9 big bets carries the note', () => {
    const view = preflopView('sit-and-go', 360);
    const result = recommend(view);
    expect(result.basis).toBe('chart');
    expectNote(result);
    expect(result.shortStackNote).toMatch(ONE_SENTENCE);
    expect(withoutNote(result)).toStrictEqual({
      ...recommendPreflop(view),
      approximateLabel: approximateLabel(view.players.length),
    });
    expectNote(workerRecommend(view));
  });

  it('AC#6 the grade for a review entry carries the same short-stack sentence', () => {
    const flop = flopView('sit-and-go', 360);
    const flopGrade = gradeView(flop, 'check', { equity });
    const flopExpected = gradeDecision(recommend(flop, { equity }), 'check');
    expect(flopGrade.recommendation.shortStackNote).toBe(
      recommend(flop, { equity }).shortStackNote,
    );
    expect(flopGrade.recommendation.shortStackNote).toBe(SHORT_STACK_NOTE);
    expect(flopGrade.grade).toBe(flopExpected.grade);
    expect(flopGrade.ruleId).toBe(flopExpected.ruleId);

    const preflop = preflopView('sit-and-go', 360);
    const reply = handleAdviceRequest({ id: 1, kind: 'grade', view: preflop, userAction: 'fold' });
    expect(reply.ok).toBe(true);
    if (!reply.ok) throw new Error(reply.error.message);
    const preflopGrade = reply.value as GradeResult<Recommendation>;
    const preflopExpected = gradeDecision(recommend(preflop), 'fold');
    expect(preflopGrade.recommendation.shortStackNote).toBe(recommend(preflop).shortStackNote);
    expect(preflopGrade.recommendation.shortStackNote).toBe(SHORT_STACK_NOTE);
    expect(preflopGrade.grade).toBe(preflopExpected.grade);
    expect(preflopGrade.ruleId).toBe(preflopExpected.ruleId);
  });
});
