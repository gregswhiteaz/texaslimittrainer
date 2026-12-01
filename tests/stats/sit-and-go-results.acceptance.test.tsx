import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  GROUPING_OPTIONS,
  SNG_TITLE,
  filteredStatisticsView,
  groupLabel,
  statisticsView,
  trendHand,
  type StatisticsView,
  type TrendData,
  type TrendGrouping,
  type TrendHand,
} from '../../src/stats/trends';
import type { HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import type { SessionRecord } from '../../src/table/session-record';
import { StatisticsScreen } from '../../src/ui/stats/StatisticsScreen';
import {
  cashPool,
  cloneRecords,
  cloneSitAndGo,
  shuffled,
  sitAndGoPool,
  type StatSession,
} from '../support/stat-records';
import { pinTimeZone } from '../support/time-zone';

pinTimeZone('Pacific/Kiritimati');

vi.setConfig({ testTimeout: 30_000 });

// TASK-11.9: the Sit-and-go results card (AC#1–AC#4) at module and renderToString level.

const CASH = cashPool(CASH_STAKES[0] as Stake, 3);
const SNG = sitAndGoPool(3);
const GROUPINGS = GROUPING_OPTIONS.map(([id]) => id);

interface Layout {
  readonly id: string;
  readonly hands: number;
  /** Absent: a cash session; null: a paused sit-and-go; else its finishing position. */
  readonly finish?: number | null;
}

/** Sessions started an hour apart in the order given, as shuffled TrendData. */
function seeded(layout: readonly Layout[]): TrendData {
  const records: HandRecord[] = [];
  const sessions: SessionRecord[] = [];
  layout.forEach(({ id, hands, finish }, i) => {
    const session: StatSession = {
      sessionId: id.repeat(32),
      startedAt: new Date(Date.UTC(2026, 10, 12, i)),
      hands,
      ended: finish !== null,
    };
    const cloned =
      finish === undefined
        ? cloneRecords(CASH, session)
        : cloneSitAndGo(SNG, session, finish ?? undefined);
    records.push(...cloned.records);
    sessions.push(cloned.session);
  });
  const finishes = new Map<string, number>();
  for (const s of sessions) {
    if (s.finishingPosition !== undefined) finishes.set(s.sessionId, s.finishingPosition);
  }
  return {
    hands: shuffled(records.map(trendHand)),
    sessionStarts: new Map(sessions.map((s) => [s.sessionId, s.startedAt])),
    finishes,
  };
}

/** 1,200 hands: 500 cash, sit-and-gos ending at 620, 840 and 1,000 (2, 4, 2), one at 1,150 (1), 50 cash. */
const SPEC01 = seeded([
  { id: '1', hands: 500 },
  { id: 'a', hands: 120, finish: 2 },
  { id: 'b', hands: 220, finish: 4 },
  { id: 'c', hands: 160, finish: 2 },
  { id: 'd', hands: 150, finish: 1 },
  { id: '2', hands: 50 },
]);

/** Markup with React's text separators removed. */
const render = (view: StatisticsView, grouping?: TrendGrouping): string =>
  renderToString(
    <StatisticsScreen view={view} onHome={() => undefined} grouping={grouping} />,
  ).replace(/<!-- -->/g, '');

/** The Sit-and-go card's rows as 'group | average | count'. */
const rows = (html: string): string[] => {
  const card = html.slice(html.indexOf('aria-labelledby="stats-sng-title"'));
  return [
    ...card.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g),
  ].map((m) => `${m[1]} | ${m[2]} | ${m[3]}`);
};

let clock = 0;
/** A synthetic hand completed `minutes` after 2026-11-12 09:00Z (23:00 local in Kiritimati, UTC+14). */
const hand = (sessionId: string, minutes: number, extra: Partial<TrendHand> = {}): TrendHand => ({
  sessionId,
  handNumber: ++clock,
  completedAt: new Date(Date.UTC(2026, 10, 12, 9, minutes)).toISOString(),
  unhintedMajors: 0,
  ...extra,
});
const sng = (sessionId: string, count: number, minutes: number, extra?: Partial<TrendHand>) =>
  Array.from({ length: count }, (_, i) => hand(sessionId, minutes + i, extra));
