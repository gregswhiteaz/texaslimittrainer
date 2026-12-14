import type { Action } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';
import type { HoleCards } from '../advice/equity';
import { classifyCombo, estimateOpponentRanges } from '../advice/ranges';
import { drawDeviation, type BotStyleData } from './style';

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
 * is below the rule's probability and the fold chance meets the bet's break-even fold rate; then the bet.
 */
export function riverBluff(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): Action {
  if (view.street !== 'river' || value.type !== 'check') return value;
  const bet = view.legalActions.find((a) => a.type === 'bet');
  const rule = style.bluffs.get('river-bluff');
  if (bet === undefined || rule === undefined) return value;
  const cls = classifyCombo(view.holeCards, view.board);
  if (cls !== 'air' && cls !== 'draw') return value;
  const live = view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
  if (live > MAX_BLUFF_OPPONENTS) return value;
  if (!drawDeviation(rule.probability, random)) return value;
  return foldChance(view) + TIE_EPSILON >= breakEvenFoldRate(view, bet) ? bet : value;
}
