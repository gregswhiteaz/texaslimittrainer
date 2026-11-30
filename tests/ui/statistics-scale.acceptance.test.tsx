import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import {
  BB100_TITLE,
  CHART_TITLE,
  type Bb100Point,
  type StatisticsView,
  type TrendPoint,
} from '../../src/stats/trends';
import { StatisticsScreen } from '../../src/ui/stats/StatisticsScreen';

vi.setConfig({ testTimeout: 60_000 });

// TASK-11.12 SPEC-10 (AC#4): ~150,000 day points draw both charts. Before TASK-11.12 the chart scales spread
// every point into Math.max/min and threw RangeError: Maximum call stack size exceeded.

const N = 150_000;
const DAY_MS = 86_400_000;
const START = Date.UTC(2000, 0, 1);

it('150,000 day points draw both charts without a RangeError', () => {
  const day = (i: number) => ({
    kind: 'day' as const,
    day: new Date(START + i * DAY_MS).toISOString().slice(0, 10),
  });
  const points: TrendPoint[] = Array.from({ length: N }, (_, i) => ({
    firstHand: i + 1,
    lastHand: i + 1,
    majorPer100: (i % 50) / 2,
    group: day(i),
  }));
  const bb100: Bb100Point[] = Array.from({ length: N }, (_, i) => ({
    firstHand: i + 1,
    lastHand: i + 1,
    bb100: (i % 50) / 2 - 12,
    group: day(i),
  }));
  const view: StatisticsView = {
    hands: N,
    sessions: N,
    totals: '150,000 hands over 150,000 sessions',
    chart: { kind: 'points', points },
    bb100: { kind: 'points', points: bb100 },
    g2Target: null,
  };

  let html = '';
  expect(() => {
    html = renderToString(
      <StatisticsScreen view={view} onHome={() => undefined} grouping="day" />,
    ).replace(/<!-- -->/g, '');
  }).not.toThrow();

  expect(html.match(/<circle data-point=""/g)).toHaveLength(N);
  expect(html.match(/<circle data-bb100-point=""/g)).toHaveLength(N);
  const labels = [...html.matchAll(/<svg[^>]*aria-label="([^"]*)"/g)].map((m) => m[1] as string);
  expect(labels).toHaveLength(2);
  expect(labels[0]?.startsWith(CHART_TITLE)).toBe(true);
  expect(labels[1]?.startsWith(BB100_TITLE)).toBe(true);
  const firstCy = Math.round((150 - (0 / 24.5) * 140) * 10) / 10;
  expect(html).toMatch(new RegExp(`<circle data-point="" cx="10" cy="${firstCy}"`));
});
