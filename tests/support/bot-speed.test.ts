import { expect, it } from 'vitest';
import { cellQuotas, decisionLimitMs, p95, slowStyles, styleReport } from './bot-speed';

it('slowStyles names each style over the limit with its p95', () => {
  const maniac = [...Array<number>(189).fill(1), ...Array<number>(11).fill(150)];
  const results = [
    { style: 'TAG' as const, timesMs: Array<number>(200).fill(1) },
    { style: 'Maniac' as const, timesMs: maniac },
  ];
  expect(slowStyles(results, 100)).toEqual(['Maniac: p95 150.00 ms > 100 ms']);

  const atLimit = [...Array<number>(190).fill(100), ...Array<number>(10).fill(500)];
  const within = [
    { style: 'TAG' as const, timesMs: Array<number>(200).fill(1) },
    { style: 'Calling station' as const, timesMs: atLimit },
    { style: 'Rock' as const, timesMs: Array<number>(200).fill(99.99) },
  ];
  expect(p95(atLimit)).toBe(100);
  expect(slowStyles(within, 100)).toEqual([]);
});

it('p95 report and quotas', () => {
  const ascending = Array.from({ length: 200 }, (_, k) => k + 1);
  const shuffled = [
    ...ascending.filter((t) => t % 2 === 0),
    ...ascending.filter((t) => t % 2 === 1).reverse(),
  ];
  expect(p95(ascending)).toBe(190);
  expect(p95(shuffled)).toBe(190);
  expect(p95([7])).toBe(7);
  expect(() => p95([])).toThrow(RangeError);
  expect(() => p95([1, Number.NaN, 2])).toThrow(RangeError);
  expect(() => p95([1, Number.POSITIVE_INFINITY])).toThrow(RangeError);

  expect(styleReport('Rock', Array<number>(200).fill(0.5), 100)).toBe(
    'Rock: p95 0.50 ms over 200 decisions (limit 100 ms)',
  );

  const cells = cellQuotas();
  expect(cells.map(({ size, street }) => `${size}/${street}`)).toEqual([
    '2/preflop',
    '2/flop',
    '2/turn',
    '2/river',
    '6/preflop',
    '6/flop',
    '6/turn',
    '6/river',
    '10/preflop',
    '10/flop',
    '10/turn',
    '10/river',
  ]);
  expect(cells.map((cell) => cell.quota)).toEqual([
    ...Array<number>(8).fill(17),
    ...Array<number>(4).fill(16),
  ]);
  expect(cells.reduce((sum, cell) => sum + cell.quota, 0)).toBe(200);
});

it('decisionLimitMs', () => {
  expect(decisionLimitMs({})).toBe(100);
  expect(decisionLimitMs()).toBe(100);
  expect(decisionLimitMs({ BOT_DECISION_LIMIT_MS: '0.01' })).toBe(0.01);
  expect(decisionLimitMs({ BOT_DECISION_LIMIT_MS: '250' })).toBe(250);
  for (const bad of ['abc', '0', '-5', '', 'Infinity']) {
    expect(() => decisionLimitMs({ BOT_DECISION_LIMIT_MS: bad })).toThrow(
      new RangeError(`BOT_DECISION_LIMIT_MS must be a positive number of ms, got "${bad}"`),
    );
  }
});
