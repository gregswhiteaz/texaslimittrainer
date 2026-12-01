import { describe, expect, it } from 'vitest';
import { slotPosition } from '../../src/table/table-view';

/** The 1280 x 720 table ring (`.table-ring`) and the seat size caps in src/ui/styles.css. */
const RING = { width: 832, height: 504 };
/** Bot seat: `max-width: 190px`; 4 lines (17 + 3 x 15 px), 3 x 1 px gaps, 2 x 6 px padding, 2 px to-act border. */
const BOT = { width: 190, height: 81 };
/** User seat: `max-width: 312px`, 104 px tall with hole cards, centred on the ring's bottom edge. */
const USER = { width: 312, height: 104 };
const MARGIN = 8;

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Gap between two rectangles along the axis that separates them most (negative when they overlap). */
function gap(a: Rect, b: Rect): number {
  const dx = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const dy = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(dx, dy);
}

function seatRects(count: number): Rect[] {
  const user: Rect = {
    x: (RING.width - USER.width) / 2,
    y: RING.height - USER.height,
    ...USER,
  };
  const bots = Array.from({ length: count - 1 }, (_, i) => {
    const { left, top } = slotPosition(i + 1, count);
    return {
      x: (RING.width * left) / 100 - BOT.width / 2,
      y: (RING.height * top) / 100 - BOT.height / 2,
      ...BOT,
    };
  });
  return [user, ...bots];
}

describe('seat slots', () => {
  it('keeps seats at their size caps at least 8 px apart at every table size', () => {
    for (let count = 2; count <= 10; count++) {
      const rects = seatRects(count);
      for (const [i, a] of rects.entries()) {
        for (const [j, b] of rects.entries()) {
          if (j > i)
            expect(gap(a, b), `${count} seats: slots ${i} and ${j}`).toBeGreaterThanOrEqual(MARGIN);
        }
      }
    }
  });

  it('keeps the top seat of a 10-player table clear of the header bar', () => {
    const top = slotPosition(5, 10);
    expect(top.left).toBe(50);
    expect((RING.height * top.top) / 100 - BOT.height / 2).toBeGreaterThanOrEqual(MARGIN);
  });

  it('mirrors the crowded tables left to right', () => {
    for (const count of [8, 9, 10]) {
      for (let slot = 1; slot < count; slot++) {
        const a = slotPosition(slot, count);
        const b = slotPosition(count - slot, count);
        expect(a.top).toBe(b.top);
        expect(a.left + b.left).toBeCloseTo(100, 5);
      }
    }
  });
});
