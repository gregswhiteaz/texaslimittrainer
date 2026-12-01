import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ReferenceSize } from '../../src/advice/preflop-chart';
import { HEALTHY_RANGES, STYLE_STAT_KEYS } from '../../src/stats/healthy-ranges';
import { STYLE_TITLE, styleCountText, type StyleBlock } from '../../src/stats/style-summary';
import {
  ALL_TRENDS,
  filteredStatisticsView,
  trendHand,
  type StatisticsView,
  type TrendData,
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
  statRecords,
  type StatSession,
} from '../support/stat-records';
import { expectedTiles, inRangeOf, sumCounts, tilesIn, type Tile } from '../support/style-expect';

vi.setConfig({ testTimeout: 30_000 });

// TASK-11.10: under Table size All, one style block per reference size played (AC#1–AC#3), at module and
// renderToString level.

const STAKE = CASH_STAKES[1] as Stake;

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

const forcedFolds = (id: string, hour: number, hands: number): Part => {
  const s = session(id, hour, hands);
  return cloneRecords([forcedFoldRecord(s.sessionId, 1, s.startedAt)], s);
};

/** REVIEW_FOUR clones (6 seats): the user raises preflop. */
const reviewFours = (id: string, hour: number, hands: number): Part => {
  const { records, sessions } = statRecords([session(id, hour, hands)], () => ({
    grade: 'correct',
    hinted: false,
  }));
  return { records, session: sessions[0] as SessionRecord };
};

/** Cash hands with `players` seated, where the user checks or calls (PFR 0). */
const cash = (id: string, hour: number, hands: number, players: number): Part =>
  cloneRecords(cashPool(STAKE, 3, players), session(id, hour, hands));

const trendDataOf = (parts: readonly Part[]): TrendData => ({
  hands: shuffled(parts.flatMap((p) => p.records).map((r) => trendHand(parseHandRecord(r)))),
  sessionStarts: new Map(parts.map((p) => [p.session.sessionId, p.session.startedAt])),
});

const render = (view: StatisticsView): string =>
  renderToString(<StatisticsScreen view={view} onHome={() => undefined} />).replace(
    /<!-- -->/g,
    '',
  );

interface RenderedBlock {
  readonly reference: string;
  readonly basis: string | undefined;
  readonly tiles: Tile[];
  readonly count: string | undefined;
}

/** The style section's blocks in document order. */
function renderedBlocks(view: StatisticsView): RenderedBlock[] {
  const html = render(view);
  const at = html.indexOf('<section class="panel stats-chart stats-style"');
  expect(at).toBeGreaterThan(-1);
  const section = html.slice(at);
  expect(section).toContain(`<h2 id="stats-style-title">${STYLE_TITLE}</h2>`);
  expect(section).not.toContain('stats-style-note');
  for (const forbidden of ['<svg', '<tr', 'aria-busy', 'stats-message', 'stats-goal']) {
    expect(section).not.toContain(forbidden);
  }
  return [
    ...section.matchAll(/<div class="stats-style-block" data-reference="([^"]*)">(.*?)<\/div>/gs),
  ].map(([, reference, body]) => ({
    reference: reference as string,
    basis: /<h3 class="stats-style-basis">([^<]*)<\/h3>/.exec(body as string)?.[1],
    tiles: tilesIn(body as string),
    count: /<p class="stats-style-count">([^<]*)<\/p>/.exec(body as string)?.[1],
  }));
}

const blocksOf = (view: StatisticsView): readonly StyleBlock[] => {
  expect(view.style?.kind).toBe('blocks');
  if (view.style?.kind !== 'blocks') throw new Error('no blocks');
  return view.style.blocks;
};

const allView = (data: TrendData): StatisticsView =>
  filteredStatisticsView(data, ALL_TRENDS, 'hands');

const sizeView = (data: TrendData, tableSize: ReferenceSize): StatisticsView =>
  filteredStatisticsView(data, { tableSize, gameType: 'all', lineUp: 'all' }, 'hands');

/** The rendered block equals the tiles recomputed from `records` at `reference`, with its own count line. */
function expectBlock(
  block: RenderedBlock | undefined,
  reference: ReferenceSize,
  basis: string,
  records: readonly HandRecord[],
): void {
  const tiles = expectedTiles(sumCounts(records), reference);
  expect(block?.reference).toBe(reference);
  expect(block?.basis).toBe(basis);
  expect(block?.tiles).toEqual(tiles);
  expect(block?.count).toBe(`${inRangeOf(tiles)} of 5 in range (goal: 4)`);
  expect(block?.count).toBe(styleCountText(inRangeOf(tiles)));
}

