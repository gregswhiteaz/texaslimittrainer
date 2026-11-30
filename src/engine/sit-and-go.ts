import type { Stakes } from './hand';

/** REQ-008.1: every sit-and-go player starts with 1,500 chips. */
export const SIT_AND_GO_STARTING_CHIPS = 1500;

/** REQ-008.2 level schedule (data shipped with the app); level n is index n - 1. Blinds are half the small bet
 *  and the small bet. */
export const SIT_AND_GO_LEVELS: readonly Stakes[] = Object.freeze([
  Object.freeze({ smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 }),
  Object.freeze({ smallBlind: 15, bigBlind: 30, smallBet: 30, bigBet: 60 }),
  Object.freeze({ smallBlind: 20, bigBlind: 40, smallBet: 40, bigBet: 80 }),
  Object.freeze({ smallBlind: 30, bigBlind: 60, smallBet: 60, bigBet: 120 }),
  Object.freeze({ smallBlind: 50, bigBlind: 100, smallBet: 100, bigBet: 200 }),
  Object.freeze({ smallBlind: 75, bigBlind: 150, smallBet: 150, bigBet: 300 }),
  Object.freeze({ smallBlind: 100, bigBlind: 200, smallBet: 200, bigBet: 400 }),
  Object.freeze({ smallBlind: 150, bigBlind: 300, smallBet: 300, bigBet: 600 }),
  Object.freeze({ smallBlind: 200, bigBlind: 400, smallBet: 400, bigBet: 800 }),
  Object.freeze({ smallBlind: 300, bigBlind: 600, smallBet: 600, bigBet: 1200 }),
]);

/** REQ-008.3: the limits rise every 10 hands. */
export const HANDS_PER_LEVEL = 10;

/**
 * Level of the `handNumber`-th hand of a sit-and-go (1-based): ceil(handNumber / 10), staying at the last
 * level from hand 91 on. Throws RangeError('Invalid hand number') unless `handNumber` is a safe integer >= 1.
 */
export function sitAndGoLevel(handNumber: number): number {
  if (!Number.isSafeInteger(handNumber) || handNumber < 1) {
    throw new RangeError('Invalid hand number');
  }
  return Math.min(Math.ceil(handNumber / HANDS_PER_LEVEL), SIT_AND_GO_LEVELS.length);
}

/**
 * Stakes of `level`; past the last scheduled level, the last level's stakes (REQ-008.2). Returns the frozen
 * schedule entry. Throws RangeError('Invalid level') unless `level` is a safe integer >= 1.
 */
export function sitAndGoStakes(level: number): Stakes {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError('Invalid level');
  return SIT_AND_GO_LEVELS[Math.min(level, SIT_AND_GO_LEVELS.length) - 1] as Stakes;
}

/**
 * Hands of the current level not yet completed, including hand `handNumber`; null at the final level.
 * Throws RangeError('Invalid hand number') like `sitAndGoLevel`.
 */
export function handsToNextLevel(handNumber: number): number | null {
  const level = sitAndGoLevel(handNumber);
  return level === SIT_AND_GO_LEVELS.length ? null : level * HANDS_PER_LEVEL - handNumber + 1;
}