const cash = (sessionId: string, count: number, minutes: number) =>
  sng(sessionId, count, minutes, { cash: { net: 1, bigBet: 2 } });

const data = (hands: readonly TrendHand[], finishes: [string, number][] = []): TrendData => ({
  hands,
  sessionStarts: new Map(),
  finishes: new Map(finishes),
});

/** §5 invariant: rows align with the Major points and count at most every finish. */
function expectAligned(view: StatisticsView, finishes: number): void {
  if (view.chart.kind !== 'points' || view.sitAndGo === undefined) throw new Error('no rows');
  expect(
    view.sitAndGo.map(({ firstHand, lastHand, group }) => ({ firstHand, lastHand, group })),
  ).toEqual(
    view.chart.points.map(({ firstHand, lastHand, group }) => ({ firstHand, lastHand, group })),
  );
  expect(view.sitAndGo.reduce((s, r) => s + r.count, 0)).toBeLessThanOrEqual(finishes);
}

describe('sit-and-go results acceptance', () => {
  it('AC#1 per-500 group shows 2.7 over 3 sit-and-gos', () => {
    const view = statisticsView(SPEC01);
    expect(view.sitAndGo).toEqual([
      { firstHand: 1, lastHand: 500, count: 0, average: null },
      { firstHand: 501, lastHand: 1000, count: 3, average: 2.7 },
    ]);
    const html = render(view);
    expect(html).toContain(`<h2 id="stats-sng-title">${SNG_TITLE}</h2>`);
    expect(html).toContain('<th scope="col">Group</th>');
    expect(html).toContain('<th scope="col">Average finish</th>');
    expect(html).toContain('<th scope="col">Sit-and-gos</th>');
    expect(rows(html)).toEqual(['Hands 1–500 | — | 0', 'Hands 501–1,000 | 2.7 | 3']);
    expect(html).toContain('Lower is better. 1.0 means you won every sit-and-go.');
  });

  it('AC#2 per-session group shows 3.0 over 1 sit-and-go', () => {
    const input = seeded([
      { id: '3', hands: 30 },
      { id: 'e', hands: 40, finish: 3 },
    ]);
    const view = statisticsView(input, input, 'session');
    if (view.chart.kind !== 'points') throw new Error('no points');
    const day = '2026-11-12';
    expect(view.sitAndGo).toEqual([
      {
        firstHand: 1,
        lastHand: 30,
        group: { kind: 'session', number: 1, day },
        count: 0,
        average: null,
      },
      {
        firstHand: 31,
        lastHand: 70,
        group: { kind: 'session', number: 2, day },
        count: 1,
        average: 3,
      },
    ]);
    expectAligned(view, 1);
    expect(rows(render(view, 'session'))).toEqual([
      'Session 1, 12 Nov 2026 | — | 0',
      'Session 2, 12 Nov 2026 | 3.0 | 1',
    ]);
  });

  it('AC#3 Cash filter shows no sit-and-go results', () => {
    for (const grouping of GROUPINGS) {
      const view = filteredStatisticsView(SPEC01, { tableSize: 'all', gameType: 'cash' }, grouping);
      expect('sitAndGo' in view).toBe(false);
      const html = render(view, grouping);
      expect(html).not.toContain(SNG_TITLE);
      expect(html).not.toContain('Average finish');
      expect(html).not.toContain('Sit-and-gos');
      const sngView = filteredStatisticsView(
        SPEC01,
        { tableSize: 'all', gameType: 'sit-and-go' },
        grouping,
      );
      expect(sngView.sitAndGo).toBeDefined();
      expect(render(sngView, grouping)).toContain(SNG_TITLE);
    }
  });

  it('sit-and-go rows follow the day grouping, filters and edge rules', () => {
    // (a) A sit-and-go from 23:58 to 00:02 local counts on the day of its last hand.
    const midnight = data(sng('m', 5, 58), [['m', 2]]);
    const day = statisticsView(midnight, midnight, 'day');
    expect(day.sitAndGo).toEqual([
      {
        firstHand: 1,
        lastHand: 2,
        group: { kind: 'day', day: '2026-11-12' },
        count: 0,
        average: null,
      },
      {
        firstHand: 3,
        lastHand: 5,
        group: { kind: 'day', day: '2026-11-13' },
        count: 1,
        average: 2,
      },
    ]);
    expectAligned(day, 1);

    // (b) A paused sit-and-go counts 0; (c) a finish without hands is never counted.
    const mixed = data(
      [...cash('c', 3, 0), ...sng('p', 3, 10), ...sng('f', 3, 20)],
      [
        ['f', 5],
        ['gone', 1],
      ],
    );
    for (const grouping of ['session', 'day'] as const) {
      const view = statisticsView(mixed, mixed, grouping);
      expectAligned(view, 2);
      expect(view.sitAndGo?.reduce((s, r) => s + r.count, 0)).toBe(1);
    }
    expect(statisticsView(mixed, mixed, 'session').sitAndGo?.map((r) => r.count)).toEqual([
      0, 0, 1,
    ]);

    // (d) Under heads-up, a 6-max sit-and-go's finish is not counted.
    const sizes = data(
      [...sng('6', 3, 0, { dealtIn: 6 }), ...sng('2', 3, 10, { dealtIn: 2 })],
      [
        ['6', 4],
        ['2', 1],
      ],
    );
    const headsUp = filteredStatisticsView(
      sizes,
      { tableSize: 'heads-up', gameType: 'all' },
      'session',
    );
    expect(headsUp.sitAndGo).toEqual([
      { firstHand: 1, lastHand: 3, group: expect.anything(), count: 1, average: 1 },
    ]);
    expectAligned(headsUp, 2);

    // (e) 1–499 hands per 500, and 0 hands under any grouping, give no key; (f) nor do cash hands only.
    expect('sitAndGo' in statisticsView(data(sng('s', 499, 0), [['s', 1]]))).toBe(false);
    expect('sitAndGo' in statisticsView(data(sng('s', 500, 0), [['s', 1]]))).toBe(true);
    for (const grouping of GROUPINGS) {
      const empty = data([], [['s', 1]]);
      expect('sitAndGo' in statisticsView(empty, empty, grouping)).toBe(false);
      const cashOnly = data(cash('k', 500, 0));
      expect('sitAndGo' in statisticsView(cashOnly, cashOnly, grouping)).toBe(false);
    }

    // (g) The invariant holds on SPEC-01's data under every grouping and game type.
    for (const grouping of GROUPINGS) {
      for (const gameType of ['all', 'sit-and-go'] as const) {
        expectAligned(filteredStatisticsView(SPEC01, { tableSize: 'all', gameType }, grouping), 4);
      }
    }
  });

  it('group labels and average rounding', () => {
    expect(groupLabel({ firstHand: 501, lastHand: 1000 })).toBe('Hands 501–1,000');
    expect(
      groupLabel({
        firstHand: 1,
        lastHand: 9,
        group: { kind: 'session', number: 2, day: '2026-11-12' },
      }),
    ).toBe('Session 2, 12 Nov 2026');
    expect(
      groupLabel({ firstHand: 1, lastHand: 9, group: { kind: 'day', day: '2026-11-12' } }),
    ).toBe('12 Nov 2026');
    const cases: [number[], number][] = [
      [[1, 2], 1.5],
      [[1, 1, 2], 1.3],
      [[2, 2, 3], 2.3],
      [[1, 2, 2, 2, 2, 2, 2, 2], 1.9],
    ];
    for (const [positions, average] of cases) {
      const ids = positions.map((_, i) => `s${i}`);
      const input = data(
        ids.map((id, i) => hand(id, i)),
        ids.map((id, i) => [id, positions[i] as number]),
      );
      const view = statisticsView(input, input, 'day');
      expect(view.sitAndGo).toEqual([
        expect.objectContaining({ count: positions.length, average }),
      ]);
    }
  });
});
