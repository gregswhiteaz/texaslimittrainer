import { describe, expect, it } from 'vitest';
import { actsLast } from '../../src/bots/bluff';
import { createHand, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { expectedActsLast } from '../support/bluff-factor-oracle';

const STAKES = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };

/** `seat`'s preflop view at a `size`-seat table with the button on seat 1. */
function viewOf(size: number, seat: number): PlayerView {
  const state = createHand({
    stakes: STAKES,
    seats: Array.from({ length: size }, (_, i) => ({ seat: (i + 1) as SeatNumber, stack: 160 })),
    button: 1,
    deck: Array.from({ length: 52 }, (_, i) => i),
  });
  return playerView(state, seat as SeatNumber);
}

/** `view` with seat `seat`'s public player changed by `change`. */
const withPlayer = (
  view: PlayerView,
  seat: number,
  change: Partial<PlayerView['players'][number]>,
): PlayerView => ({
  ...view,
  players: view.players.map((p) => (p.seat === seat ? { ...p, ...change } : p)),
});

describe('bluff factors', () => {
  it('actsLast', () => {
    const six = withPlayer(withPlayer(viewOf(6, 4), 5, { folded: true }), 1, { folded: true });
    const topButton = { ...viewOf(6, 3), button: 6 as SeatNumber };
    const cases: [string, PlayerView, boolean][] = [
      ['seat 6 live after seat 4', six, false],
      ['seat 6 folded', withPlayer(six, 6, { folded: true }), true],
      ['seat 6 all-in', withPlayer(six, 6, { allIn: true }), true],
      ['the button', viewOf(6, 1), true],
      ['heads-up button', viewOf(2, 1), true],
      ['heads-up big blind', viewOf(2, 2), false],
      ['button on the top seat', topButton, false],
      [
        'button on the top seat, only seat 6 after',
        withPlayer(withPlayer(topButton, 4, { folded: true }), 5, { allIn: true }),
        false,
      ],
    ];
    for (const [name, view, last] of cases) {
      expect(actsLast(view), name).toBe(last);
      expect(expectedActsLast(view), name).toBe(last);
    }
  });
});
