import { describe, expect, it } from 'vitest';
import type { EquityInput, EquityResult } from '../../src/advice/equity';
import { recommendPostflop, toPct } from '../../src/advice/postflop';
import { recommendPreflop } from '../../src/advice/preflop';
import { recommend } from '../../src/advice/recommend';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';

const STAKES = { smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 };

type Step = [SeatNumber, Action['type'], number?];

/** Seats 1..stacks.length with button 1 and an unshuffled deck, after `steps`; the view of the seat to act. */
function viewAt(stacks: number[], steps: Step[] = []): PlayerView {
  let state = createHand({
    stakes: STAKES,
    seats: stacks.map((stack, i) => ({ seat: i + 1, stack })),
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

const withCards = (view: PlayerView, cards: readonly Card[]): PlayerView => ({
  ...view,
  holeCards: [cards[0] as Card, cards[1] as Card],
});

/** All 1,326 two-card combinations. */
const COMBOS: [Card, Card][] = [];
for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) COMBOS.push([a, b]);

/** Stubbed equity: the hero's share is `share` against everyone. */
const fixedEquity =
  (share: number) =>
  (input: EquityInput): EquityResult => ({
    hero: { win: share, tie: 0, equity: share },
    opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
    method: 'sampled',
    trials: 1,
  });

describe('TASK-7.17 short all-in advice', () => {
  it('AC#7 preflop advice when the hero cannot afford a full call or raise is a legal all-in move', () => {
    // (a) Seat 1 is first to act, owes 20 with 15 behind.
    const short = viewAt([15, 500, 500]);
    expect(short.seat).toBe(1);
    expect(short.legalActions).toContainEqual({ seat: 1, type: 'call', amount: 15 });
    expect(short.legalActions.some((a) => a.type === 'raise')).toBe(false);
    // (b) The big blind has 30 behind facing a raise to 40; a full raise to 60 is short, so the legal raise is to 50.
    const defence = viewAt(
      [500, 500, 50],
      [
        [1, 'raise', 40],
        [2, 'fold'],
      ],
    );
    expect(defence.seat).toBe(3);
    expect(defence.legalActions).toContainEqual({ seat: 3, type: 'raise', amount: 50 });
    expect(defence.legalActions).toContainEqual({ seat: 3, type: 'call', amount: 20 });

    const moves = { short: new Set<string>(), defence: new Set<string>() };
    for (const combo of COMBOS) {
      for (const [name, base] of [
        ['short', short],
        ['defence', defence],
      ] as const) {
        const view = withCards(base, combo);
        const result = recommendPreflop(view);
        expect(view.legalActions).toContainEqual(result.move);
        moves[name].add(result.move.type);
        if (name === 'short' && result.move.type === 'call') {
          expect(result.move).toStrictEqual({ seat: 1, type: 'call', amount: 15 });
        }
        if (name === 'defence' && result.move.type === 'raise') {
          expect(result.move).toStrictEqual({ seat: 3, type: 'raise', amount: 50 });
        }
        if (name === 'defence' && result.move.type === 'call') {
          expect(result.move).toStrictEqual({ seat: 3, type: 'call', amount: 20 });
        }
        expect(() => recommend(view)).not.toThrow();
      }
    }
    expect(moves.short.has('call')).toBe(true);
    expect(moves.defence.has('raise')).toBe(true);

    const aces = parseCards('As Ah');
    const junk = parseCards('3c 2d');
    expect(recommendPreflop(withCards(short, aces)).move).toStrictEqual({
      seat: 1,
      type: 'call',
      amount: 15,
    });
    expect(recommendPreflop(withCards(short, junk)).move).toStrictEqual({ seat: 1, type: 'fold' });
    const defended = recommendPreflop(withCards(defence, aces));
    expect(defended.situation).toBe('blind-defence');
    expect(defended.move).toStrictEqual({ seat: 3, type: 'raise', amount: 50 });
  });

  it('AC#8 postflop pot odds count only what the hero can win and must pay', () => {
    // Seat 3 (25 behind, 20 in) faces a flop raise to 40 and can call only 25 all in.
    const shortCall = viewAt(
      [500, 500, 45],
      [
        [1, 'call', 20],
        [2, 'call', 10],
        [3, 'check'],
        [2, 'check'],
        [3, 'check'],
        [1, 'bet', 20],
        [2, 'raise', 40],
      ],
    );
    expect(shortCall.street).toBe('flop');
    expect(shortCall.seat).toBe(3);
    const fold = recommendPostflop(shortCall, { equity: fixedEquity(0.18) });
    expect(fold).toMatchObject({
      callAmount: 25,
      pot: 105,
      requiredEquityPct: 19.2,
      impliedRequiredEquityPct: null,
      requiredCountsRiverBet: false,
      action: 'fold',
      ruleId: 'pot-odds-fold',
    });
    expect(fold.requiredEquityPct).toBe(toPct(25 / 130));
    expect(fold.move).toStrictEqual(shortCall.legalActions.find((a) => a.type === 'fold'));
    const call = recommendPostflop(shortCall, { equity: fixedEquity(0.2) });
    expect(call.action).toBe('call');
    expect(call.move).toStrictEqual({ seat: 3, type: 'call', amount: 25 });

    // Seat 3 is all in preflop for 30; seat 2 faces a flop bet of 20 with a side pot and calls in full.
    const sidePot = viewAt(
      [500, 500, 30],
      [
        [1, 'raise', 40],
        [2, 'call', 30],
        [3, 'call', 10],
        [2, 'check'],
        [1, 'bet', 20],
      ],
    );
    expect(sidePot.street).toBe('flop');
    expect(sidePot.seat).toBe(2);
    expect(sidePot.pots.map((p) => p.amount)).toStrictEqual([90, 20]);
    expect(recommendPostflop(sidePot, { equity: fixedEquity(0.3) })).toMatchObject({
      callAmount: 20,
      pot: 130,
      requiredEquityPct: 13.3,
    });
  });
});
