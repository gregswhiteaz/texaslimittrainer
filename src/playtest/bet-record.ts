import { classifyCombo, type StrengthClass } from '../advice/ranges';
import type { StyleDecision } from '../bots/bluff';
import type { StyleName } from '../bots/style';
import type { Action, SeatNumber, Street } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';

/** Why a bot bet or raised: a value decision or the bluff rule that replaced it (REQ-110.11). */
export const BET_REASONS = [
  'value',
  'continuation-bet bluff',
  'semi-bluff',
  'river bluff',
] as const;
export type BetReason = (typeof BET_REASONS)[number];

/** One bot decision as the harness saw it: the view it decided on, its style and the traced decision. */
export interface DecisionTrace {
  readonly view: PlayerView;
  readonly style: StyleName;
  readonly decision: StyleDecision;
}
export type DecisionSink = (trace: DecisionTrace) => void;

/** The harness-only record of one bot bet or raise (never reaches the app). */
export interface BetRecord {
  /** PlayedHand.number. */
  readonly hand: number;
  /** 1-based among player actions, blinds excluded (as HandViolation). */
  readonly actionNumber: number;
  readonly seat: SeatNumber;
  readonly style: StyleName;
  readonly street: Exclude<Street, 'showdown'>;
  /** The bet or raise played. */
  readonly action: Action;
  readonly reason: BetReason;
  /** classifyCombo of the bot's cards; null preflop. */
  readonly handClass: StrengthClass | null;
  /** Other seats not folded, all-in seats included. */
  readonly liveOpponents: number;
  /** Bets and raises already made on the street, the big blind counting as 1 preflop. */
  readonly betsOnStreet: number;
  /** The seat already checked on this street. */
  readonly checkedThisStreet: boolean;
  /** The move the bot would have made without bluff rules. */
  readonly valueDecision: Action['type'];
  /** Pure bluffs only. */
  readonly foldChance: number | null;
  /** Bluffs only. */
  readonly breakEvenFoldRate: number | null;
}

/** Builds the record of `trace`'s bet or raise. Throws RangeError if its action is neither. */
export function betRecord(hand: number, actionNumber: number, trace: DecisionTrace): BetRecord {
  const { view, style, decision } = trace;
  const { action, value, bluff } = decision;
  if (action.type !== 'bet' && action.type !== 'raise') throw new RangeError('Not a bet or raise');
  const street = view.street as Exclude<Street, 'showdown'>;
  const onStreet = view.actions.filter((a) => a.street === street);
  return {
    hand,
    actionNumber,
    seat: view.seat,
    style,
    street,
    action,
    reason: bluff?.reason ?? 'value',
    handClass: street === 'preflop' ? null : classifyCombo(view.holeCards, view.board),
    liveOpponents: view.players.filter((p) => p.seat !== view.seat && !p.folded).length,
    betsOnStreet: onStreet.filter(
      (a) => a.type === 'big-blind' || a.type === 'bet' || a.type === 'raise',
    ).length,
    checkedThisStreet: onStreet.some((a) => a.seat === view.seat && a.type === 'check'),
    valueDecision: value.type,
    foldChance: bluff !== null && 'foldChance' in bluff ? bluff.foldChance : null,
    breakEvenFoldRate: bluff?.breakEvenFoldRate ?? null,
  };
}
