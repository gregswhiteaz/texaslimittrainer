import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StyleName } from '../../src/bots/style';
import {
  BLUFF_SPOT_QUOTA,
  BLUFF_SPOT_STREETS,
  FOLD_CHANCE_STYLES,
  bluffSpotReport,
  bluffSpotSamples,
  foldChanceComputed,
  generalSamples,
  isBluffSpot,
  slowBluffSpots,
  timeDecisions,
  type DecisionPoint,
} from '../support/bluff-speed';
import {
  BOT_SPEED_SAMPLES,
  BOT_SPEED_STYLES,
  decisionLimitMs,
  slowStyles,
  styleReport,
} from '../support/bot-speed';
import { REPO_ROOT } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const THIS_FILE = 'tests/bots/bluff-speed.acceptance.test.ts';
const TEN_MINUTES_MS = 600_000;

// One Mixed 6-max collection (about 1 min) shared by both slow tests.
let spots: Map<StyleName, DecisionPoint[]> | undefined;
const bluffSpots = (): Map<StyleName, DecisionPoint[]> => (spots ??= bluffSpotSamples());

describe.runIf(SLOW)('REQ-117.1 bot decision speed with bluff rules', () => {
  it(
    'AC#1 each style decides within the limit at p95 including 2-opponent flop and river bluff spots',
    () => {
      const limit = decisionLimitMs(process.env);
      const all: { style: StyleName; timesMs: number[] }[] = [];
      const bluff: { style: StyleName; timesMs: number[] }[] = [];
      for (const style of BOT_SPEED_STYLES) {
        const general = generalSamples(style);
        const spotPoints = bluffSpots().get(style) ?? [];
        expect(general).toHaveLength(BOT_SPEED_SAMPLES);
        expect(spotPoints).toHaveLength(BLUFF_SPOT_QUOTA * BLUFF_SPOT_STREETS.length);
        const generalMs = timeDecisions(style, general);
        const spotMs = timeDecisions(style, spotPoints);
        all.push({ style, timesMs: [...generalMs, ...spotMs] });
        bluff.push({ style, timesMs: spotMs });
        console.log(styleReport(style, [...generalMs, ...spotMs], limit));
        console.log(bluffSpotReport(style, spotMs, limit));
      }
      expect([...slowStyles(all, limit), ...slowBluffSpots(bluff, limit)]).toEqual([]);
    },
    TEN_MINUTES_MS,
  );

  it(
    'AC#1 TAG and Maniac bluff spots compute the fold chance',
    () => {
      for (const style of BOT_SPEED_STYLES) {
        const points = bluffSpots().get(style) ?? [];
        const streets = points.map((point) => point.view.street);
        expect(streets).toEqual(
          BLUFF_SPOT_STREETS.flatMap((street) => Array<string>(BLUFF_SPOT_QUOTA).fill(street)),
        );
        expect(points.every((point) => isBluffSpot(point.view))).toBe(true);
        if (FOLD_CHANCE_STYLES.includes(style)) {
          expect(points.every((point) => foldChanceComputed(point, style))).toBe(true);
        }
      }
      expect(FOLD_CHANCE_STYLES).toEqual(['TAG', 'Maniac']);
    },
    TEN_MINUTES_MS,
  );
});

describe('REQ-117.4 bot speed check is opt-in', () => {
  it('AC#3 timing checks are opt-in and listed in test:slow', () => {
    expect(SLOW).toBe(process.env.TLH_SLOW_TESTS === '1');
    expect(readFileSync(join(REPO_ROOT, THIS_FILE), 'utf8')).toContain(
      "describe.runIf(SLOW)('REQ-117.1 bot decision speed with bluff rules'",
    );

    const { scripts } = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const slow = scripts['test:slow'] ?? '';
    expect(slow.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(slow.split(' ')).toContain(THIS_FILE);
    expect(scripts.test).toBe('vitest run --coverage');
    const others = Object.entries(scripts)
      .filter(([name]) => name !== 'test:slow' && name !== 'e2e:slow')
      .filter(([, command]) => command.includes('TLH_SLOW_TESTS'))
      .map(([name]) => name);
    expect(others).toEqual([]);

    const workflows = join(REPO_ROOT, '.github/workflows');
    const ciMentions = readdirSync(workflows).filter((file) => {
      const text = readFileSync(join(workflows, file), 'utf8');
      return text.includes('TLH_SLOW_TESTS') || text.includes('test:slow');
    });
    expect(ciMentions).toEqual([]);
  });
});
