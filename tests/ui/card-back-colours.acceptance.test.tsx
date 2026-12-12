import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TableState } from '../../src/table/session';
import { DEFAULT_SETTINGS } from '../../src/table/settings';
import { BACK_BORDER, LATTICE_COLOURS, type LatticeBack } from '../../src/ui/cards/card-art';
import { CardBack, CardBackContext } from '../../src/ui/cards/PlayingCard';
import { cardBackOf } from '../../src/ui/settings/SettingsScreen';
import { TableView } from '../../src/ui/table/Table';
import { contrastRatio } from '../support/contrast';
import { FLOP_BET, PREFLOP, TEN_SEAT_FLOP } from '../support/table-scenarios';

// TASK-14.5 (SPEC-01 to SPEC-05): Green and Red reuse the Blue lattice; only the colours change.

const noop = (): void => undefined;
const TOLERANCE = 0.01;
const COLOURS = ['green', 'red'] as const;
const SIZES = ['standard', 'small'] as const;
const APPROVED = {
  green: { field: '#14532D', line: '#86C99A' },
  red: { field: '#9E1B24', line: '#EE9AA0' },
} as const;

const renderWith = (back: LatticeBack, table: TableState): string =>
  renderToStaticMarkup(
    <CardBackContext.Provider value={cardBackOf({ ...DEFAULT_SETTINGS, cardBack: back })}>
      <TableView table={table} onAct={noop} onLeave={noop} />
    </CardBackContext.Provider>,
  );

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

const num = (tag: string, name: string): number => Number(attr(tag, name) ?? NaN);

/** Every face-down card's full `<svg>…</svg>` markup. */
const backs = (markup: string): string[] =>
  markup.match(/<svg[^>]*data-card="back"[^>]*>.*?<\/svg>/gs) ?? [];

