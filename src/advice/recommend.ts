import type { PlayerView } from '../engine/player-view';
import { SHORT_STACK_NOTE } from './explanations';
import { recommendPostflop, type PostflopOptions, type PostflopRecommendation } from './postflop';
import {
  recommendPreflop,
  referenceSizeOf,
  type PreflopOptions,
  type PreflopRecommendation,
} from './preflop';
import type { ObservedOpponent } from './ranges';

export type ApproximateLabel = 'approximate (based on 6-max)' | 'approximate (based on full ring)';

/** Label per approximate table size (REQ-041.1, REQ-005.4). */
export const APPROXIMATE_LABELS: Readonly<Partial<Record<number, ApproximateLabel>>> = {
  3: 'approximate (based on 6-max)',
  4: 'approximate (based on 6-max)',
  5: 'approximate (based on 6-max)',
  7: 'approximate (based on 6-max)',
  8: 'approximate (based on full ring)',
};

/** The label for advice at `dealtIn` seats; null at 2, 6, 9, 10. RangeError outside 2–10 (from referenceSizeOf). */
export function approximateLabel(dealtIn: number): ApproximateLabel | null {
  // referenceSizeOf accepts fractions inside 2–10, so non-integers are rejected here.
  if (!Number.isInteger(dealtIn)) {
    throw new RangeError(`No reference size for ${dealtIn} dealt-in seats`);
  }
  referenceSizeOf(dealtIn);
  return APPROXIMATE_LABELS[dealtIn] ?? null;
}

/** Discriminated by `basis`: 'chart' preflop, 'equity' postflop. */
export type Recommendation = (PreflopRecommendation | PostflopRecommendation) & {
  /** approximateLabel(view.players.length) (REQ-041.1). */
  readonly approximateLabel: ApproximateLabel | null;
  /** shortStackNote(view); present only when it is not null (REQ-041.2). */
  readonly shortStackNote?: string;
};

/** Big bets of the current level below which sit-and-go advice adds SHORT_STACK_NOTE (REQ-041.2). */
export const SHORT_STACK_BIG_BETS = 10;

/** SHORT_STACK_NOTE when `view` is a sit-and-go and the viewer's chips behind (`stack`) are below
 *  SHORT_STACK_BIG_BETS × stakes.bigBet; else null. */
export function shortStackNote(view: PlayerView): string | null {
  if (view.gameType !== 'sit-and-go') return null;
  const hero = view.players.find((p) => p.seat === view.seat);
  if (hero === undefined) return null;
  return hero.stack < SHORT_STACK_BIG_BETS * view.stakes.bigBet ? SHORT_STACK_NOTE : null;
}
export type RecommendOptions = PreflopOptions & PostflopOptions;

/**
 * `O` checked against `Allowed`, with every key outside `Allowed` typed `never`: passing a bot's style or
 * parameters (or any other extra key) into the advice engine is a type error, for literals and variables alike
 * (REQ-035.3). Not caught structurally: an explicit type argument (`recommend<RecommendOptions>(view, x)`) or a
 * variable already widened to `Allowed`.
 */
export type ExactOptions<O, Allowed> = O &
  Allowed &
  Readonly<Record<Exclude<keyof O, keyof Allowed>, never>>;

/** User-facing advice: opponent ranges estimated from their actions (TASK-7.5). */
// Typed as PostflopOptions (a RecommendOptions subset) so it also passes recommendPostflop's exact-keys guard.
export const ACTION_RANGE_ADVICE: PostflopOptions = { opponentRanges: 'actions' };

/** The user's advice options (hints, grades and stored records): ACTION_RANGE_ADVICE itself without a snapshot,
 *  else ACTION_RANGE_ADVICE with `observed` as the observed-stats snapshot. */
export function userAdviceOptions(observed?: readonly ObservedOpponent[]): RecommendOptions {
  return observed === undefined
    ? ACTION_RANGE_ADVICE
    : { ...ACTION_RANGE_ADVICE, observedOpponents: observed };
}

/** Only the advice keys of `options` (equity, chart, opponentRanges); bots pass their options through this. */
export function adviceOptions(options: RecommendOptions): RecommendOptions {
  const picked: { -readonly [K in keyof RecommendOptions]: RecommendOptions[K] } = {};
  if (options.equity !== undefined) picked.equity = options.equity;
  if (options.chart !== undefined) picked.chart = options.chart;
  if (options.opponentRanges !== undefined) picked.opponentRanges = options.opponentRanges;
  return picked;
}

/** Preflop views → recommendPreflop; flop/turn/river → recommendPostflop; plus the approximate label. Errors propagate. */
export function recommend<O extends object = RecommendOptions>(
  view: PlayerView,
  options?: ExactOptions<O, RecommendOptions>,
): Recommendation {
  const advice: RecommendOptions = options ?? {};
  const leaf =
    view.street === 'preflop'
      ? recommendPreflop(view, advice)
      : recommendPostflop<PostflopOptions>(view, advice);
  const labelled = { ...leaf, approximateLabel: approximateLabel(view.players.length) };
  const note = shortStackNote(view);
  return note === null ? labelled : { ...labelled, shortStackNote: note };
}
