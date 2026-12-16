import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StyleName } from '../../src/bots/style';
import {
  EMPTY_BLUFF_TALLY,
  judgeBluffBands,
  type BluffTally,
} from '../../src/playtest/bluff-check';
import { main } from '../../src/playtest/cli';
import { STYLE_BANDS, type Band, type StyleBandTable } from '../../src/playtest/style-check';
import { REPO_ROOT } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
// Four 2,000-hand runs take about 10 s alone but over 60 s under the coverage run's parallel load.
const FAST_TIMEOUT_MS = 240_000;
const SLOW_TIMEOUT_MS = 600_000;
const THIS_FILE = 'tests/playtest/tag-bluff-profile.acceptance.test.ts';
const RIVER = /river bluff share (\d+\.\d)% \(\d+\/\d+\) \(band (\d+\.\d)-(\d+\.\d)%\)/;
const HEADS_UP = /heads-up c-bet rate (\d+\.\d)% \(\d+\/\d+\) \(band (\d+\.\d)-(\d+\.\d)%\)/;
const ALL_TAG_6 = ['--hands', '2000', '--seed', '42', '--size', '6', '--check-styles'];
const WIDE: Band = [0, 100];

function capture(argv: string[], bands?: StyleBandTable) {
  let out = '';
  let err = '';
  const code = main(argv, { out: (t) => (out += t), err: (t) => (err += t) }, {}, bands);
  return { code, out, err, lines: out.split('\n') };
}

