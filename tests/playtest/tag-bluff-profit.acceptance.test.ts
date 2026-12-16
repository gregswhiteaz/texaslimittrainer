// TASK-16.12: REQ-112.1, TAG's pure bluffs must win without a showdown at least as often as their mean
// break-even fold rate on an all-TAG 6-max cash --check-styles run; every other run only reports the figures.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StyleName } from '../../src/bots/style';
import { main } from '../../src/playtest/cli';
import { defaultPolicyFactory, type PolicyFactory } from '../../src/playtest/runner';
import { STYLE_BANDS, type Band, type StyleBandTable } from '../../src/playtest/style-check';
import { REPO_ROOT } from '../support/sandbox';

const FAST_TIMEOUT_MS = 240_000;
const THIS_FILE = 'tests/playtest/tag-bluff-profit.acceptance.test.ts';
const ALL_TAG_6 = ['--hands', '2000', '--seed', '42', '--size', '6', '--check-styles'];
const WIDE: Band = [0, 100];
const PASS_BAR = '(REQ-112.1 pass bar: won without showdown must be at least the mean)';
const REPORTED = '(reported, no pass bar)';
/** The two figures at the end of a `Bluffs:` line: won share, its counts, and the mean. */
const FIGURES =
  /, pure bluffs won without showdown (n\/a|(\d+\.\d)% \((\d+)\/(\d+)\)), mean break-even fold rate (n\/a|(\d+\.\d)%) \(/;

function capture(argv: string[], bands?: StyleBandTable, makePolicy?: PolicyFactory) {
  let out = '';
  let err = '';
  const seams = makePolicy === undefined ? {} : { makePolicy };
  const code = main(argv, { out: (t) => (out += t), err: (t) => (err += t) }, seams, bands);
  return { code, out, err, lines: out.split('\n') };
}

/** Every VPIP/PFR/aggression band [0, 100] and no bluff bands. */
function wideBands(): StyleBandTable {
  const table = {} as Record<StyleName, StyleBandTable[StyleName]>;
  for (const style of Object.keys(STYLE_BANDS) as StyleName[]) {
    table[style] = { vpip: WIDE, pfr: WIDE, aggression: WIDE };
  }
  return table;
}

/** The `Bluffs:` lines, checked to follow `Bluff stats:` directly and to be followed directly by `Style stats:`. */
function bluffLines(lines: readonly string[]): string[] {
  const start = lines.findIndex((line) => line.startsWith('Bluff stats: '));
  expect(start).toBeGreaterThan(0);
  let end = start + 1;
  while (lines[end]?.startsWith('Bluffs: ')) end++;
  expect(end).toBeGreaterThan(start + 1);
  expect(lines[end]).toMatch(/^Style stats: /);
  return lines.slice(start + 1, end);
}

function tagFigures(lines: readonly string[]) {
  const line = bluffLines(lines).find((l) => l.startsWith('Bluffs: TAG, '));
  expect(line).toBeDefined();
  const m = FIGURES.exec(line as string);
  expect(m).not.toBeNull();
  const [, wonText, won, part, whole, meanText, mean] = m as RegExpExecArray;
  return { line: line as string, wonText, won, part, whole, meanText, mean };
}

const outsideLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Outside band:'));
const profitLines = (lines: readonly string[]) =>
  lines.filter((line) => line.includes('(REQ-112.1)'));

/** All-TAG policies that play the same actions but trace each pure bluff with breakEvenFoldRate 0.99 (A-4). */
const inflatedBreakEven: PolicyFactory = (code, seat, sink) =>
  defaultPolicyFactory(6)(
    code,
    seat,
    sink === undefined
      ? undefined
      : (trace) => {
          const bluff = trace.decision.bluff;
          sink(
            bluff !== null && bluff.reason !== 'semi-bluff'
              ? {
                  ...trace,
                  decision: {
                    ...trace.decision,
                    bluff: { ...bluff, breakEvenFoldRate: 0.99, foldChance: 1 },
                  },
                }
              : trace,
          );
        },
  );

describe('TAG pure bluffs pay for themselves (TASK-16.12, REQ-112)', () => {
  it(
    'AC#1 an all-TAG 6-max check run prints the pure-bluff share and mean as a REQ-112.1 pass bar and exits 0',
    () => {
      const run = capture(ALL_TAG_6);
      expect(run.err).toBe('');
      const tag = tagFigures(run.lines);
      expect(tag.line.endsWith(`mean break-even fold rate ${tag.meanText} ${PASS_BAR}`)).toBe(true);
      expect(tag.won).toBeDefined();
      expect(tag.mean).toBeDefined();
      expect(Number(tag.whole)).toBeGreaterThan(0);
      expect(Number(tag.won)).toBeGreaterThanOrEqual(Number(tag.mean));
      for (const line of bluffLines(run.lines)) {
        if (!line.startsWith('Bluffs: TAG, ')) expect(line.endsWith(REPORTED)).toBe(true);
      }
      expect(profitLines(run.lines)).toEqual([]);
      expect(outsideLines(run.lines)).toEqual([]);
      expect(run.lines).toContain('Style check: passed');
      expect(run.code).toBe(0);

      const help = capture(['--help']);
      expect(help.code).toBe(0);
      expect(help.out).toContain(
        "TAG's pure bluffs on an all-TAG 6-max cash run win without a showdown at least as often as their mean break-even fold rate (REQ-112.1)",
      );
      expect(help.out).toContain('(REQ-027, REQ-111, REQ-112)');
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#2 an all-TAG check run whose share is below the mean prints a REQ-112.1 line and exits 1',
    () => {
      const run = capture(ALL_TAG_6, undefined, inflatedBreakEven);
      const tag = tagFigures(run.lines);
      expect(tag.meanText).toBe('99.0%');
      expect(tag.line.endsWith(PASS_BAR)).toBe(true);
      expect(tag.won).toBeDefined();
      const failure = `Outside band: TAG pure bluffs won without showdown ${tag.won}% (${tag.part}/${tag.whole}), must be at least the mean break-even fold rate 99.0% (REQ-112.1)`;
      expect(outsideLines(run.lines)).toContain(failure);
      expect(profitLines(run.lines)).toEqual([failure]);
      expect(run.lines).toContain('Style check: failed');
      expect(run.code).toBe(1);
    },
    FAST_TIMEOUT_MS,
  );

  it(
    "AC#3 a Mixed check run with TAG's share below the mean reports the figures only and exits 0",
    () => {
      let belowAndPassed = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const argv = ['--hands', '300', '--seed', String(seed), '--size', '6'];
        const run = capture([...argv, '--lineup', 'mixed', '--check-styles'], wideBands());
        for (const line of bluffLines(run.lines)) expect(line.endsWith(REPORTED)).toBe(true);
        expect(profitLines(run.lines)).toEqual([]);
        const passed =
          run.out.includes('Style check: passed\n') &&
          run.out.includes('Invariant violations: 0\n');
        expect(run.code).toBe(passed ? 0 : 1);
        const tag = tagFigures(run.lines);
        if (tag.won !== undefined && tag.mean !== undefined && Number(tag.won) < Number(tag.mean)) {
          expect(run.code, `seed ${seed}`).toBe(0);
          belowAndPassed++;
        }
      }
      expect(belowAndPassed).toBeGreaterThan(0);
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'REQ-112.1 is judged only on all-TAG 6-max cash check runs',
    () => {
      const runs = {
        noCheck: capture(['--hands', '300', '--seed', '42', '--size', '6']),
        threeSeats: capture(['--hands', '300', '--seed', '42', '--size', '3', '--check-styles']),
        sitAndGo: capture([
          '--hands',
          '50',
          '--seed',
          '42',
          '--size',
          '6',
          '--game',
          'sng',
          '--check-styles',
        ]),
      };
      for (const [name, run] of Object.entries(runs)) {
        expect(run.err, name).toBe('');
        for (const line of bluffLines(run.lines)) expect(line.endsWith(REPORTED), name).toBe(true);
        expect(profitLines(run.lines), name).toEqual([]);
        expect(run.out, name).not.toContain(PASS_BAR);
      }
    },
    FAST_TIMEOUT_MS,
  );

  it('the 100,000-hand pass-bar run is the opt-in TAG bluff profile test', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string | undefined>;
    };
    expect(pkg.scripts['test:slow']?.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(pkg.scripts['test:slow']?.split(' ')).toContain(
      'tests/playtest/tag-bluff-profile.acceptance.test.ts',
    );
    expect(pkg.scripts['test:slow']?.split(' ')).not.toContain(THIS_FILE);
    expect(pkg.scripts.test).not.toContain('TLH_SLOW_TESTS');
    const source = readFileSync(join(REPO_ROOT, THIS_FILE), 'utf8');
    const hands = [...source.matchAll(/'--hands',\s*'(\d+)'/g)].map((m) => Number(m[1]));
    expect(hands.length).toBeGreaterThan(0);
    expect(Math.max(...hands)).toBeLessThanOrEqual(2000);
  });
});
