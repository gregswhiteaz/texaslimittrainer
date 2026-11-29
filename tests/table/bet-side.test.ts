import { describe, expect, it } from 'vitest';
import type { HandState } from '../../src/engine/hand';
import { betSide, seatSlot, tableView, type BetSide } from '../../src/table/table-view';
import { PREFLOP } from '../support/table-scenarios';

const MIRROR: Record<BetSide, BetSide> = {
  above: 'above',
  below: 'below',
  left: 'right',
  right: 'left',
};

const sides = (count: number): BetSide[] =>
  Array.from({ length: count }, (_, slot) => betSide(slot, count));

describe('betSide', () => {
  it("betSide faces each seat's chips toward the felt", () => {
    expect(sides(6)).toEqual(['above', 'right', 'right', 'below', 'left', 'left']);
    expect(sides(10)).toEqual([
      'above',
      'right',
      'right',
      'right',
      'right',
      'below',
      'left',
      'left',
      'left',
      'left',
    ]);
    expect(sides(2)).toEqual(['above', 'below']);

    for (let count = 2; count <= 10; count++) {
      expect(betSide(0, count), `${count} seats, slot 0`).toBe('above');
      for (let slot = 1; slot < count; slot++) {
        expect(betSide(slot, count), `${count} seats, slot ${slot}`).toBe(
          MIRROR[betSide(count - slot, count)],
        );
      }
    }

    const seats = (PREFLOP.hand as HandState).players.map((p) => p.seat);
    const bots = tableView(PREFLOP).seats.filter((s) => !s.isUser);
    expect(bots).toHaveLength(5);
    for (const seat of bots) {
      expect(seat.betSide, `seat ${seat.seat}`).toBe(
        betSide(seatSlot(seat.seat, seats, PREFLOP.config.userSeat), 6),
      );
    }
  });
});
