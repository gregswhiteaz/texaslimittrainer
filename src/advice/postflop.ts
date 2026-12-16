import type { Card } from '../engine/cards';
import type { Action } from '../engine/hand';
import type { PlayerView, PublicPlayer } from '../engine/player-view';
import { explainPostflop } from './explain';
import { basisText } from './explanations';
import {
  computeEquity,
  EXACT_EVALUATION_LIMIT,
  equityWithBudget,
  type EquityBudget,
  type EquityInput,
  type EquityResult,
  type Range,
} from './equity';
import {
  callingRange,
  drawOuts,
  estimateOpponentRanges,
  unseenCombos,
  type ObservedOpponent,
  type OpponentBasis,
} from './ranges';
import type { ExactOptions } from './recommend';

export type PostflopAdvice = 'fold' | 'check' | 'call' | 'bet' | 'raise';
/** Rule ids in evaluation order; each is documented in docs/advice/postflop-rules.md. */
export const POSTFLOP_RULE_IDS = [
  'value-bet',
  'check-free',
  'value-raise',
  'pot-odds-call',
  'implied-odds-call',
  'pot-odds-fold',
] as const;
/** Bet for value (nothing owed) when the rounded equity against the range that would call is above this percent. */
export const VALUE_THRESHOLD_PCT = 50;
/** Raise for value (a bet owed) when the rounded equity against the range that would call is above this percent. */
export const VALUE_RAISE_THRESHOLD_PCT = 65;
export type PostflopRuleId = (typeof POSTFLOP_RULE_IDS)[number];
/** With this many opponents or more, the default calling-range run uses CALLING_RANGE_BUDGET (TASK-7.39 Q-1). */
export const REDUCED_CALLING_OPPONENTS = 7;
/** Budget of that calling-range run: 10,000 sampled deals instead of 30,000 (TASK-7.39 Q-1). */
export const CALLING_RANGE_BUDGET: EquityBudget = {
  exactLimit: EXACT_EVALUATION_LIMIT,
  trials: 10_000,
};

export interface PostflopRecommendation {
  readonly basis: 'equity';
  readonly street: 'flop' | 'turn' | 'river';
  /** Legal for the view. */
  readonly action: PostflopAdvice;
  /** Always null in this slice (no acceptable alternatives postflop yet). */
  readonly alternative: PostflopAdvice | null;
  /** The element of view.legalActions whose type is `action`. */
  readonly move: Action;
  readonly ruleId: PostflopRuleId;
  /** Hero pot share against all live opponents, percent, one decimal (0..100). */
  readonly equityPct: number;
  /**
   * call ÷ (pot + call) as a percent, one decimal; 0 when nothing is owed. On the turn it counts one river big bet R
   * (capped by the hero's stack after the call; 0 when no opponent can bet): (call + R) ÷ (pot + call + 2R).
   */
  readonly requiredEquityPct: number;
  /** True iff requiredEquityPct counts a river bet (turn, something owed, R > 0). */
  readonly requiredCountsRiverBet: boolean;
  /** Chips the hero must add to call; 0 when nothing is owed. */
  readonly callAmount: number;
  /**
   * Chips in the middle before the hero acts (all pots + all street contributions). On a short all-in call
   * (call < owed), only the chips the hero can win: hero's total + Σ others' min(total, hero's total + call).
   */
  readonly pot: number;
  /** Live opponents the equity was computed against (1..9). */
  readonly opponents: number;
  /** Method of the whole-range run (equityPct). */
  readonly equityMethod: 'exact' | 'sampled';
  /** Hero pot share against every live opponent's range that would call a bet/raise; percent, one decimal. */
  readonly equityVsCallingRangePct: number;
  /**
   * call ÷ (pot + call + bigBet × opponents not all in), percent one decimal; null unless something is owed, the
   * hero has outs, chips stay behind after the call and an opponent not all in can pay later.
   */
  readonly impliedRequiredEquityPct: number | null;
  /** drawOuts(holeCards, board): the outs counted; [] on the river or without a flush/open-ended draw. */
  readonly outs: readonly Card[];
  /** One per live opponent, ascending seat: whether its range rests on observed stats ('typical player' otherwise). */
  readonly opponentBasis: readonly OpponentBasis[];
  /** The value threshold that applied: VALUE_RAISE_THRESHOLD_PCT when a bet is owed, else VALUE_THRESHOLD_PCT. */
  readonly valueThresholdPct: 50 | 65;
  /** Plain-English reason, ≤ 3 sentences (REQ-037). */
  readonly explanation: string;
}

