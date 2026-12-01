import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { styleBlock } from '../../src/stats/style-summary';
import type { StyleCounts } from '../../src/stats/style-stats';
import {
  countText,
  totalsLine,
  type StatisticsView,
  type TrendGroup,
  type TrendGrouping,
} from '../../src/stats/trends';
import { groupDigits } from '../../src/table/money';
import { StatisticsScreen } from '../../src/ui/stats/StatisticsScreen';

// TASK-10.19 SPEC-04: Statistics groups every amount and count, BB/100 included, through money.ts.

const COUNTS: StyleCounts = {
  handsDealt: 1000,
  voluntary: 250,
  preflopRaised: 180,
  postflopAggressive: 300,
  postflopCalls: 150,
  sawFlop: 300,
  showdowns: 90,
  showdownsWon: 50,
};

const SESSION: TrendGroup = { kind: 'session', number: 1234, day: '2026-11-12' };

const view = (
  major: StatisticsView['chart'],
  bb100: StatisticsView['bb100'],
  sitAndGo: StatisticsView['sitAndGo'],
): StatisticsView => ({
  hands: 12345,
  sessions: 1234,
  totals: totalsLine(12345, 1234),
  chart: major,
  bb100,
  g2Target: null,
  sitAndGo,
  style: { kind: 'block', block: styleBlock('6-max', COUNTS, 1000) },
});

const HANDS_VIEW = view(
  {
    kind: 'points',
    points: [
      { firstHand: 1001, lastHand: 1500, majorPer100: 4.2 },
      { firstHand: 1501, lastHand: 2000, majorPer100: 3.1 },
    ],
  },
  {
    kind: 'points',
    points: [
      { firstHand: 1001, lastHand: 1500, bb100: 1234.5 },
      { firstHand: 1501, lastHand: 2000, bb100: -1500 },
    ],
  },
  [
    { firstHand: 1001, lastHand: 1500, count: 1234, average: 2.5 },
    { firstHand: 1501, lastHand: 2000, count: 0, average: null },
  ],
);

const SESSION_VIEW = view(
  { kind: 'points', points: [{ firstHand: 1, lastHand: 10, majorPer100: 0, group: SESSION }] },
  { kind: 'points', points: [{ firstHand: 1, lastHand: 10, bb100: 5000, group: SESSION }] },
  undefined,
);

const render = (v: StatisticsView, grouping?: TrendGrouping): string =>
  renderToString(
    <StatisticsScreen view={v} onHome={() => undefined} grouping={grouping} />,
  ).replace(/<!-- -->/g, '');

const titles = (html: string): string[] =>
  [...html.matchAll(/<title>([^<]*)<\/title>/g)].map(([, t]) => t as string);
const ariaLabels = (html: string): string[] =>
  [...html.matchAll(/aria-label="([^"]*)"/g)].map(([, t]) => t as string);
const bb100Label = (html: string): string | undefined =>
  ariaLabels(html).find((l) => l.startsWith('Big bets won per 100 hands'));
const rows = (html: string): string[] =>
  [
    ...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g),
  ].map(([, group, average, count]) => `${group} | ${average} | ${count}`);

/** Visible text, every <title> and every aria-label, without day texts like "12 Nov 2026". */
const readable = (html: string): string =>
  [html.replace(/<[^>]*>/g, ' '), ...titles(html), ...ariaLabels(html)]
    .join(' ')
    .replace(/\b\d{1,2} [A-Z][a-z]{2} \d{4}\b/g, '');

describe('statistics money acceptance', () => {
  it('statistics groups every amount and count', () => {
    const html = render(HANDS_VIEW);
    expect(/<p class="stats-totals">([^<]*)<\/p>/.exec(html)?.[1]).toBe(
      '12,345 hands over 1,234 sessions',
    );
    expect(titles(html)).toEqual([
      'Hands 1,001–1,500: 4.2',
      'Hands 1,501–2,000: 3.1',
      'Cash hands 1,001–1,500: +1,234.5',
      'Cash hands 1,501–2,000: -1,500.0',
    ]);
    expect(bb100Label(html)).toMatch(/: \+1,234\.5, -1,500\.0$/);
    expect(rows(html)).toEqual(['Hands 1,001–1,500 | 2.5 | 1,234', 'Hands 1,501–2,000 | — | 0']);
    expect(/<h3 class="stats-style-basis">([^<]*)<\/h3>/.exec(html)?.[1]).toBe(
      '6-max · last 1,000 hands',
    );
    expect(readable(html)).not.toMatch(/\d{4}/);

    const sessions = render(SESSION_VIEW, 'session');
    expect(titles(sessions)).toEqual([
      'Session 1,234, 12 Nov 2026: 0.0',
      'Session 1,234, 12 Nov 2026: +5,000.0',
    ]);
    expect(readable(sessions)).not.toMatch(/\d{4}/);

    for (const n of [1234, 12345, 1000]) expect(countText(n)).toBe(groupDigits(n));
    expect(totalsLine(12345, 1234)).toBe(
      `${groupDigits(12345)} hands over ${groupDigits(1234)} sessions`,
    );
  });
});
