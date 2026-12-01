import type { ReferenceSize } from '../../src/advice/preflop-chart';
import {
  HEALTHY_RANGES,
  STYLE_STAT_KEYS,
  rangeLabel,
  statTenths,
  type StyleStatKey,
} from '../../src/stats/healthy-ranges';
import {
  EMPTY_STYLE_COUNTS,
  addStyleCounts,
  handStyleCounts,
  type StyleCounts,
} from '../../src/stats/style-stats';
import type { HandRecord } from '../../src/table/hand-record';

// TASK-11.10: the expected style tiles recomputed from records without the style-summary code (copied from
// TASK-11.8's locked acceptance test, which exports nothing). No test-runner import, so e2e can use it too.

const NAMES = ['VPIP', 'PFR', 'Aggression', 'WTSD', 'W$SD'];
const DATA_LABELS: Record<string, string> = {
  'in range': 'in-range',
  'too high': 'too-high',
  'too low': 'too-low',
  'not enough data': 'no-data',
};

export const FRACTIONS: Record<StyleStatKey, (c: StyleCounts) => [number, number]> = {
  vpip: (c) => [c.voluntary, c.handsDealt],
  pfr: (c) => [c.preflopRaised, c.handsDealt],
  aggression: (c) => [c.postflopAggressive, c.postflopAggressive + c.postflopCalls],
  wtsd: (c) => [c.showdowns, c.sawFlop],
  wsd: (c) => [c.showdownsWon, c.showdowns],
};

export interface Tile {
  readonly stat: string;
  readonly name: string;
  readonly value: string;
  readonly range: string;
  readonly dataLabel: string;
  readonly label: string;
}

export const sumCounts = (records: readonly HandRecord[]): StyleCounts =>
  records.reduce(
    (sum, r) => addStyleCounts(sum, handStyleCounts(r, r.userSeat)),
    EMPTY_STYLE_COUNTS,
  );

/** The tiles at `reference` from `counts`, with that size's healthy ranges. */
export function expectedTiles(counts: StyleCounts, reference: ReferenceSize): Tile[] {
  return STYLE_STAT_KEYS.map((key, i) => {
    const range = HEALTHY_RANGES[reference][key];
    const tenths = statTenths(...FRACTIONS[key](counts));
    const label = rangeLabel(tenths, range);
    return {
      stat: key,
      name: NAMES[i] as string,
      value: tenths === null ? '—' : `${(tenths / 10).toFixed(1)}%`,
      range: `healthy ${range.low}–${range.high}%`,
      dataLabel: DATA_LABELS[label] as string,
      label,
    };
  });
}

/** Tiles whose label is 'in range'. */
export const inRangeOf = (tiles: readonly Tile[]): number =>
  tiles.filter((t) => t.label === 'in range').length;

const TILE =
  /<li class="stats-style-tile" data-stat="([^"]*)"><span class="stats-style-name">([^<]*)<\/span><span class="stats-style-value">([^<]*)<\/span><span class="stats-style-range">([^<]*)<\/span><strong class="stats-style-label" data-label="([^"]*)">([^<]*)<\/strong><\/li>/g;

/** The tiles in `html` (renderToString markup with `<!-- -->` removed), in document order. */
export const tilesIn = (html: string): Tile[] =>
  [...html.matchAll(TILE)].map(([, stat, name, value, range, dataLabel, label]) => ({
    stat: stat as string,
    name: name as string,
    value: value as string,
    range: range as string,
    dataLabel: dataLabel as string,
    label: label as string,
  }));
