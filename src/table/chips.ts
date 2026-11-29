export type ChipColour = 'navy' | 'red' | 'silver';

export const CHIP_COLOURS: readonly ChipColour[] = ['navy', 'red', 'silver'];

export const MAX_STACK = 5;

/** D-1: navy = one big bet, red = one small bet, one silver for any remainder; largest first, at most 5. */
export function chipStack(amount: number, smallBet: number, bigBet: number): ChipColour[] {
  if (smallBet <= 0 || bigBet <= 0) throw new RangeError('Invalid stakes');
  if (amount <= 0) return [];
  const navy = Math.floor(amount / bigBet);
  const rest = amount - navy * bigBet;
  const red = Math.floor(rest / smallBet);
  const silver = rest - red * smallBet > 0 ? 1 : 0;
  return [
    ...Array<ChipColour>(navy).fill('navy'),
    ...Array<ChipColour>(red).fill('red'),
    ...Array<ChipColour>(silver).fill('silver'),
  ].slice(0, MAX_STACK);
}
