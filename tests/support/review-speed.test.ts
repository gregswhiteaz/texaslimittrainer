import { expect, it } from 'vitest';
import {
  delayedBots,
  gradeQueueDelays,
  lateReviews,
  reviewLimitMs,
  reviewQuotas,
  reviewReport,
  slowReviews,
  type RequestStamp,
} from './review-speed';

it('slowReviews and lateReviews report a panel over the limit', () => {
  const slow = [...Array<number>(189).fill(20), ...Array<number>(11).fill(1500)];
  expect(slowReviews(slow, 1000)).toEqual(['Review panel: p95 1500.00 ms > 1000 ms']);

  const atLimit = [...Array<number>(190).fill(1000), ...Array<number>(10).fill(5000)];
  expect(slowReviews(atLimit, 1000)).toEqual([]);
  expect(slowReviews(Array<number>(200).fill(20), 1000)).toEqual([]);

  expect(reviewReport(Array<number>(200).fill(28.5), 1000)).toBe(
    'Review panel: p95 28.50 ms over 200 hands (limit 1000 ms)',
  );
  expect(() => slowReviews([], 1000)).toThrow(RangeError);

  expect(lateReviews([20, 1000, 1000.5], 1000)).toEqual([
    'review panel 1000.50 ms > 1000 ms after hand 2',
  ]);
  expect(lateReviews([20, 30], 1000)).toEqual([]);
});

it('delayedBots names bot moves held behind grades', () => {
  const stamp = (id: number, kind: string, postAt: number, replyAt: number | null) => ({
    id,
    kind,
    postAt,
    replyAt,
  });
  const requests: RequestStamp[] = [
    stamp(1, 'grade', 0, 30),
    stamp(2, 'bot', 10, 45),
    stamp(3, 'bot', 50, 60),
    stamp(4, 'recommend', 55, 70),
    stamp(5, 'grade', 100, 600),
    stamp(6, 'bot', 110, 620),
    stamp(7, 'bot', 200, 610),
    stamp(8, 'grade', 700, 1100),
    stamp(9, 'bot', 700, 1110),
  ];
  expect(gradeQueueDelays(requests)).toEqual([
    { id: 2, delayMs: 20 },
    { id: 3, delayMs: 0 },
    { id: 6, delayMs: 490 },
    { id: 7, delayMs: 400 },
    { id: 9, delayMs: 400 },
  ]);
  expect(delayedBots(requests)).toEqual([
    'bot request 6 waited 490.0 ms behind grades (limit 400 ms)',
  ]);

  const noGrades = requests.filter((r) => r.kind !== 'grade');
  expect(gradeQueueDelays(noGrades).every((d) => d.delayMs === 0)).toBe(true);
  expect(delayedBots(noGrades)).toEqual([]);

  const unanswered = [stamp(1, 'grade', 0, null), stamp(2, 'bot', 10, 20)];
  expect(() => gradeQueueDelays(unanswered)).toThrow(new RangeError('grade 1 has no reply'));
});

it('reviewLimitMs and reviewQuotas', () => {
  expect(reviewLimitMs({})).toBe(1000);
  expect(reviewLimitMs()).toBe(1000);
  expect(reviewLimitMs({ REVIEW_PANEL_LIMIT_MS: '1' })).toBe(1);
  for (const bad of ['abc', '0', '-5', '']) {
    expect(() => reviewLimitMs({ REVIEW_PANEL_LIMIT_MS: bad })).toThrow(
      new RangeError(`REVIEW_PANEL_LIMIT_MS must be a positive number of ms, got "${bad}"`),
    );
  }
  expect(reviewQuotas()).toEqual([
    { size: 2, quota: 67 },
    { size: 6, quota: 67 },
    { size: 10, quota: 66 },
  ]);
});
