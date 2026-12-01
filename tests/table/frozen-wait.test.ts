import { expect, it } from 'vitest';
import { holdWait, resumeDelay } from '../../src/table/frozen-wait';

// TASK-12.3 SPEC-12: the remaining next-hand / sit-and-go-end wait across a Settings freeze.

it('holds and resumes the remaining wait', () => {
  const running = { handNumber: 4, startedAt: 1000, delayMs: 1500 };
  expect(holdWait(running, 1500)).toEqual({ handNumber: 4, leftMs: 1000 });
  expect(holdWait(running, 2600)).toEqual({ handNumber: 4, leftMs: 0 });
  expect(holdWait(running, 1499.4)).toEqual({ handNumber: 4, leftMs: 1001 });

  const held = { handNumber: 4, leftMs: 1000 };
  expect(resumeDelay(held, 4, 1500)).toBe(1000);
  expect(resumeDelay(held, 5, 1500)).toBe(1500);
  expect(resumeDelay(null, 4, 1500)).toBe(1500);

  expect(holdWait({ handNumber: 4, startedAt: 10_500, delayMs: 1000 }, 10_800)).toEqual({
    handNumber: 4,
    leftMs: 700,
  });
});