export interface PostflopOptions {
  /** Default computeEquity. Test seam and future range models; must be deterministic. */
  readonly equity?: (input: EquityInput) => EquityResult;
  /** 'unseen' (default): every unseen combo. 'actions': estimateOpponentRanges (TASK-7.5). */
  readonly opponentRanges?: 'unseen' | 'actions';
  /** Per-decision session stats of opponents; used only with 'actions'. Bots never pass it (REQ-029.2). */
  readonly observedOpponents?: readonly ObservedOpponent[];
}

/** Percent with one decimal, half up: Math.round(fraction * 1000 + 1e-9) / 10. */
export function toPct(fraction: number): number {
  return Math.round(fraction * 1000 + 1e-9) / 10;
}

/** Equity for the first attempt that does not throw a RangeError; the last attempt's errors propagate (A-6). */
function withFallbacks(
  run: (opponents: readonly Range[]) => EquityResult,
  attempts: readonly (readonly Range[])[],
): EquityResult {
  for (let i = 0; ; i++) {
    try {
      return run(attempts[i] as readonly Range[]);
    } catch (error) {
      if (!(error instanceof RangeError) || i === attempts.length - 1) throw error;
    }
  }
}

export interface CallOdds {
  readonly owed: number;
  readonly callAmount: number;
  readonly pot: number;
}

/** Chips owed, the legal call's amount and the pot the call can win (capped on a short all-in call). */
export function callOdds(view: PlayerView): CallOdds {
  const hero = view.players.find((p) => p.seat === view.seat) as PublicPlayer;
  const owed = view.currentBet - hero.streetContribution;
  let callAmount = 0;
  if (owed > 0) {
    const call = view.legalActions.find((a) => a.type === 'call');
    if (call === undefined || call.type !== 'call') {
      throw new Error(`No legal call for seat ${view.seat}`);
    }
    callAmount = call.amount;
  }
  // A short all-in call can win only each player's chips up to the hero's final contribution.
  const heroLevel = hero.totalContribution + callAmount;
  const pot =
    callAmount < owed
      ? view.players.reduce(
          (sum, p) =>
            sum +
            (p.seat === view.seat ? p.totalContribution : Math.min(p.totalContribution, heroLevel)),
          0,
        )
      : view.pots.reduce((sum, p) => sum + p.amount, 0) +
        view.players.reduce((sum, p) => sum + p.streetContribution, 0);

  return { owed, callAmount, pot };
}

/**
 * Bet when the rounded equity against the ranges that would call is above VALUE_THRESHOLD_PCT (raise, when a bet is
 * owed, above VALUE_RAISE_THRESHOLD_PCT) and the move is legal; else check when free, else call when the rounded
 * equity % reaches the rounded required % (on the turn counting one river big bet), else call when it reaches the
 * rounded implied required % (a drawing hand), else fold.
 */
