import { expect, it } from 'vitest';
import {
  slowStatsOpens,
  statsOpenLimitMs,
  statsOpenReport,
  statsScaleLayout,
} from './statistics-speed';

it('slowStatsOpens reports a p95 over the limit', () => {
  const slow = [...Array<number>(189).fill(300), ...Array<number>(11).fill(2500)];
  expect(slowStatsOpens(slow, 2000)).toEqual(['Statistics open: p95 2500.00 ms > 2000 ms']);

  const atLimit = [...Array<number>(190).fill(2000), ...Array<number>(10).fill(9000)];
  expect(slowStatsOpens(atLimit, 2000)).toEqual([]);
  expect(slowStatsOpens(Array<number>(200).fill(300), 2000)).toEqual([]);

  expect(statsOpenReport(Array<number>(200).fill(412.5), 2000)).toBe(
    'Statistics open: p95 412.50 ms over 200 opens (limit 2000 ms)',
  );
  expect(() => slowStatsOpens([], 2000)).toThrow(RangeError);
});

it('statsOpenLimitMs and statsScaleLayout', () => {
  expect(statsOpenLimitMs({})).toBe(2000);
  expect(statsOpenLimitMs()).toBe(2000);
  expect(statsOpenLimitMs({ STATS_OPEN_LIMIT_MS: '1' })).toBe(1);
  for (const bad of ['abc', '0', '-5', '']) {
    expect(() => statsOpenLimitMs({ STATS_OPEN_LIMIT_MS: bad })).toThrow(
      new RangeError(`STATS_OPEN_LIMIT_MS must be a positive number of ms, got "${bad}"`),
    );
  }

  const layout = statsScaleLayout();
  expect(layout).toHaveLength(400);
  expect(layout.reduce((sum, s) => sum + s.hands, 0)).toBe(100_000);
  expect(new Set(layout.map((s) => s.sessionId)).size).toBe(400);
  expect(layout.every((s) => /^[0-9a-f]{32}$/.test(s.sessionId))).toBe(true);
  const at = (players: number) => layout.filter((s) => s.players === players).length;
  expect([at(2), at(6), at(10)]).toEqual([134, 133, 133]);

  const sitAndGos = layout.filter((s) => s.gameType === 'sit-and-go');
  expect(sitAndGos).toHaveLength(100);
  for (const s of sitAndGos) {
    expect(s.finishingPosition).toBeGreaterThanOrEqual(1);
    expect(s.finishingPosition).toBeLessThanOrEqual(s.players);
    expect(s.lineUp).toBeUndefined();
  }
  const cash = layout.filter((s) => s.gameType === 'cash');
  for (const size of [2, 6, 10]) {
    const lineUps = new Set(cash.filter((s) => s.players === size).map((s) => s.lineUp));
    expect(lineUps).toEqual(new Set(['Mixed', 'Tough', 'Soft']));
  }
  expect(cash.every((s) => s.finishingPosition === undefined)).toBe(true);

  expect(layout.filter((s) => !s.ended).map((s) => s.sessionId)).toEqual([
    (layout.at(-1) as { sessionId: string }).sessionId,
  ]);
  const starts = layout.map((s) => s.startedAt.getTime());
  expect(starts.slice(1).every((t, i) => t - (starts[i] as number) === 6 * 3600 * 1000)).toBe(true);
});
