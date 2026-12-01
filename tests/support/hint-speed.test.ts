import { expect, it } from 'vitest';
import { blockingTasks, hintLimitMs, hintReport, slowHints } from './hint-speed';

it('slowHints reports a p95 over the limit', () => {
  const slow = [...Array<number>(189).fill(30), ...Array<number>(11).fill(1200)];
  expect(slowHints(slow, 1000)).toEqual(['Hint card: p95 1200.00 ms > 1000 ms']);

  const atLimit = [...Array<number>(190).fill(1000), ...Array<number>(10).fill(5000)];
  expect(slowHints(atLimit, 1000)).toEqual([]);
  expect(slowHints(Array<number>(200).fill(30), 1000)).toEqual([]);

  expect(hintReport(Array<number>(200).fill(31.5), 1000)).toBe(
    'Hint card: p95 31.50 ms over 200 hints (limit 1000 ms)',
  );
  expect(() => slowHints([], 1000)).toThrow(RangeError);
});

it('blockingTasks names long tasks inside hint windows', () => {
  const tasks = [
    { start: 500, duration: 101 },
    { start: 520, duration: 100 },
    { start: 0, duration: 300 },
  ];
  const first = { start: 450, end: 700 };
  expect(blockingTasks(tasks, [first])).toEqual(['long task 101.0 ms at 500.0 ms during hint 0']);

  expect(
    blockingTasks([...tasks, { start: 950, duration: 120 }], [first, { start: 900, end: 1000 }]),
  ).toEqual([
    'long task 101.0 ms at 500.0 ms during hint 0',
    'long task 120.0 ms at 950.0 ms during hint 1',
  ]);
  expect(blockingTasks([], [first])).toEqual([]);
});

it('hintLimitMs', () => {
  expect(hintLimitMs({})).toBe(1000);
  expect(hintLimitMs()).toBe(1000);
  expect(hintLimitMs({ HINT_CARD_LIMIT_MS: '1' })).toBe(1);
  for (const bad of ['abc', '0', '-5', '']) {
    expect(() => hintLimitMs({ HINT_CARD_LIMIT_MS: bad })).toThrow(
      new RangeError(`HINT_CARD_LIMIT_MS must be a positive number of ms, got "${bad}"`),
    );
  }
});
