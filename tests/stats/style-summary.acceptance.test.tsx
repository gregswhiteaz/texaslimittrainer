import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { referenceSizeOf } from '../../src/advice/preflop';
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
import {
  STYLE_TITLE,
  styleBlock,
  styleCountText,
  type StyleBlock,
} from '../../src/stats/style-summary';
import {
  GAME_TYPE_OPTIONS,
  LINE_UP_OPTIONS,
  filteredStatisticsView,
  trendHand,
  type StatisticsView,
  type TableSizeFilter,
  type TrendData,
  type TrendFilter,
} from '../../src/stats/trends';
import { parseHandRecord, type HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import type { SessionRecord } from '../../src/table/session-record';
import { StatisticsScreen } from '../../src/ui/stats/StatisticsScreen';
import {
  cashPool,
  cloneRecords,
  forcedFoldRecord,
  shuffled,
  sitAndGoPool,
  statRecords,
  type StatSession,
} from '../support/stat-records';

vi.setConfig({ testTimeout: 30_000 });

// TASK-11.8: the Statistics screen's style stats against healthy ranges (AC#1–AC#7) at module and renderToString
// level.

const ALL_SIZES = { gameType: 'all', lineUp: 'all' } as const;
const NAMES = ['VPIP', 'PFR', 'Aggression', 'WTSD', 'W$SD'];
const RANGES_6MAX = [
  'healthy 20–28%',
  'healthy 14–22%',
  'healthy 50–66%',
  'healthy 30–42%',
  'healthy 47–57%',
];
const DATA_LABELS: Record<string, string> = {
  'in range': 'in-range',
  'too high': 'too-high',
  'too low': 'too-low',
  'not enough data': 'no-data',
};

interface Part {
  readonly records: readonly HandRecord[];
  readonly session: SessionRecord;
}

const session = (id: string, hour: number, hands: number): StatSession => ({
  sessionId: id.repeat(32),
  startedAt: new Date(Date.UTC(2026, 10, 1, hour)),
  hands,
  ended: true,
});

/** `hands` clones of a real forced-fold hand: the user calls preflop, then leaves and folds. */
const forcedFolds = (id: string, hour: number, hands: number): Part => {
  const s = session(id, hour, hands);
  return cloneRecords([forcedFoldRecord(s.sessionId, 1, s.startedAt)], s);
};

/** `hands` REVIEW_FOUR clones: the user raises, bets the flop, checks the turn and calls the river. */
const reviewFours = (id: string, hour: number, hands: number): Part => {
  const { records, sessions } = statRecords([session(id, hour, hands)], () => ({
    grade: 'correct',
    hinted: false,
  }));
  return { records, session: sessions[0] as SessionRecord };
};

/** The stored records as TrendData, read as hand-store reads them, in shuffled order. */
const trendDataOf = (parts: readonly Part[]): TrendData => ({
  hands: shuffled(parts.flatMap((p) => p.records).map((r) => trendHand(parseHandRecord(r)))),
  sessionStarts: new Map(parts.map((p) => [p.session.sessionId, p.session.startedAt])),
});

const sumCounts = (records: readonly HandRecord[]): StyleCounts =>
  records.reduce(
    (sum, r) => addStyleCounts(sum, handStyleCounts(r, r.userSeat)),
    EMPTY_STYLE_COUNTS,
  );

const FRACTIONS: Record<StyleStatKey, (c: StyleCounts) => [number, number]> = {
  vpip: (c) => [c.voluntary, c.handsDealt],
  pfr: (c) => [c.preflopRaised, c.handsDealt],
  aggression: (c) => [c.postflopAggressive, c.postflopAggressive + c.postflopCalls],
  wtsd: (c) => [c.showdowns, c.sawFlop],
  wsd: (c) => [c.showdownsWon, c.showdowns],
};

interface Tile {
  readonly stat: string;
  readonly name: string;
  readonly value: string;
  readonly range: string;
  readonly dataLabel: string;
  readonly label: string;
}

/** The tiles recomputed from `counts` without the style-summary code. */
function expectedTiles(counts: StyleCounts, reference: ReferenceSize): Tile[] {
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

const render = (view: StatisticsView): string =>
  renderToString(<StatisticsScreen view={view} onHome={() => undefined} />).replace(
    /<!-- -->/g,
    '',
  );

/** The style section's markup: from its opening tag to the end of the screen. */
function styleSectionOf(html: string): string {
  const at = html.indexOf('<section class="panel stats-chart stats-style"');
  expect(at).toBeGreaterThan(-1);
  const section = html.slice(at);
  expect(section).toContain(`<h2 id="stats-style-title">${STYLE_TITLE}</h2>`);
  // Locked Statistics tests read these page-wide (spec §3).
  for (const forbidden of [
    '<svg',
    '<tr',
    'aria-busy',
    'stats-message',
    'stats-bb100-message',
    'stats-goal',
    'stats-totals',
  ]) {
    expect(section).not.toContain(forbidden);
  }
  return section;
}

const TILE =
  /<li class="stats-style-tile" data-stat="([^"]*)"><span class="stats-style-name">([^<]*)<\/span><span class="stats-style-value">([^<]*)<\/span><span class="stats-style-range">([^<]*)<\/span><strong class="stats-style-label" data-label="([^"]*)">([^<]*)<\/strong><\/li>/g;

const tilesOf = (html: string): Tile[] =>
  [...styleSectionOf(html).matchAll(TILE)].map(
    ([, stat, name, value, range, dataLabel, label]) => ({
      stat: stat as string,
      name: name as string,
      value: value as string,
      range: range as string,
      dataLabel: dataLabel as string,
      label: label as string,
    }),
  );

const countLineOf = (html: string): string | undefined =>
  /<p class="stats-style-count">([^<]*)<\/p>/.exec(styleSectionOf(html))?.[1];

const basisOf = (html: string): string | undefined =>
  /<h3 class="stats-style-basis">([^<]*)<\/h3>/.exec(styleSectionOf(html))?.[1];

const blockOf = (view: StatisticsView): StyleBlock => {
  expect(view.style?.kind).toBe('block');
  if (view.style?.kind !== 'block') throw new Error('no block');
  return view.style.block;
};

const sizeView = (data: TrendData, tableSize: TableSizeFilter): StatisticsView =>
  filteredStatisticsView(data, { tableSize, ...ALL_SIZES }, 'hands');

/** A 6-max view of no hands carrying `block`, for rendering a block built from counts. */
const viewWith = (block: StyleBlock): StatisticsView => ({
  ...sizeView({ hands: [], sessionStarts: new Map() }, '6-max'),
  style: { kind: 'block', block },
});

/** The §5 rule 6 counts. */
const RULE6: StyleCounts = {
  handsDealt: 1000,
  voluntary: 250,
  preflopRaised: 180,
  postflopAggressive: 60,
  postflopCalls: 40,
  sawFlop: 400,
  showdowns: 140,
  showdownsWon: 42,
};

describe('style stats on the Statistics screen', () => {
  it('AC#1 shows the five stats over the most recent 1,000 6-max hands with ranges and labels', () => {
    const older = forcedFolds('7', 0, 500);
    const recent = reviewFours('2', 1, 1000);
    const data = trendDataOf([older, recent]);
    const view = sizeView(data, '6-max');
    const block = blockOf(view);
    expect(block.reference).toBe('6-max');
    expect(block.hands).toBe(1000);

    const html = render(view);
    const tiles = tilesOf(html);
    expect(tiles.map((t) => t.name)).toEqual(NAMES);
    expect(tiles.map((t) => t.range)).toEqual(RANGES_6MAX);
    const expected = expectedTiles(sumCounts(recent.records), '6-max');
    expect(tiles).toEqual(expected);

    const overAll = expectedTiles(sumCounts([...older.records, ...recent.records]), '6-max');
    expect(tiles[1]?.value).not.toBe(overAll[1]?.value);
    expect(basisOf(html)).toBe('6-max · last 1,000 hands');
  });

  it('AC#2 VPIP at low, at high, above and below the 6-max range', () => {
    const { low, high } = HEALTHY_RANGES['6-max'].vpip;
    const cases = [
      { voluntary: low * 10, value: `${low}.0%`, label: 'in range' },
      { voluntary: high * 10, value: `${high}.0%`, label: 'in range' },
      { voluntary: high * 10 + 1, value: `${high}.1%`, label: 'too high' },
      { voluntary: low * 10 - 1, value: `${low - 1}.9%`, label: 'too low' },
    ];
    expect(cases.map((c) => c.value)).toEqual(['20.0%', '28.0%', '28.1%', '19.9%']);
    for (const { voluntary, value, label } of cases) {
      const block = styleBlock('6-max', { ...RULE6, voluntary }, 1000);
      const row = block.rows[0];
      expect(row?.key).toBe('vpip');
      expect(row?.value).toBe(value);
      expect(row?.label).toBe(label);
      const tile = tilesOf(render(viewWith(block)))[0];
      expect(tile).toMatchObject({ stat: 'vpip', value, label, dataLabel: DATA_LABELS[label] });
    }
  });

  it('AC#3 four stats in range read 4 of 5 in range (goal: 4)', () => {
    const block = styleBlock('6-max', RULE6, 1000);
    expect(block.rows.map((r) => [r.value, r.label])).toEqual([
      ['25.0%', 'in range'],
      ['18.0%', 'in range'],
      ['60.0%', 'in range'],
      ['35.0%', 'in range'],
      ['30.0%', 'too low'],
    ]);
    expect(block.inRange).toBe(4);
    expect(render(viewWith(block))).toContain(
      '<p class="stats-style-count">4 of 5 in range (goal: 4)</p>',
    );
    for (let k = 0; k <= 5; k++) expect(styleCountText(k)).toBe(`${k} of 5 in range (goal: 4)`);
  });

  it('AC#4 400 hands are all used', () => {
    const older = forcedFolds('7', 0, 150);
    const recent = reviewFours('2', 1, 250);
    const view = sizeView(trendDataOf([older, recent]), '6-max');
    expect(blockOf(view).hands).toBe(400);
    const html = render(view);
    const tiles = tilesOf(html);
    expect(tiles).toEqual(expectedTiles(sumCounts([...older.records, ...recent.records]), '6-max'));
    expect(tiles[1]?.value).not.toBe(expectedTiles(sumCounts(recent.records), '6-max')[1]?.value);
    expect(basisOf(html)).toBe('6-max · last 400 hands');
  });

  it('AC#5 no flop seen shows — for WTSD and W$SD and counts at most 3', () => {
    const view = sizeView(trendDataOf([forcedFolds('7', 0, 300)]), '6-max');
    const block = blockOf(view);
    expect(block.inRange).toBeLessThanOrEqual(3);
    const html = render(view);
    const tiles = tilesOf(html);
    for (const tile of tiles.slice(3)) {
      expect(tile).toMatchObject({ value: '—', label: 'not enough data', dataLabel: 'no-data' });
    }
    const line = countLineOf(html);
    expect(line).toBe(`${block.inRange} of 5 in range (goal: 4)`);
    expect(line).toMatch(/^[0-3] of 5 in range \(goal: 4\)$/);
  });

  it('AC#6 every game type and line-up at 6-max equals values recomputed from the most recent 1,000 matching records', () => {
    const stake = CASH_STAKES[1] as Stake;
    const withLineUp = (records: readonly HandRecord[], lineUp: HandRecord['lineUp']) =>
      records.map((r) => ({ ...r, lineUp }));
    const parts: Part[] = [
      cloneRecords(cashPool(stake, 3, 6, 'Mixed'), session('7', 0, 600)),
      cloneRecords(withLineUp(sitAndGoPool(3, 6), 'Tough'), session('2', 1, 500)),
      cloneRecords(cashPool(stake, 3, 6, 'Tough'), session('9', 2, 700)),
      cloneRecords(cashPool(stake, 3, 2, 'Mixed'), session('4', 3, 300)),
      cloneRecords(withLineUp(cashPool(stake, 3, 4), 'Custom'), session('5', 4, 200)),
    ];
    const data = trendDataOf(parts);

    // Independent recompute: session size from its largest seats.length, then start, then hand number.
    const all = parts.flatMap((p) => p.records);
    const largest = new Map<string, number>();
    for (const r of all) {
      largest.set(r.sessionId, Math.max(r.seats.length, largest.get(r.sessionId) ?? 0));
    }
    const start = new Map(parts.map((p) => [p.session.sessionId, Date.parse(p.session.startedAt)]));
    const ordered = all
      .filter((r) => referenceSizeOf(largest.get(r.sessionId) as number) === '6-max')
      .sort(
        (a, b) =>
          (start.get(a.sessionId) as number) - (start.get(b.sessionId) as number) ||
          a.handNumber - b.handNumber,
      );

    let fullWindow = 0;
    for (const [gameType] of GAME_TYPE_OPTIONS) {
      for (const [lineUp] of LINE_UP_OPTIONS) {
        const filter: TrendFilter = { tableSize: '6-max', gameType, lineUp };
        const matching = ordered.filter(
          (r) =>
            (gameType === 'all' || r.gameType === gameType) &&
            (lineUp === 'all' || r.lineUp === lineUp),
        );
        expect(matching.every((r) => r.seats.length !== 2)).toBe(true);
        const window = matching.slice(Math.max(0, matching.length - 1000));
        const expected = expectedTiles(sumCounts(window), '6-max');
        const inRange = expected.filter((t) => t.label === 'in range').length;

        const view = filteredStatisticsView(data, filter, 'hands');
        const block = blockOf(view);
        expect(block.hands).toBe(window.length);
        expect(block.inRange).toBe(inRange);
        const html = render(view);
        expect(tilesOf(html)).toEqual(expected);
        expect(countLineOf(html)).toBe(`${inRange} of 5 in range (goal: 4)`);
        if (lineUp === 'Soft') expect(block.hands).toBe(0);
        if (gameType === 'cash' && lineUp === 'all') expect(matching).toHaveLength(1500);
        if (block.hands === 1000) fullWindow++;
      }
    }
    expect(fullWindow).toBeGreaterThan(0);
  });

  it('AC#7 zero hands show five dashes and 0 of 5 in range (goal: 4)', () => {
    const data = trendDataOf([reviewFours('2', 0, 20)]);
    const views: [StatisticsView, string][] = [
      [
        filteredStatisticsView(
          data,
          { tableSize: '6-max', gameType: 'all', lineUp: 'Soft' },
          'hands',
        ),
        '6-max · no hands',
      ],
      [sizeView(data, 'full-ring'), 'Full ring · no hands'],
      [sizeView({ hands: [], sessionStarts: new Map() }, 'full-ring'), 'Full ring · no hands'],
    ];
    for (const [view, basis] of views) {
      const block = blockOf(view);
      expect(block.hands).toBe(0);
      expect(block.inRange).toBe(0);
      const html = render(view);
      const tiles = tilesOf(html);
      expect(tiles).toHaveLength(5);
      for (const tile of tiles) {
        expect(tile).toMatchObject({ value: '—', label: 'not enough data', dataLabel: 'no-data' });
      }
      expect(countLineOf(html)).toBe('0 of 5 in range (goal: 4)');
      expect(basisOf(html)).toBe(basis);
    }
  });
});
