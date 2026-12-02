import { expect, it } from 'vitest';
import { LAUNCH_LIMIT_MS, LAUNCH_SAMPLES, launchReport, slowLaunches } from './launch-speed';

/** 200 times whose 190th smallest (the nearest-rank p95) is `at`. */
const timesWithP95 = (at: number): number[] => [
  ...Array<number>(189).fill(at / 2),
  at,
  ...Array<number>(10).fill(at * 10),
];

it('launchReport prints the p95 over the launches and the limit', () => {
  expect(LAUNCH_LIMIT_MS).toBe(3000);
  expect(LAUNCH_SAMPLES).toBe(200);
  expect(launchReport('chromium, empty store', timesWithP95(84), 3000)).toBe(
    'Repeat launch (chromium, empty store): p95 84.00 ms over 200 launches (limit 3000 ms)',
  );
});

it('slowLaunches passes a p95 at the limit and reports one over it', () => {
  expect(slowLaunches('chromium, empty store', timesWithP95(84), 3000)).toEqual([]);
  expect(slowLaunches('webkit, 100,000 hands', timesWithP95(3000), 3000)).toEqual([]);
  expect(slowLaunches('webkit, 100,000 hands', timesWithP95(3000.5), 3000)).toEqual([
    'Repeat launch (webkit, 100,000 hands): p95 3000.50 ms > 3000 ms',
  ]);
});

it('both helpers throw RangeError for an empty or non-finite list', () => {
  for (const bad of [[], [12, Number.NaN, 30]]) {
    expect(() => launchReport('chromium, empty store', bad, 3000)).toThrow(RangeError);
    expect(() => slowLaunches('chromium, empty store', bad, 3000)).toThrow(RangeError);
  }
});
