import { describe, expect, it } from 'vitest';
import { LATTICE, latticePath, latticeSegments, type Segment } from '../../src/ui/cards/card-art';

const TOLERANCE = 0.01;

const key = (x: number, y: number): string => `${x.toFixed(2)},${y.toFixed(2)}`;

/** Order-free key of a segment's two endpoints. */
const segmentKey = ({ x1, y1, x2, y2 }: Segment): string =>
  [key(x1, y1), key(x2, y2)].sort().join(' ');

function mirrored(segments: Segment[], axis: 'x' | 'y'): string[] {
  return segments
    .map(({ x1, y1, x2, y2 }) =>
      axis === 'x' ? { x1: 60 - x1, y1, x2: 60 - x2, y2 } : { x1, y1: 84 - y1, x2, y2: 84 - y2 },
    )
    .map(segmentKey)
    .sort();
}

/** x where the segment crosses y, or undefined when it doesn't. */
function xAt(segment: Segment, y: number): number | undefined {
  const { x1, y1, x2, y2 } = segment;
  if (y < Math.min(y1, y2) - TOLERANCE || y > Math.max(y1, y2) + TOLERANCE) return undefined;
  return x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
}

/** Counting rule (spec §5): distinct x where a "/" and a "\" segment meet on y = 42, minus one. */
function diamondsAcross(segments: Segment[]): number {
  const crossings = (rising: boolean): Set<string> =>
    new Set(
      segments
        .filter((s) => (s.y2 - s.y1) / (s.x2 - s.x1) > 0 === rising)
        .map((s) => xAt(s, 42))
        .filter((x): x is number => x !== undefined)
        .map((x) => x.toFixed(2)),
    );
  const slash = crossings(true);
  const backslash = crossings(false);
  return [...slash].filter((x) => backslash.has(x)).length - 1;
}

describe('lattice geometry', () => {
  it('lattice segments are clipped, symmetric and counted', () => {
    expect(LATTICE).toEqual({ columns: 10, rows: 10 });

    const segments = latticeSegments(10, 10);
    expect(segments).toHaveLength(38);
    for (const { x1, y1, x2, y2 } of segments) {
      expect(Math.hypot(x2 - x1, y2 - y1)).toBeGreaterThan(TOLERANCE);
      for (const x of [x1, x2]) {
        expect(x).toBeGreaterThanOrEqual(4 - TOLERANCE);
        expect(x).toBeLessThanOrEqual(56 + TOLERANCE);
      }
      for (const y of [y1, y2]) {
        expect(y).toBeGreaterThanOrEqual(4 - TOLERANCE);
        expect(y).toBeLessThanOrEqual(80 + TOLERANCE);
      }
    }

    for (const [size, across] of [
      [10, 10],
      [8, 8],
      [12, 12],
    ] as const) {
      const set = latticeSegments(size, size);
      const original = set.map(segmentKey).sort();
      expect(mirrored(set, 'x')).toEqual(original);
      expect(mirrored(set, 'y')).toEqual(original);
      expect(diamondsAcross(set)).toBe(across);
    }

    expect(() => latticeSegments(0, 10)).toThrow(RangeError);
    expect(() => latticeSegments(10, 2.5)).toThrow(RangeError);

    const path = latticePath(10, 10);
    expect(path.startsWith('M')).toBe(true);
    const numbers = path.match(/-?\d+(\.\d+)?/g) ?? [];
    expect(numbers).toHaveLength(38 * 4);
    for (const n of numbers) expect(n).toMatch(/^-?\d+(\.\d{1,2})?$/);
  });

  it('every line runs at the diamond slope, one family each way', () => {
    const segments = latticeSegments(10, 10);
    const slopes = segments.map((s) => (s.y2 - s.y1) / (s.x2 - s.x1));
    for (const slope of slopes) expect(Math.abs(Math.abs(slope) - 7.6 / 5.2)).toBeLessThan(1e-9);
    expect(slopes.filter((s) => s > 0)).toHaveLength(19);
    expect(slopes.filter((s) => s < 0)).toHaveLength(19);
  });
});
