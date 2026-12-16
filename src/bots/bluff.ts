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
  'semi-bluff': 'semi-bluff',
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

/** Every style but the Maniac bluffs only with at most this many live opponents. */
export const MAX_BLUFF_OPPONENTS = 2;
/** The Maniac's bluff rules fire with up to this many live opponents (REQ-110.3). */
export const MANIAC_MAX_BLUFF_OPPONENTS = 3;

/** The most live opponents `style`'s bluff rules allow: MANIAC_MAX_BLUFF_OPPONENTS for the Maniac, else
 *  MAX_BLUFF_OPPONENTS. */
export function maxBluffOpponents(style: BotStyleData): number {
  return style.style === 'Maniac' ? MANIAC_MAX_BLUFF_OPPONENTS : MAX_BLUFF_OPPONENTS;
}

/** False for the Rock, which semi-bluffs only by betting (REQ-111.2); every other style may also semi-bluff
 *  raise. */
export function semiBluffMayRaise(style: BotStyleData): boolean {
  return style.style !== 'Rock';
}

/** False iff `style`'s pure bluffs under `rule` skip the fold-chance condition: the Maniac's river bluffs and
 *  continuation bets (REQ-110.4 v1.4). */
export function needsFoldChance(
  style: BotStyleData,
  rule: 'river-bluff' | 'continuation-bet',
): boolean {
  return !(style.style === 'Maniac' && (rule === 'river-bluff' || rule === 'continuation-bet'));
}

/** The epsilon only absorbs float error in exact ties (fold chance = break-even), as TASK-17.1 D-1. */
export const TIE_EPSILON = 1e-9;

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

// Cards are rank * 4 + suit with rank 0..12 = 2..A (src/engine/cards.ts); bot code may not import it.
const rankOf = (card: number): number => Math.floor(card / 4);
const suitOf = (card: number): number => card % 4;
const KING = 11;
const ACE = 12;

/**
 * True iff the board's last card, on the turn or river, is a scare card (REQ-110.7): its suit now has at least
 * three cards on the board; or it is an ace or king above every earlier card; or its rank is new to the board and
 * some five-rank window holding it (ace low or high) now holds at least four board ranks. Never on the flop.
 */
export function isScareCard(board: PlayerView['board']): boolean {
  if (board.length !== 4 && board.length !== 5) return false;
  const card = board[board.length - 1] as number;
  const earlier = board.slice(0, -1);
  const rank = rankOf(card);
  if (board.filter((b) => suitOf(b) === suitOf(card)).length >= 3) return true;
  if (rank >= KING && earlier.every((b) => rankOf(b) < rank)) return true;
  if (earlier.some((b) => rankOf(b) === rank)) return false;
  // Straight values 2..14 with the ace also 1.
  const values = new Set(board.flatMap((b) => (rankOf(b) === ACE ? [1, 14] : [rankOf(b) + 2])));
  const own = rank === ACE ? [1, 14] : [rank + 2];
  for (let lo = 1; lo <= 10; lo++) {
    if (!own.some((v) => v >= lo && v <= lo + 4)) continue;
    let held = 0;
    for (let v = lo; v <= lo + 4; v++) if (values.has(v)) held++;
    if (held >= 4) return true;
  }
  return false;
}

/** True iff no opponent who has not folded and is not all-in acts after `view.seat` on the street: postflop order
 *  runs from the first seat after the button round to the button. */
export function actsLast(view: PlayerView): boolean {
  const seats = view.players.map((p) => p.seat);
  const first = Math.max(
    0,
    seats.findIndex((s) => s > view.button),
  );
  const position = (seat: number): number =>
    (seats.indexOf(seat) - first + seats.length) % seats.length;
  const own = position(view.seat);
  return !view.players.some((p) => !p.folded && !p.allIn && position(p.seat) > own);
}

/** `probability` times the style's scare-card factor when the board's last card is a scare card and its
 *  acting-last factor when the bot acts last, capped at 1; a factor the style lacks counts as 1. */
export function bluffProbability(
  view: PlayerView,
  probability: number,
  style: BotStyleData,
): number {
  const scare = isScareCard(view.board)
    ? (style.bluffFactors.get('scare-card')?.multiplier ?? 1)
    : 1;
  const last = actsLast(view) ? (style.bluffFactors.get('acting-last')?.multiplier ?? 1) : 1;
  return Math.min(1, probability * scare * last);
}

