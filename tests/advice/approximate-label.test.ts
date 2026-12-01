import { describe, expect, it } from 'vitest';
import type { EquityInput, EquityResult } from '../../src/advice/equity';
import { recommendPostflop } from '../../src/advice/postflop';
import { recommendPreflop } from '../../src/advice/preflop';
import { approximateLabel, recommend } from '../../src/advice/recommend';
import { applyAction, createHand, type Action } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';

const SIX_MAX = 'approximate (based on 6-max)';
const FULL_RING = 'approximate (based on full ring)';

const equity = (input: EquityInput): EquityResult => ({
  hero: { win: 0.4, tie: 0, equity: 0.4 },
  opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
  method: 'sampled',
  trials: 1,
});

/** A 5-seat hand (button 1) after `actions`; the view of the seat to act. */
function viewAfter(actions: Action[]): PlayerView {
  let state = createHand({
    stakes: { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 },
    seats: [1, 2, 3, 4, 5].map((seat) => ({ seat, stack: 160 })),
    button: 1,
    deck: Array.from({ length: 52 }, (_, i) => i),
  });
  for (const action of actions) {
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return playerView(state, state.toAct as number);
}

describe('approximateLabel', () => {
  it('approximateLabel maps 2-10 and rejects other sizes', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].map(approximateLabel)).toEqual([
      null,
      SIX_MAX,
      SIX_MAX,
      SIX_MAX,
      null,
      SIX_MAX,
      FULL_RING,
      null,
      null,
    ]);
    for (const n of [1, 11, 4.5]) expect(() => approximateLabel(n)).toThrow(RangeError);

    const preflop = viewAfter([]);
    const { approximateLabel: preLabel, ...preRest } = recommend(preflop);
    expect(preLabel).toBe(SIX_MAX);
    expect(preRest).toStrictEqual(recommendPreflop(preflop));

    const flop = viewAfter([
      { seat: 4, type: 'call', amount: 4 },
      { seat: 5, type: 'call', amount: 4 },
      { seat: 1, type: 'call', amount: 4 },
      { seat: 2, type: 'call', amount: 2 },
      { seat: 3, type: 'check' },
    ]);
    expect(flop.street).toBe('flop');
    const { approximateLabel: postLabel, ...postRest } = recommend(flop, { equity });
    expect(postLabel).toBe(SIX_MAX);
    expect(postRest).toStrictEqual(recommendPostflop(flop, { equity }));
  });
});
