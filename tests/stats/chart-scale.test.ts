import { expect, it } from 'vitest';
import {
  bb100Scale,
  majorScaleMax,
  type Bb100Point,
  type TrendPoint,
} from '../../src/stats/trends';

// TASK-11.12 SPEC-09 (AC#4): the chart scales are loops, so 150,000 points never overflow the call stack.

const major = (values: readonly number[]): TrendPoint[] =>
  values.map((majorPer100, i) => ({ firstHand: i + 1, lastHand: i + 1, majorPer100 }));
const bb100 = (values: readonly number[]): Bb100Point[] =>
  values.map((v, i) => ({ firstHand: i + 1, lastHand: i + 1, bb100: v }));

// The scale expressions StatisticsScreen used before TASK-11.12.
const oldMajor = (points: readonly TrendPoint[], target: number | null): number =>
  Math.max(1, ...points.map((p) => p.majorPer100), target ?? 0);
const oldBb100 = (points: readonly Bb100Point[]) => ({
  hi: Math.max(1, ...points.map((p) => p.bb100)),
  lo: Math.min(-1, ...points.map((p) => p.bb100)),
});

it('scales are computed without spreading points', () => {
  const n = 150_000;
  const majors = major(Array.from({ length: n }, (_, i) => (i % 50) / 2));
  expect(majorScaleMax(majors, 30)).toBe(30);
  expect(majorScaleMax(majors, null)).toBe(24.5);
  const bb = bb100(Array.from({ length: n }, (_, i) => (i % 50) / 2 - 12));
  expect(bb100Scale(bb)).toEqual({ hi: 12.5, lo: -12 });

  // §5 worked examples.
  expect(majorScaleMax(major([0.4]), null)).toBe(1);
  expect(majorScaleMax(major([3.2, 7.5]), 2)).toBe(7.5);
  expect(bb100Scale(bb100([-3.5, 0.5]))).toEqual({ hi: 1, lo: -3.5 });
  expect(majorScaleMax([], null)).toBe(1);
  expect(bb100Scale([])).toEqual({ hi: 1, lo: -1 });

  // 1,000 random small lists from a fixed-seed LCG equal the old spread expressions.
  let seed = 20261130;
  const next = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let k = 0; k < 1000; k++) {
    const values = Array.from(
      { length: 1 + Math.floor(next() * 20) },
      () => Math.round((next() * 60 - 30) * 10) / 10,
    );
    const target = next() < 0.5 ? null : Math.round(next() * 300) / 10;
    const positive = values.map(Math.abs);
    expect(majorScaleMax(major(positive), target)).toBe(oldMajor(major(positive), target));
    expect(bb100Scale(bb100(values))).toEqual(oldBb100(bb100(values)));
  }
});