/**
 * The river bluff (REQ-110): `value` unless it is a river check with a legal bet, the style has a river-bluff
 * rule, the hand is Air or a missed draw, at most maxBluffOpponents(style) opponents are live, one draw from
 * `random` is below bluffProbability and, where needsFoldChance, the fold chance meets the bet's break-even fold
 * rate; then the bet, traced.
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
  if (live > maxBluffOpponents(style)) return unchanged;
  if (!drawDeviation(bluffProbability(view, rule.probability, style), random)) return unchanged;
  const chance = foldChance(view);
  const breakEven = breakEvenFoldRate(view, bet);
  if (needsFoldChance(style, 'river-bluff') && chance + TIE_EPSILON < breakEven) return unchanged;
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
 * maxBluffOpponents(style) opponents are live, one draw from `random` is below bluffProbability and, where
 * needsFoldChance, the fold chance meets the bet's break-even fold rate; then the bet, traced.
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
  if (live > maxBluffOpponents(style)) return unchanged;
  if (!drawDeviation(bluffProbability(view, rule.probability, style), random)) return unchanged;
  const chance = foldChance(view);
  const breakEven = breakEvenFoldRate(view, bet);
  if (needsFoldChance(style, 'continuation-bet') && chance + TIE_EPSILON < breakEven)
    return unchanged;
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

/** True iff `view.seat` has already checked on the current street. */
export function checkedThisStreet(view: PlayerView): boolean {
  return view.actions.some(
    (a) => a.street === view.street && a.seat === view.seat && a.type === 'check',
  );
}

/**
 * The semi-bluff (REQ-110.1): `value` unless, on the flop or turn with no earlier check by the bot on the street
 * (REQ-110.2), it is a check with no bet yet and a legal bet, or a call or fold facing exactly one bet with a legal
 * raise when semiBluffMayRaise(style); the style has a semi-bluff rule, the hand is a Draw, at most
 * maxBluffOpponents(style) opponents are live and one draw from `random` is below bluffProbability; then the bet or
 * raise, traced. No fold-chance condition (REQ-110.4).
 */
export function semiBluffTrace(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): StyleDecision {
  const unchanged: StyleDecision = { action: value, value, bluff: null };
  if (view.street !== 'flop' && view.street !== 'turn') return unchanged;
  if (checkedThisStreet(view)) return unchanged;
  const bets = view.actions.filter(
    (a) => a.street === view.street && (a.type === 'bet' || a.type === 'raise'),
  ).length;
  let move: Action | undefined;
  if (bets === 0 && value.type === 'check') {
    move = view.legalActions.find((a) => a.type === 'bet');
  } else if (
    bets === 1 &&
    semiBluffMayRaise(style) &&
    (value.type === 'call' || value.type === 'fold')
  ) {
    move = view.legalActions.find((a) => a.type === 'raise');
  }
  const rule = style.bluffs.get('semi-bluff');
  if (move === undefined || rule === undefined) return unchanged;
  if (classifyCombo(view.holeCards, view.board) !== 'draw') return unchanged;
  const live = view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
  if (live > maxBluffOpponents(style)) return unchanged;
  if (!drawDeviation(bluffProbability(view, rule.probability, style), random)) return unchanged;
  return {
    action: move,
    value,
    bluff: { reason: 'semi-bluff', breakEvenFoldRate: breakEvenFoldRate(view, move) },
  };
}

/** The bluff rules for the view's street: on the flop the continuation bet, then the semi-bluff if it did not
 *  fire; on the turn the semi-bluff; on the river the river bluff (value preflop). Air (c-bet) and Draw
 *  (semi-bluff) are exclusive, so this draws from `random` at most once. */
export function bluffTrace(
  view: PlayerView,
  value: Action,
  style: BotStyleData,
  random: { nextUint32(): number },
): StyleDecision {
  if (view.street === 'river') return riverBluffTrace(view, value, style, random);
  if (view.street === 'turn') return semiBluffTrace(view, value, style, random);
  const cbet = continuationBetTrace(view, value, style, random);
  return cbet.bluff === null ? semiBluffTrace(view, value, style, random) : cbet;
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