const rangesOf = (reference: ReferenceSize): string[] =>
  STYLE_STAT_KEYS.map((key) => {
    const range = HEALTHY_RANGES[reference][key];
    return `healthy ${range.low}–${range.high}%`;
  });

const pfrOf = (block: RenderedBlock | undefined): string | undefined =>
  block?.tiles.find((t) => t.stat === 'pfr')?.value;

describe('style stats per table size under All', () => {
  it('AC#1 All shows a block per size played with its own ranges and count, and no block for a size not played', () => {
    const fullRing = cash('9', 0, 150, 10);
    const sixMax = reviewFours('2', 1, 300);
    const data = trendDataOf([fullRing, sixMax]);
    const view = allView(data);
    expect(blocksOf(view).map((b) => b.reference)).toEqual(['6-max', 'full-ring']);

    const blocks = renderedBlocks(view);
    expect(blocks.map((b) => b.reference)).toEqual(['6-max', 'full-ring']);
    expect(blocks.some((b) => b.basis?.startsWith('Heads-up'))).toBe(false);
    expectBlock(blocks[0], '6-max', '6-max · last 300 hands', sixMax.records);
    expectBlock(blocks[1], 'full-ring', 'Full ring · last 150 hands', fullRing.records);
    const sixRanges = blocks[0]?.tiles.map((t) => t.range);
    const ringRanges = blocks[1]?.tiles.map((t) => t.range);
    expect(sixRanges).toEqual(rangesOf('6-max'));
    expect(ringRanges).toEqual(rangesOf('full-ring'));
    expect(sixRanges).not.toEqual(ringRanges);

    const headsUp = cash('4', 2, 100, 2);
    const withHeadsUp = renderedBlocks(allView(trendDataOf([fullRing, sixMax, headsUp])));
    expect(withHeadsUp.map((b) => b.reference)).toEqual(['heads-up', '6-max', 'full-ring']);
    expectBlock(withHeadsUp[0], 'heads-up', 'Heads-up · last 100 hands', headsUp.records);
    expect(withHeadsUp[0]?.tiles.map((t) => t.range)).toEqual(rangesOf('heads-up'));
  });

  it('AC#2 the 6-max block uses its most recent 1,000 hands and the full-ring block all 200', () => {
    const early = forcedFolds('7', 0, 2000);
    const fullRing = cash('9', 1, 200, 10);
    const recent = reviewFours('2', 2, 1000);
    const data = trendDataOf([early, fullRing, recent]);
    const view = allView(data);
    expect(blocksOf(view).map((b) => [b.reference, b.hands])).toEqual([
      ['6-max', 1000],
      ['full-ring', 200],
    ]);

    const blocks = renderedBlocks(view);
    expect(blocks).toHaveLength(2);
    expectBlock(blocks[0], '6-max', '6-max · last 1,000 hands', recent.records);
    expectBlock(blocks[1], 'full-ring', 'Full ring · last 200 hands', fullRing.records);
    const allSixMax = expectedTiles(sumCounts([...early.records, ...recent.records]), '6-max');
    expect(pfrOf(blocks[0])).not.toBe(allSixMax.find((t) => t.stat === 'pfr')?.value);

    for (const [i, size] of [[0, '6-max'] as const, [1, 'full-ring'] as const]) {
      const single = renderedBlocks(sizeView(data, size));
      expect(single).toHaveLength(1);
      expect(blocks[i]).toEqual(single[0]);
    }
  });

  it('AC#3 4-player and 6-player hands count in the single 6-max block', () => {
    const four = cash('5', 0, 120, 4);
    const six = reviewFours('2', 1, 180);
    const view = allView(trendDataOf([four, six]));
    const [block] = blocksOf(view);
    expect(blocksOf(view)).toHaveLength(1);
    expect(block?.reference).toBe('6-max');

    const blocks = renderedBlocks(view);
    expect(blocks.map((b) => b.reference)).toEqual(['6-max']);
    expectBlock(blocks[0], '6-max', '6-max · last 300 hands', [...four.records, ...six.records]);
    const pfr = pfrOf(blocks[0]);
    expect(pfr).toBe('60.0%');
    const pfrOver = (records: readonly HandRecord[]) =>
      expectedTiles(sumCounts(records), '6-max').find((t) => t.stat === 'pfr')?.value;
    expect(pfr).not.toBe(pfrOver(four.records));
    expect(pfr).not.toBe(pfrOver(six.records));
  });
});