export function recommendPostflop<O extends object = PostflopOptions>(
  view: PlayerView,
  options?: ExactOptions<O, PostflopOptions>,
): PostflopRecommendation {
  const {
    equity = computeEquity,
    opponentRanges = 'unseen',
    observedOpponents,
  }: PostflopOptions = options ?? {};
  const street = view.street;
  if (street !== 'flop' && street !== 'turn' && street !== 'river') {
    throw new RangeError(`Postflop advice needs a flop, turn or river view, got ${street}`);
  }
  if (view.toAct !== view.seat) throw new RangeError(`Seat ${view.seat} is not to act`);

  const hero = view.players.find((p) => p.seat === view.seat) as PublicPlayer;
  const { owed, callAmount, pot } = callOdds(view);

  const run = (opponents: readonly Range[]) =>
    equity({ hero: view.holeCards, board: view.board, opponents });
  const unseen = unseenCombos([...view.holeCards, ...view.board]);
  let attempts: (readonly Range[])[];
  let opponentBasis: readonly OpponentBasis[];
  if (opponentRanges === 'unseen') {
    const live = view.players.filter((p) => p.seat !== view.seat && !p.folded);
    attempts = [live.map(() => unseen)];
    opponentBasis = live.map(({ seat }) => ({ seat, observedHands: null, text: basisText(null) }));
  } else {
    const estimated = estimateOpponentRanges(view, observedOpponents);
    opponentBasis = estimated.map((o) => o.basis);
    attempts = [
      estimated.map((o) => o.combos),
      estimated.map((o) => o.start),
      estimated.map(() => unseen),
    ];
  }
  const opponents = (attempts[0] as readonly Range[]).length;
  // Default equity only (TASK-7.39): whole-range outcomes kept per attempt, so an identical calling run is reused.
  const defaultEquity = options?.equity === undefined;
  const kept = new Map<readonly Range[], EquityResult | RangeError>();
  const runWhole = (ranges: readonly Range[]) => {
    try {
      const outcome = run(ranges);
      if (defaultEquity) kept.set(ranges, outcome);
      return outcome;
    } catch (error) {
      if (defaultEquity && error instanceof RangeError) kept.set(ranges, error);
      throw error;
    }
  };
  const result = withFallbacks(runWhole, attempts);
  const equityPct = toPct(result.hero.equity);
  const outs = drawOuts(view.holeCards, view.board);
  const payers = view.players.filter((p) => p.seat !== view.seat && !p.folded && !p.allIn).length;
  // A turn call usually faces one more big bet on the river (A-1).
  const riverBet =
    street === 'turn' && payers > 0 ? Math.min(view.stakes.bigBet, hero.stack - callAmount) : 0;
  const requiredEquityPct =
    owed > 0 ? toPct((callAmount + riverBet) / (pot + callAmount + 2 * riverBet)) : 0;
  const requiredCountsRiverBet = owed > 0 && riverBet > 0;
  const impliedRequiredEquityPct =
    owed > 0 && outs.length > 0 && payers > 0 && hero.stack - callAmount > 0
      ? toPct(callAmount / (pot + callAmount + view.stakes.bigBet * payers))
      : null;

  let equityVsCallingRangePct: number;
  try {
    const calling = attempts.map((ranges) => {
      const narrowed = ranges.map((r) => callingRange(r, view.board));
      // callingRange keeps input order, so an equal length means equal content.
      const same = narrowed.every((r, i) => r.length === (ranges[i] as Range).length);
      return defaultEquity && same ? ranges : narrowed;
    });
    const runCalling = (ranges: readonly Range[]) => {
      const outcome = kept.get(ranges);
      if (outcome instanceof RangeError) throw outcome;
      if (outcome !== undefined) return outcome;
      if (defaultEquity && ranges.length >= REDUCED_CALLING_OPPONENTS) {
        return equityWithBudget(
          { hero: view.holeCards, board: view.board, opponents: ranges },
          CALLING_RANGE_BUDGET,
        );
      }
      return run(ranges);
    };
    equityVsCallingRangePct = toPct(withFallbacks(runCalling, calling).hero.equity);
  } catch (error) {
    // A-7: many overlapping calling ranges can defeat the sampler; fall back to the whole-range number.
    if (!(error instanceof RangeError)) throw error;
    equityVsCallingRangePct = equityPct;
  }

  const aggressive = view.legalActions.find((a) => a.type === 'bet' || a.type === 'raise');
  const valueThresholdPct: 50 | 65 = owed > 0 ? VALUE_RAISE_THRESHOLD_PCT : VALUE_THRESHOLD_PCT;
  const value =
    aggressive !== undefined &&
    Math.round(equityVsCallingRangePct * 10) > Math.round(valueThresholdPct * 10);

  let ruleId: PostflopRuleId;
  let action: PostflopAdvice;
  if (owed === 0 && value) {
    ruleId = 'value-bet';
    action = (aggressive as Action).type as 'bet' | 'raise';
  } else if (owed === 0) {
    ruleId = 'check-free';
    action = 'check';
  } else if (value) {
    ruleId = 'value-raise';
    action = 'raise';
  } else if (equityPct >= requiredEquityPct) {
    ruleId = 'pot-odds-call';
    action = 'call';
  } else if (impliedRequiredEquityPct !== null && equityPct >= impliedRequiredEquityPct) {
    ruleId = 'implied-odds-call';
    action = 'call';
  } else {
    ruleId = 'pot-odds-fold';
    action = 'fold';
  }

  const move = view.legalActions.find((a) => a.type === action);
  if (move === undefined) throw new Error(`No legal ${action} for seat ${view.seat}`);
  const rec = {
    basis: 'equity' as const,
    street,
    action,
    alternative: null,
    move,
    ruleId,
    equityPct,
    requiredEquityPct,
    requiredCountsRiverBet,
    callAmount,
    pot,
    opponents,
    equityMethod: result.method,
    equityVsCallingRangePct,
    impliedRequiredEquityPct,
    outs,
    opponentBasis,
    valueThresholdPct,
  };
  return { ...rec, explanation: explainPostflop(rec, valueThresholdPct) };
}
