import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TableState } from '../../src/table/session';
import { BACK_BORDER } from '../../src/ui/cards/card-art';
import { CardBack } from '../../src/ui/cards/PlayingCard';
import { TableView } from '../../src/ui/table/Table';
import { contrastRatio } from '../support/contrast';
import {
  FLOP_BET,
  PREFLOP,
  SEAT_1_DEALT,
  SHOWDOWN,
  STORYBOARD_HISTORY,
  TEN_SEAT_FLOP,
  TEN_SEAT_SHOWDOWN,
} from '../support/table-scenarios';

const noop = (): void => undefined;
const TOLERANCE = 0.01;

const render = (table: TableState): string =>
  renderToStaticMarkup(<TableView table={table} onAct={noop} onLeave={noop} />);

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

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return entry.name.endsWith('.tsx') ? [path] : [];
  });
}

describe('Blue card back acceptance', () => {
  it('seat backs are white-bordered blue lattice', () => {
    for (const scene of [PREFLOP, FLOP_BET, TEN_SEAT_FLOP]) {
      const found = backs(render(scene));
      expect(found.length).toBeGreaterThanOrEqual(1);
      for (const back of found) {
        expect(attr(back, 'data-back')).toBe('blue');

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
        expect(attr(field, 'fill')).toBe('#1F4E9C');

        const lattice = partTag(back, 'lattice');
        expect(lattice.startsWith('<path')).toBe(true);
        expect(attr(lattice, 'stroke')).toBe('#8EB0E6');
        expect(luminance('#8EB0E6')).toBeGreaterThan(luminance('#1F4E9C'));
      }
    }
  });

  it('small back has 8 to 12 diamonds across', () => {
    const small = renderToStaticMarkup(<CardBack size="small" />);
    expect(attr(/^<svg[^>]*>/.exec(small)?.[0] ?? '', 'width')).toBe('30');
    const segments = latticeOf(small);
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
  });

  it('blue back is mirror symmetric', () => {
    const markup = renderToStaticMarkup(<CardBack />);
    const segments = latticeOf(markup);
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
  });

  it('no table state draws the logo back', () => {
    const states = [
      ...STORYBOARD_HISTORY,
      TEN_SEAT_FLOP,
      TEN_SEAT_SHOWDOWN,
      SEAT_1_DEALT,
      SHOWDOWN,
    ];
    let total = 0;
    for (const state of states) {
      const markup = render(state);
      const tags = markup.match(/<svg[^>]*data-card="back"[^>]*>/g) ?? [];
      total += tags.length;
      for (const tag of tags) expect(attr(tag, 'data-back')).toBe('blue');
      expect(markup).not.toContain('data-part="logo"');
      expect(markup).not.toContain('<image');
    }
    expect(total).toBeGreaterThan(0);

    const callers = tsxFiles('src')
      .filter((path) => !path.startsWith(join('src', 'ui', 'cards')))
      .map((path) => readFileSync(path, 'utf8'));
    expect(callers.length).toBeGreaterThan(0);
    for (const source of callers) {
      expect(source).not.toMatch(/back=(?:"logo"|\{\s*['"]logo['"]\s*\})/);
      expect(source).not.toMatch(/back:\s*['"]logo['"]/);
    }
  });

  it('every back is named Face-down card', () => {
    for (const size of ['standard', 'small'] as const) {
      for (const back of ['blue', 'logo'] as const) {
        const markup = renderToStaticMarkup(<CardBack size={size} back={back} />);
        const root = /^<svg[^>]*>/.exec(markup)?.[0] ?? '';
        expect(attr(root, 'role')).toBe('img');
        expect(attr(root, 'aria-label')).toBe('Face-down card');
        expect(attr(root, 'data-back')).toBe(back);
        if (back === 'blue') {
          expect(markup).not.toContain('<title');
          expect(markup).not.toContain('<text');
          expect(markup).not.toContain('<desc');
          expect(markup.replace(/<[^>]*>/g, '')).toBe('');
          for (const forbidden of ['<image', 'href', 'url(']) {
            expect(markup).not.toContain(forbidden);
          }
        }
      }
    }
  });

  it('white border contrasts 3:1 with the felt', () => {
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const felt = /\.table-felt\s*\{[^}]*?background-color:\s*(#[0-9a-f]{6})/i.exec(css)?.[1];
    expect(felt?.toLowerCase()).toBe('#2f6b4f');
    expect(BACK_BORDER).toBe('#FFFFFF');
    for (const behind of [felt ?? '', '#24543e', '#1a1d22']) {
      expect(contrastRatio(BACK_BORDER, behind)).toBeGreaterThanOrEqual(3);
    }
  });
});
