import { describe, expect, it } from 'vitest';
import type { EquityInput, EquityResult } from '../../src/advice/equity';
import { SHORT_STACK_NOTE } from '../../src/advice/explanations';
import { recommendPostflop, toPct } from '../../src/advice/postflop';
import { SHORT_STACK_BIG_BETS, shortStackNote } from '../../src/advice/recommend';
import {
  applyAction,
  createHand,
  type Action,
  type SeatNumber,
  type Stakes,
} from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';

const STAKES = { smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 };
const LEVEL_2 = { smallBlind: 15, bigBlind: 30, smallBet: 30, bigBet: 60 };
const LEVEL_3 = { smallBlind: 20, bigBlind: 40, smallBet: 40, bigBet: 80 };

type Step = [SeatNumber, Action['type'], number?];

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

/** A real view of seat 1 with the game, stakes and the hero's stack fields replaced. */
function heroView(
  gameType: 'cash' | 'sit-and-go',
  stakes: Stakes,
  stack: number,
  startingStack = stack,
): PlayerView {
  const view = viewAt([500, 500, 500]);
  return {
    ...view,
    stakes,
    gameType,
    level: gameType === 'cash' ? null : 1,
    players: view.players.map((p) => (p.seat === view.seat ? { ...p, stack, startingStack } : p)),
  };
}

const fixedEquity = (input: EquityInput): EquityResult => ({
  hero: { win: 0.3, tie: 0, equity: 0.3 },
  opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
  method: 'sampled',
  trials: 1,
});

describe('shortStackNote', () => {
  it('shortStackNote applies below 10 big bets of the current level in sit-and-go only', () => {
    expect(SHORT_STACK_BIG_BETS).toBe(10);
    const rows: [PlayerView, string | null][] = [
      [heroView('sit-and-go', STAKES, 360), SHORT_STACK_NOTE],
      [heroView('sit-and-go', STAKES, 399), SHORT_STACK_NOTE],
      [heroView('sit-and-go', STAKES, 400), null],
      [heroView('sit-and-go', LEVEL_3, 790), SHORT_STACK_NOTE],
      [heroView('sit-and-go', LEVEL_2, 790), null],
      [heroView('cash', STAKES, 200), null],
      [heroView('cash', STAKES, 0), null],
      // The chips behind count, not the stack at the start of the hand (Q-2).
      [heroView('sit-and-go', STAKES, 420, 380), null],
      [heroView('sit-and-go', STAKES, 380, 420), SHORT_STACK_NOTE],
    ];
    for (const [view, note] of rows) expect(shortStackNote(view)).toBe(note);
  });
});

describe('short all-in pot', () => {
  it('postflop pot is unchanged for a full call and capped only on a short call', () => {
    // Seat 3 calls the flop bet all in for 15 of 20; the hero (seat 1) calls 20 in full.
    const full = viewAt(
      [500, 500, 35],
      [
        [1, 'call', 20],
        [2, 'call', 10],
        [3, 'check'],
        [2, 'bet', 20],
        [3, 'call', 15],
      ],
    );
    expect(full.seat).toBe(1);
    const hero = full.players.find((p) => p.seat === full.seat);
    const owed = full.currentBet - (hero?.streetContribution ?? 0);
    const fullResult = recommendPostflop(full, { equity: fixedEquity });
    expect(fullResult.callAmount).toBe(owed);
    expect(fullResult.pot).toBe(
      full.pots.reduce((sum, p) => sum + p.amount, 0) +
        full.players.reduce((sum, p) => sum + p.streetContribution, 0),
    );
    expect(fullResult.pot).toBe(95);

    // Turn: seat 3 (25 behind, 20 in) faces a bet of 40 and can call only 25.
    const turn = viewAt(
      [500, 500, 45],
      [
        [1, 'call', 20],
        [2, 'call', 10],
        [3, 'check'],
        [2, 'check'],
        [3, 'check'],
        [1, 'check'],
        [2, 'bet', 40],
      ],
    );
    expect(turn.street).toBe('turn');
    expect(turn.seat).toBe(3);
    const short = recommendPostflop(turn, { equity: fixedEquity });
    expect(short.callAmount).toBe(25);
    expect(short.pot).toBe(85);
    expect(short.requiredCountsRiverBet).toBe(false);
    expect(short.impliedRequiredEquityPct).toBeNull();
    expect(short.requiredEquityPct).toBe(toPct(short.callAmount / (short.pot + short.callAmount)));
  });
});