function partTag(markup: string, part: string): string {
  const tag = new RegExp(`<\\w+[^>]*\\sdata-part="${part}"[^>]*>`).exec(markup)?.[0];
  if (tag === undefined) throw new Error(`No data-part="${part}" in ${markup.slice(0, 120)}`);
  return tag;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Parses `M x y L x y` pairs from the lattice path's `d`. */
function latticeOf(markup: string): Segment[] {
  const d = attr(partTag(markup, 'lattice'), 'd') ?? '';
  return [...d.matchAll(/M\s*([\d.-]+)\s+([\d.-]+)\s*L\s*([\d.-]+)\s+([\d.-]+)/g)].map(
    ([, x1, y1, x2, y2]) => ({ x1: Number(x1), y1: Number(y1), x2: Number(x2), y2: Number(y2) }),
  );
}

function diamondsAcross(segments: Segment[], y = 42): number {
  const crossings = (rising: boolean): Set<string> =>
    new Set(
      segments
        .filter((s) => (s.y2 - s.y1) / (s.x2 - s.x1) > 0 === rising)
        .filter(
          (s) => y >= Math.min(s.y1, s.y2) - TOLERANCE && y <= Math.max(s.y1, s.y2) + TOLERANCE,
        )
        .map((s) => (s.x1 + ((y - s.y1) * (s.x2 - s.x1)) / (s.y2 - s.y1)).toFixed(2)),
    );
  const slash = crossings(true);
  const backslash = crossings(false);
  return [...slash].filter((x) => backslash.has(x)).length - 1;
}

const segmentKey = ({ x1, y1, x2, y2 }: Segment): string =>
  [`${x1.toFixed(2)},${y1.toFixed(2)}`, `${x2.toFixed(2)},${y2.toFixed(2)}`].sort().join(' ');

/** WCAG relative luminance of `#RRGGBB`. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('Green and Red card back acceptance', () => {
  it('green and red backs are white-bordered lattices on every face-down card', () => {
    for (const colour of COLOURS) {
      const { field: fieldFill, line } = LATTICE_COLOURS[colour];
      expect({ field: fieldFill, line }).toEqual(APPROVED[colour]);
      expect(luminance(line)).toBeGreaterThan(luminance(fieldFill));
      for (const scene of [PREFLOP, FLOP_BET, TEN_SEAT_FLOP]) {
        const markup = renderWith(colour, scene);
        expect(markup).not.toContain('data-part="logo"');
        expect(markup).not.toContain('<image');
        const found = backs(markup);
        expect(found.length).toBeGreaterThanOrEqual(1);
        for (const back of found) {
          expect(attr(back, 'data-back')).toBe(colour);

          const border = partTag(back, 'border');
          expect(border.startsWith('<rect')).toBe(true);
          expect(num(border, 'x') || 0).toBe(0);
          expect(num(border, 'y') || 0).toBe(0);
          expect(num(border, 'width')).toBe(60);
          expect(num(border, 'height')).toBe(84);
          expect(attr(border, 'fill')).toBe('#FFFFFF');

          const field = partTag(back, 'field');
          expect(field.startsWith('<rect')).toBe(true);
          expect(['x', 'y', 'width', 'height'].map((n) => num(field, n))).toEqual([4, 4, 52, 76]);
          expect(attr(field, 'fill')).toBe(fieldFill);

          const lattice = partTag(back, 'lattice');
          expect(lattice.startsWith('<path')).toBe(true);
          expect(attr(lattice, 'stroke')).toBe(line);
        }
      }
    }
  });

  it('blue green and red share one lattice and differ only in colour', () => {
    const all = ['blue', ...COLOURS] as const;
    for (const size of SIZES) {
      const normalised = all.map((colour) => {
        const markup = renderToStaticMarkup(<CardBack size={size} back={colour} />);
        const { field, line } = LATTICE_COLOURS[colour];
        expect(markup).toContain(`data-back="${colour}"`);
        expect(markup).toContain(`fill="${field}"`);
        expect(markup).toContain(`stroke="${line}"`);

        const segments = latticeOf(markup);
        expect(segments.length).toBeGreaterThan(0);
        const across = diamondsAcross(segments);
        expect(across).toBeGreaterThanOrEqual(8);
        expect(across).toBeLessThanOrEqual(12);
        expect(across).toBe(10);
        for (const { x1, y1, x2, y2 } of segments) {
          for (const x of [x1, x2]) {
            expect(x).toBeGreaterThanOrEqual(4 - TOLERANCE);
            expect(x).toBeLessThanOrEqual(56 + TOLERANCE);
          }
          for (const y of [y1, y2]) {
            expect(y).toBeGreaterThanOrEqual(4 - TOLERANCE);
            expect(y).toBeLessThanOrEqual(80 + TOLERANCE);
          }
        }

        return markup
          .replace(`data-back="${colour}"`, 'data-back="BACK"')
          .replaceAll(`"${field}"`, '"FIELD"')
          .replaceAll(`"${line}"`, '"LINE"');
      });
      expect(normalised[1]).toBe(normalised[0]);
      expect(normalised[2]).toBe(normalised[0]);
    }

    const fields = all.map((colour) => LATTICE_COLOURS[colour].field);
    const lines = all.map((colour) => LATTICE_COLOURS[colour].line);
    expect(new Set(fields).size).toBe(3);
    expect(new Set(lines).size).toBe(3);
  });

  it('green and red backs are mirror symmetric', () => {
    for (const colour of COLOURS) {
      const markup = renderToStaticMarkup(<CardBack back={colour} />);
      const segments = latticeOf(markup);
      expect(segments.length).toBeGreaterThan(0);
      const original = segments.map(segmentKey).sort();
      const flipX = segments
        .map((s) => ({ x1: 60 - s.x1, y1: s.y1, x2: 60 - s.x2, y2: s.y2 }))
        .map(segmentKey)
        .sort();
      const flipY = segments
        .map((s) => ({ x1: s.x1, y1: 84 - s.y1, x2: s.x2, y2: 84 - s.y2 }))
        .map(segmentKey)
        .sort();
      expect(flipX).toEqual(original);
      expect(flipY).toEqual(original);

      for (const part of ['border', 'field']) {
        const rect = partTag(markup, part);
        const x = num(rect, 'x') || 0;
        const y = num(rect, 'y') || 0;
        expect(x + num(rect, 'width') / 2).toBeCloseTo(30, 2);
        expect(y + num(rect, 'height') / 2).toBeCloseTo(42, 2);
      }
    }
  });

  it('the white border contrasts 3 to 1 with the felt for green and red', () => {
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const felt = /\.table-felt\s*\{[^}]*?background-color:\s*(#[0-9a-f]{6})/i.exec(css)?.[1];
    expect(felt?.toLowerCase()).toBe('#2f6b4f');
    for (const colour of COLOURS) {
      const { field } = LATTICE_COLOURS[colour];
      for (const size of SIZES) {
        const markup = renderToStaticMarkup(<CardBack size={size} back={colour} />);
        const border = attr(partTag(markup, 'border'), 'fill') ?? '';
        expect(border).toBe(BACK_BORDER);
        for (const behind of [felt ?? '', '#24543e', '#1a1d22']) {
          expect(contrastRatio(border, behind)).toBeGreaterThanOrEqual(3);
        }
        expect(contrastRatio(border, field)).toBeGreaterThanOrEqual(3);
      }
    }
    expect(LATTICE_COLOURS.green.field.toLowerCase()).not.toBe('#2f6b4f');
  });

  it('green and red backs load no image and keep the face-down name', () => {
    for (const colour of COLOURS) {
      for (const size of SIZES) {
        const markup = renderToStaticMarkup(<CardBack size={size} back={colour} />);
        const root = /^<svg[^>]*>/.exec(markup)?.[0] ?? '';
        expect(attr(root, 'role')).toBe('img');
        expect(attr(root, 'aria-label')).toBe('Face-down card');
        expect(attr(root, 'data-back')).toBe(colour);
        for (const forbidden of ['<image', 'href', 'url(', '<text', '<title', '<desc']) {
          expect(markup).not.toContain(forbidden);
        }
        expect(markup.replace(/<[^>]*>/g, '')).toBe('');
      }
    }
  });
});
