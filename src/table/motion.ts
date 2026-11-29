import type { SeatNumber, Street } from '../engine/hand';
import type { HandResultView } from './hand-result';
import type { Speed, TableState } from './session';
import type { TableViewModel } from './table-view';

export type MotionKind = 'deal' | 'chips-to-pot' | 'pot-to-winner';

/** The one speed-to-duration map (D-1): every table animation's active duration in ms. */
export const MOTION_MS: Readonly<Record<Speed, number>> = Object.freeze({
  rapid: 200,
  realistic: 500,
});

/** What the table shows that an animation can follow from one commit to the next. */
export interface MotionFrame {
  readonly handNumber: number;
  /** table.hand !== null */
  readonly dealt: boolean;
  readonly street: Street | null;
  readonly boardCount: number;
  /** Seats with chips out this street, ascending. */
  readonly bets: readonly SeatNumber[];
  /** Result winners, ascending; [] with no result. */
  readonly winners: readonly SeatNumber[];
}

const ascending = (a: number, b: number): number => a - b;

export function motionFrame(
  table: TableState,
  model: TableViewModel,
  result: HandResultView | null,
): MotionFrame {
  return {
    handNumber: table.handNumber,
    dealt: table.hand !== null,
    street: model.street,
    boardCount: model.board.length,
    bets: model.seats
      .filter((s) => s.streetAmount > 0)
      .map((s) => s.seat)
      .sort(ascending),
    winners: (result?.winners ?? []).map((w) => w.seat).sort(ascending),
  };
}

export interface MotionPlan {
  /** A new hand was dealt. */
  readonly holeCards: boolean;
  /** First new board index, or null. */
  readonly boardFrom: number | null;
  /** The previous frame's bet seats. */
  readonly chipsToPot: readonly SeatNumber[];
  readonly potToWinner: readonly SeatNumber[];
}

export const NO_MOTION: MotionPlan = Object.freeze({
  holeCards: false,
  boardFrom: null,
  chipsToPot: Object.freeze([]),
  potToWinner: Object.freeze([]),
});

/** The animations that take the table from `prev` to `next`; none on mount (A-3). */
export function motionPlan(prev: MotionFrame | null, next: MotionFrame): MotionPlan {
  if (prev === null) return NO_MOTION;
  const newHand = next.dealt && (!prev.dealt || prev.handNumber !== next.handNumber);
  const sameHand = prev.dealt && next.dealt && prev.handNumber === next.handNumber;
  const handEnded = sameHand && prev.winners.length === 0 && next.winners.length > 0;
  const boardFrom = sameHand && next.boardCount > prev.boardCount ? prev.boardCount : null;
  const chipsToPot =
    sameHand && prev.bets.length > 0 && (next.street !== prev.street || handEnded) ? prev.bets : [];
  const potToWinner = handEnded ? next.winners : [];
  if (!newHand && boardFrom === null && chipsToPot.length === 0 && potToWinner.length === 0) {
    return NO_MOTION;
  }
  return { holeCards: newHand, boardFrom, chipsToPot, potToWinner };
}
