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
import type { TableSizeFilter, TrendHand } from './trends';

// TASK-11.8: the Statistics screen's style stats over the most recent 1,000 filtered hands against the healthy
// ranges (REQ-049.1, 049.2). See docs/stats/trends.md.

export const STYLE_WINDOW = 1000;
export const STYLE_TITLE = 'Style stats in healthy range (goal: 4 of 5)';
export const STYLE_GOAL = 4;
export const STYLE_CHOOSE_SIZE =
  'Choose a table size to see your style stats against its healthy ranges.';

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
  // Table size All (TASK-11.8 Q-1).
  | { readonly kind: 'choose-size' };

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
export function styleSummary(
  ordered: readonly TrendHand[],
  tableSize: TableSizeFilter,
): StyleSummary {
  if (tableSize === 'all') return { kind: 'choose-size' };
  const window = ordered.slice(Math.max(0, ordered.length - STYLE_WINDOW));
  let counts = EMPTY_STYLE_COUNTS;
  for (const hand of window) if (hand.style) counts = addStyleCounts(counts, hand.style);
  return { kind: 'block', block: styleBlock(tableSize, counts, window.length) };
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
