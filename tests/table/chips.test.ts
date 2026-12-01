import { describe, expect, it } from 'vitest';
import { chipStack, MAX_STACK, type ChipColour } from '../../src/table/chips';
import { tableView } from '../../src/table/table-view';
import { PREFLOP } from '../support/table-scenarios';

const navy = (n: number): ChipColour[] => Array<ChipColour>(n).fill('navy');

describe('chipStack', () => {
  it('chipStack picks navy, red and silver chips for a street amount', () => {
    const examples: readonly (readonly [number, number, number, ChipColour[]])[] = [
      [2, 4, 8, ['silver']],
      [4, 4, 8, ['red']],
      [8, 4, 8, ['navy']],
      [12, 4, 8, ['navy', 'red']],
      [14, 4, 8, ['navy', 'red', 'silver']],
      [32, 4, 8, navy(4)],
      [56, 4, 8, navy(5)],
      [1, 3, 6, ['silver']],
      [3, 3, 6, ['red']],
      [10, 20, 40, ['silver']],
      [20, 20, 40, ['red']],
    ];
    for (const [amount, smallBet, bigBet, chips] of examples) {
      expect(chipStack(amount, smallBet, bigBet), `${amount} at ${smallBet}/${bigBet}`).toEqual(
        chips,
      );
    }
    expect(chipStack(0, 4, 8)).toEqual([]);
    expect(chipStack(-4, 4, 8)).toEqual([]);
    for (let amount = 1; amount <= 200; amount++) {
      expect(chipStack(amount, 4, 8).length).toBeLessThanOrEqual(MAX_STACK);
      expect(chipStack(amount, 4, 8).length).toBeGreaterThan(0);
    }
    for (const [smallBet, bigBet] of [
      [0, 8],
      [4, 0],
      [-4, 8],
      [4, -8],
    ] as const) {
      expect(() => chipStack(8, smallBet, bigBet)).toThrow(new RangeError('Invalid stakes'));
    }

    const seats = new Map(tableView(PREFLOP).seats.map((s) => [s.seat, s.chips]));
    expect(seats.get(1)).toEqual(['silver']);
    expect(seats.get(2)).toEqual(['red']);
    expect(seats.get(5)).toEqual(['navy']);
    for (const seat of [3, 4, 6]) expect(seats.get(seat), `seat ${seat}`).toEqual([]);
  });

  it('keeps the largest chips first when a stack is cut to five', () => {
    expect(chipStack(8 * 5 + 4 + 1, 4, 8)).toEqual(navy(5));
    expect(chipStack(8 * 4 + 4 + 1, 4, 8)).toEqual([...navy(4), 'red']);
  });
});
