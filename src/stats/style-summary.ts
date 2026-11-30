import type { ReferenceSize } from '../advice/preflop-chart';
import { groupDigits } from '../table/money';
import {
  HEALTHY_RANGES,
  STYLE_STAT_KEYS,
  inRangeCount,
  styleRows,
  type HealthyRanges,
  type StyleRow,
} from './healthy-ranges';
import { EMPTY_STYLE_COUNTS, addStyleCounts, type StyleCounts } from './style-stats';
import type { TrendHand } from './trends';

// TASK-11.8: the Statistics screen's style stats over the most recent 1,000 filtered hands against the healthy
// ranges (REQ-049.1, 049.2). See docs/stats/trends.md.

export const STYLE_WINDOW = 1000;
export const STYLE_TITLE = 'Style stats in healthy range (goal: 4 of 5)';
export const STYLE_GOAL = 4;
/** Block order under Table size All (TASK-11.10). */
export const STYLE_SIZE_ORDER: readonly ReferenceSize[] = ['heads-up', '6-max', 'full-ring'];
/** Under All when no size has a hand in the filter (TASK-11.10 Q-2, D-4). */
export const STYLE_NO_HANDS = 'No hands yet for these filters.';

/** As the Table size filter's option labels. */
const SIZE_NAMES: Readonly<Record<ReferenceSize, string>> = {
  'heads-up': 'Heads-up',
  '6-max': '6-max',
  'full-ring': 'Full ring',
};

export interface StyleBlock {
  readonly reference: ReferenceSize;
  /** Hands in the window: min(STYLE_WINDOW, filtered hands). */
  readonly hands: number;
  /** styleRows(reference, Σ counts). */
  readonly rows: readonly StyleRow[];
  /** inRangeCount(rows). */
  readonly inRange: number;
}

export type StyleSummary =
  | { readonly kind: 'block'; readonly block: StyleBlock }
  // Table size All: one block per size with a hand, in STYLE_SIZE_ORDER (TASK-11.10).
  | { readonly kind: 'blocks'; readonly blocks: readonly StyleBlock[] };

export function styleBlock(
  reference: ReferenceSize,
  counts: StyleCounts,
  hands: number,
  ranges: HealthyRanges = HEALTHY_RANGES,
): StyleBlock {
  const rows = styleRows(reference, counts, ranges);
  return { reference, hands, rows, inRange: inRangeCount(rows) };
}

/** `ordered` = the filtered hands in orderHands order. Sums `style` over the last min(STYLE_WINDOW, n); a hand
 *  without `style` adds nothing but still takes its place in the window (A-3). */
export function windowBlock(ordered: readonly TrendHand[], reference: ReferenceSize): StyleBlock {
  const window = ordered.slice(Math.max(0, ordered.length - STYLE_WINDOW));
  let counts = EMPTY_STYLE_COUNTS;
  for (const hand of window) if (hand.style) counts = addStyleCounts(counts, hand.style);
  return styleBlock(reference, counts, window.length);
}

export function styleSummary(
  ordered: readonly TrendHand[],
  reference: ReferenceSize,
): StyleSummary {
  return { kind: 'block', block: windowBlock(ordered, reference) };
}

/** One block per entry with at least one hand, in STYLE_SIZE_ORDER whatever the input order. */
export function styleBlocks(
  bySize: readonly (readonly [ReferenceSize, readonly TrendHand[]])[],
): StyleSummary {
  const blocks = STYLE_SIZE_ORDER.flatMap((size) =>
    bySize
      .filter(([reference, ordered]) => reference === size && ordered.length > 0)
      .map(([, ordered]) => windowBlock(ordered, size)),
  );
  return { kind: 'blocks', blocks };
}

export function styleCountText(k: number): string {
  return `${k} of ${STYLE_STAT_KEYS.length} in range (goal: ${STYLE_GOAL})`;
}

/** '6-max · last 1,000 hands', '· last 1 hand' or '· no hands'. */
export function styleBasisText(block: StyleBlock): string {
  const { hands } = block;
  const basis =
    hands === 0 ? 'no hands' : `last ${groupDigits(hands)} hand${hands === 1 ? '' : 's'}`;
  return `${SIZE_NAMES[block.reference]} · ${basis}`;
}