/** STYLE_BANDS with every VPIP/PFR/aggression band [0, 100] and TAG's bluff bands set as given. */
function bandsWith(riverBluffShare: Band, headsUpCbetRate: Band): StyleBandTable {
  const table = {} as Record<StyleName, StyleBandTable[StyleName]>;
  // TASK-16.8: the other styles' bluff bands are cleared, since the Maniac's are judged on Mixed 6-max checks.
  for (const style of Object.keys(STYLE_BANDS) as StyleName[]) {
    table[style] = { vpip: WIDE, pfr: WIDE, aggression: WIDE };
  }
  table.TAG = { ...table.TAG, riverBluffShare, headsUpCbetRate };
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

function tagBluffLine(lines: readonly string[]): string {
  const line = bluffLines(lines).find((l) => l.startsWith('Bluffs: TAG, '));
  expect(line).toBeDefined();
  // TASK-16.12 (Q-1): the judged all-TAG line carries the REQ-112.1 pass bar.
  expect(line).toMatch(/\(REQ-112\.1 pass bar: won without showdown must be at least the mean\)$/);
  return line as string;
}

const tenth = (value: number): number => Math.round(value * 10) / 10;
const outsideLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Outside band:'));

describe('TAG bluff profile (TASK-16.7, REQ-111.1)', () => {
  it.runIf(SLOW)(
    'AC#1 AC#2 all-TAG 6-max 100,000 hands meets the river bluff and heads-up c-bet bands with every bluff type used',
    () => {
      const run = capture(['--hands', '100000', '--seed', '42', '--size', '6', '--check-styles']);
      const line = tagBluffLine(run.lines);
      console.log(line);
      console.log(`exit ${run.code}`);
      expect(run.err).toBe('');
      expect(run.code).toBe(0);
      expect(run.lines).toContain('Style check: passed');
      expect(outsideLines(run.lines)).toEqual([]);
      const river = RIVER.exec(line);
      expect(river, line).not.toBeNull();
      expect([river?.[2], river?.[3]]).toEqual(['8.0', '20.0']);
      const share = Number(river?.[1]);
      expect(share).toBeGreaterThanOrEqual(8);
      expect(share).toBeLessThanOrEqual(20);
      const headsUp = HEADS_UP.exec(line);
      expect(headsUp, line).not.toBeNull();
      expect([headsUp?.[2], headsUp?.[3]]).toEqual(['60.0', '80.0']);
      const rate = Number(headsUp?.[1]);
      expect(rate).toBeGreaterThanOrEqual(60);
      expect(rate).toBeLessThanOrEqual(80);
      const counts = /continuation-bet bluffs (\d+), semi-bluffs (\d+), river bluffs (\d+),/.exec(
        line,
      );
      expect(counts, line).not.toBeNull();
      for (const count of (counts as RegExpExecArray).slice(1, 4)) {
        expect(Number(count)).toBeGreaterThan(0);
      }
    },
    SLOW_TIMEOUT_MS,
  );

  it('AC#3 7.9% river bluff share and 80.1% heads-up c-bet rate are outside their bands, the edges are inside', () => {
    const judged = new Map([
      ['TAG' as StyleName, { riverBluffShare: [8, 20] as Band, headsUpCbetRate: [60, 80] as Band }],
    ]);
    const judge = (riverBluffs: number, headsUpBets: number) => {
      const tally: BluffTally = {
        ...EMPTY_BLUFF_TALLY,
        riverBluffs,
        riverBets: 1000,
        headsUpBets,
        headsUpFlops: 1000,
      };
      return judgeBluffBands(new Map([['TAG', tally]]), judged);
    };
    expect(judge(79, 700)).toEqual(['Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)']);
    expect(judge(100, 801)).toEqual([
      'Outside band: TAG heads-up c-bet rate 80.1% (band 60.0-80.0%)',
    ]);
    expect(judge(80, 800)).toEqual([]);
    expect(judge(200, 600)).toEqual([]);
  });

  it(
    'AC#3 an all-TAG 6-max --check-styles run prints an Outside band line and exits 1 when a TAG bluff figure misses its band',
    () => {
      const first = capture(ALL_TAG_6, bandsWith(WIDE, WIDE));
      expect(first.code).toBe(0);
      const firstLine = tagBluffLine(first.lines);
      const v = Number(RIVER.exec(firstLine)?.[1]);
      const w = Number(HEADS_UP.exec(firstLine)?.[1]);
      expect(Number.isFinite(v) && Number.isFinite(w)).toBe(true);

      const exact = capture(ALL_TAG_6, bandsWith([v, v], [w, w]));
      expect(exact.err).toBe('');
      expect(exact.code).toBe(0);
      const exactLine = tagBluffLine(exact.lines);
      expect(exactLine).toMatch(
        new RegExp(
          `river bluff share ${v.toFixed(1)}% \\(\\d+/\\d+\\) \\(band ${v.toFixed(1)}-${v.toFixed(1)}%\\)`,
        ),
      );
      expect(exactLine).toMatch(
        new RegExp(
          `heads-up c-bet rate ${w.toFixed(1)}% \\(\\d+/\\d+\\) \\(band ${w.toFixed(1)}-${w.toFixed(1)}%\\)`,
        ),
      );
      expect(exact.lines).toContain('Style check: passed');
      expect(outsideLines(exact.lines)).toEqual([]);

      const above = tenth(v + 0.1);
      const river = capture(ALL_TAG_6, bandsWith([above, 100], WIDE));
      expect(river.code).toBe(1);
      tagBluffLine(river.lines);
      expect(outsideLines(river.lines)).toEqual([
        `Outside band: TAG river bluff share ${v.toFixed(1)}% (band ${above.toFixed(1)}-100.0%)`,
      ]);
      expect(river.lines).toContain('Style check: failed');

      const below = tenth(w - 0.1);
      const headsUp = capture(ALL_TAG_6, bandsWith(WIDE, [0, below]));
      expect(headsUp.code).toBe(1);
      tagBluffLine(headsUp.lines);
      expect(outsideLines(headsUp.lines)).toEqual([
        `Outside band: TAG heads-up c-bet rate ${w.toFixed(1)}% (band 0.0-${below.toFixed(1)}%)`,
      ]);
      expect(headsUp.lines).toContain('Style check: failed');
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'bluff bands are not judged without --check-styles, at 3 seats, in a line-up or in Sit & Go',
    () => {
      const impossible = bandsWith([100, 100], [100, 100]);
      const runs = {
        a: capture(['--hands', '2000', '--seed', '42', '--size', '6'], impossible),
        b: capture(
          ['--hands', '2000', '--seed', '42', '--size', '3', '--check-styles'],
          impossible,
        ),
        c: capture(
          ['--hands', '300', '--seed', '42', '--size', '6', '--lineup', 'mixed', '--check-styles'],
          impossible,
        ),
        d: capture(
          ['--hands', '50', '--seed', '42', '--size', '6', '--game', 'sng', '--check-styles'],
          impossible,
        ),
      };
      for (const [name, run] of Object.entries(runs)) {
        for (const line of bluffLines(run.lines)) expect(line, name).not.toContain('(band ');
        expect(
          run.lines.filter(
            (line) =>
              line.startsWith('Outside band: TAG river bluff share') ||
              line.startsWith('Outside band: TAG heads-up c-bet rate'),
          ),
          name,
        ).toEqual([]);
      }
      expect(runs.a.code).toBe(0);
      for (const run of [runs.b, runs.c]) {
        const clean =
          run.lines.includes('Style check: passed') &&
          run.lines.includes('Invariant violations: 0');
        expect(run.code).toBe(clean ? 0 : 1);
      }
    },
    FAST_TIMEOUT_MS,
  );

  it('TAG carries the REQ-111.1 bluff bands added by this story', () => {
    expect(STYLE_BANDS.TAG.riverBluffShare).toEqual([8, 20]);
    expect(STYLE_BANDS.TAG.headsUpCbetRate).toEqual([60, 80]);
    expect(STYLE_BANDS.TAG.vpip).toEqual([18, 26]);
    expect(STYLE_BANDS.TAG.pfr).toEqual([14, 22]);
    expect(STYLE_BANDS.TAG.aggression).toEqual([45, 66]);
    for (const style of ['Calling station', 'Rock'] as const) {
      expect(STYLE_BANDS[style].riverBluffShare, style).toBeUndefined();
      expect(STYLE_BANDS[style].headsUpCbetRate, style).toBeUndefined();
    }
  });

  it('the 100,000-hand profile run is opt-in and listed in test:slow', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:slow']?.split(' ')).toContain(THIS_FILE);
    expect(pkg.scripts['test:slow']?.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(pkg.scripts.test?.includes('TLH_SLOW_TESTS')).toBe(false);
  });
});
