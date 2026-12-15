import type { Action } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';
import type { HoleCards } from '../advice/equity';
import { classifyCombo, estimateOpponentRanges } from '../advice/ranges';
import { drawDeviation, type BluffRule, type BotStyleData } from './style';

/** The playtest's name for each bluff rule's bets (REQ-110.11); a new rule must name its reason here. */
export type BluffReason = 'continuation-bet bluff' | 'semi-bluff' | 'river bluff';
export const BLUFF_REASON: Readonly<Record<BluffRule, BluffReason>> = {
  'river-bluff': 'river bluff',
  'continuation-bet': 'continuation-bet bluff',
};

/** Why a bluff rule fired: pure bluffs carry the fold chance they met, every bluff its break-even fold rate. */
export type BluffTrace =
  | {
      readonly reason: 'continuation-bet bluff' | 'river bluff';
      readonly foldChance: number;
      readonly breakEvenFoldRate: number;
    }
  | { readonly reason: 'semi-bluff'; readonly breakEvenFoldRate: number };

/** action = what the bot plays; value = the move without bluff rules; bluff non-null iff a bluff rule replaced
 *  value. */
export interface StyleDecision {
  readonly action: Action;
  readonly value: Action;
  readonly bluff: BluffTrace | null;
}

/** A bluff rule fires only with at most this many live opponents. */
export const MAX_BLUFF_OPPONENTS = 2;

/** The epsilon only absorbs float error in exact ties (fold chance = break-even), as TASK-17.1 D-1. */
const TIE_EPSILON = 1e-9;

/** Share of `combos` that fold to a bet: Air, or Air or Draw (a missed draw) on a 5-card board; 0 when empty. */
export function foldShare(combos: readonly HoleCards[], board: PlayerView['board']): number {
  if (combos.length === 0) return 0;
  const river = board.length === 5;
  const folds = combos.filter((combo) => {
    const cls = classifyCombo(combo, board);
    return cls === 'air' || (river && cls === 'draw');
  }).length;
  return folds / combos.length;
}

/** Product of every live opponent's fold share on the typical-player range model (no observed stats,
 *  REQ-029.2); an all-in opponent cannot fold, so its share is 0. */
export function foldChance(view: PlayerView): number {
  const allIn = new Set(view.players.filter((p) => p.allIn).map((p) => p.seat));
  return estimateOpponentRanges(view).reduce(
    (chance, r) => chance * (allIn.has(r.seat) ? 0 : foldShare(r.combos, view.board)),
    1,
  );
}

/** Chips the bet adds ÷ (every chip put in so far + those chips). */
export function breakEvenFoldRate(view: PlayerView, bet: Action): number {
  const hero = view.players.find((p) => p.seat === view.seat);
  const added = ('amount' in bet ? bet.amount : 0) - (hero?.streetContribution ?? 0);
  const pot = view.actions.reduce((sum, a) => sum + a.added, 0);
  return added / (pot + added);
}

/**
 * The river bluff (REQ-110): `value` unless it is a river check with a legal bet, the style has a river-bluff
 * rule, the hand is Air or a missed draw, at most MAX_BLUFF_OPPONENTS opponents are live, one draw from `random`
 * is below the rule's probability and the fold chance meets the bet's break-even fold rate; then the bet, traced.
 */
export function riverBluffTrace(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): StyleDecision {
  const unchanged: StyleDecision = { action: value, value, bluff: null };
  if (view.street !== 'river' || value.type !== 'check') return unchanged;
  const bet = view.legalActions.find((a) => a.type === 'bet');
  const rule = style.bluffs.get('river-bluff');
  if (bet === undefined || rule === undefined) return unchanged;
  const cls = classifyCombo(view.holeCards, view.board);
  if (cls !== 'air' && cls !== 'draw') return unchanged;
  const live = view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
  if (live > MAX_BLUFF_OPPONENTS) return unchanged;
  if (!drawDeviation(rule.probability, random)) return unchanged;
  const chance = foldChance(view);
  const breakEven = breakEvenFoldRate(view, bet);
  if (chance + TIE_EPSILON < breakEven) return unchanged;
  return {
    action: bet,
    value,
    bluff: {
      reason: BLUFF_REASON['river-bluff'],
      foldChance: chance,
      breakEvenFoldRate: breakEven,
    },
  };
}

/** True iff the last preflop raise was made by `view.seat`; false when no one raised preflop. */
export function madeLastPreflopRaise(view: PlayerView): boolean {
  const raises = view.actions.filter((a) => a.street === 'preflop' && a.type === 'raise');
  return raises.at(-1)?.seat === view.seat;
}

/**
 * The continuation-bet bluff (REQ-110.1): `value` unless it is a flop check with no flop bet yet and a legal bet,
 * the style has a continuation-bet rule, the bot made the last preflop raise, the hand is Air, at most
 * MAX_BLUFF_OPPONENTS opponents are live, one draw from `random` is below the rule's probability and the fold chance
 * meets the bet's break-even fold rate; then the bet, traced.
 */
export function continuationBetTrace(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): StyleDecision {
  const unchanged: StyleDecision = { action: value, value, bluff: null };
  if (view.street !== 'flop' || value.type !== 'check') return unchanged;
  if (view.actions.some((a) => a.street === 'flop' && a.type === 'bet')) return unchanged;
  const bet = view.legalActions.find((a) => a.type === 'bet');
  const rule = style.bluffs.get('continuation-bet');
  if (bet === undefined || rule === undefined) return unchanged;
  if (!madeLastPreflopRaise(view)) return unchanged;
  if (classifyCombo(view.holeCards, view.board) !== 'air') return unchanged;
  const live = view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
  if (live > MAX_BLUFF_OPPONENTS) return unchanged;
  if (!drawDeviation(rule.probability, random)) return unchanged;
  const chance = foldChance(view);
  const breakEven = breakEvenFoldRate(view, bet);
  if (chance + TIE_EPSILON < breakEven) return unchanged;
  return {
    action: bet,
    value,
    bluff: {
      reason: BLUFF_REASON['continuation-bet'],
      foldChance: chance,
      breakEvenFoldRate: breakEven,
    },
  };
}

/** The bluff rule for the view's street: the continuation bet on the flop, else the river bluff (value off the
 *  river). Draws from `random` at most once. */
export function bluffTrace(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): StyleDecision {
  return view.street === 'flop'
    ? continuationBetTrace(view, value, style, random)
    : riverBluffTrace(view, value, style, random);
}

/** riverBluffTrace's action. */
export function riverBluff(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): Action {
  return riverBluffTrace(view, value, style, random).action;
}
