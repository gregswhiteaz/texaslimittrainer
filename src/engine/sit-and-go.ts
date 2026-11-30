import type { Stakes } from './hand';

/** REQ-008.1: every sit-and-go player starts with 1,500 chips. */
export const SIT_AND_GO_STARTING_CHIPS = 1500;

/** REQ-008.2 level schedule; level n is index n - 1. Level 1 only until TASK-5.4 appends levels 2..10. */
export const SIT_AND_GO_LEVELS: readonly Stakes[] = Object.freeze([
  Object.freeze({ smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 }),
]);

/**
 * Stakes of `level`; past the last scheduled level, the last level's stakes (REQ-008.2). Returns the frozen
 * schedule entry. Throws RangeError('Invalid level') unless `level` is a safe integer >= 1.
 */
export function sitAndGoStakes(level: number): Stakes {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError('Invalid level');
  return SIT_AND_GO_LEVELS[Math.min(level, SIT_AND_GO_LEVELS.length) - 1] as Stakes;
}
