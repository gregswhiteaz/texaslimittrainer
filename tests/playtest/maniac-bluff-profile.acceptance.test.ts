// TASK-16.8: the Maniac's REQ-111.3 bluff profile, judged on Mixed 6-max cash --check-styles runs.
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
const FAST_TIMEOUT_MS = 240_000;
const SLOW_TIMEOUT_MS = 600_000;
const THIS_FILE = 'tests/playtest/maniac-bluff-profile.acceptance.test.ts';
const RIVER = /river bluff share (\d+\.\d)% \(\d+\/\d+\) \(band (\d+\.\d)-(\d+\.\d)%\)/;
const HEADS_UP = /heads-up c-bet rate (\d+\.\d)% \(\d+\/\d+\) \(band (\d+\.\d)-(\d+\.\d)%\)/;
const MIXED_6 = '--hands 1000 --seed 42 --lineup mixed --size 6 --check-styles'.split(' ');
const WIDE: Band = [0, 100];

function capture(argv: string[], bands?: StyleBandTable) {
  let out = '';
  let err = '';
  const code = main(argv, { out: (t) => (out += t), err: (t) => (err += t) }, {}, bands);
  return { code, out, err, lines: out.split('\n') };
}

/** Every VPIP/PFR/aggression band [0, 100], no bluff bands but the Maniac's, set as given. */
function bandsWith(riverBluffShare: Band, headsUpCbetRate: Band): StyleBandTable {
  const table = {} as Record<StyleName, StyleBandTable[StyleName]>;
  for (const style of Object.keys(STYLE_BANDS) as StyleName[]) {
    table[style] = { vpip: WIDE, pfr: WIDE, aggression: WIDE };
  }
  table.Maniac = { ...table.Maniac, riverBluffShare, headsUpCbetRate };
  return table;
}

/** The `Bluffs:` lines, checked to follow `Bluff stats:` directly, be followed directly by `Style stats:` and end
 *  `(reported, no pass bar)`. */
function bluffLines(lines: readonly string[]): string[] {
  const start = lines.findIndex((line) => line.startsWith('Bluff stats: '));
  expect(start).toBeGreaterThan(0);
  let end = start + 1;
  while (lines[end]?.startsWith('Bluffs: ')) end++;
  expect(end).toBeGreaterThan(start + 1);
  expect(lines[end]).toMatch(/^Style stats: /);
  const found = lines.slice(start + 1, end);
  for (const line of found) expect(line).toMatch(/\(reported, no pass bar\)$/);
  return found;
}

function maniacBluffLine(lines: readonly string[]): string {
  const line = bluffLines(lines).find((l) => l.startsWith('Bluffs: Maniac, '));
  expect(line).toBeDefined();
  return line as string;
}

const tenth = (value: number): number => Math.round(value * 10) / 10;
const outsideLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Outside band:'));
const maniacOutsideLines = (lines: readonly string[]) =>
  lines.filter(
    (line) =>
      line.startsWith('Outside band: Maniac river bluff share') ||
      line.startsWith('Outside band: Maniac heads-up c-bet rate'),
  );

describe('Maniac bluff profile (TASK-16.8, REQ-111.3)', () => {
  it.runIf(SLOW)(
    'AC#4 AC#6 Mixed 6-max 100,000 hands meets the Maniac bluff bands and every REQ-027 band',
    () => {
      const run = capture(
        '--hands 100000 --seed 42 --lineup mixed --size 6 --check-styles'.split(' '),
      );
      const line = maniacBluffLine(run.lines);
      console.log(line);
      console.log(`exit ${run.code}`);
      expect(run.err).toBe('');
      expect(run.code).toBe(0);
      expect(run.lines).toContain('Style check: passed');
      expect(run.lines).toContain('Invariant violations: 0');
      expect(outsideLines(run.lines)).toEqual([]);

      const counts = /continuation-bet bluffs (\d+), semi-bluffs (\d+), river bluffs (\d+),/.exec(
        line,
      );
      expect(counts, line).not.toBeNull();
      for (const count of (counts as RegExpExecArray).slice(1, 4)) {
        expect(Number(count)).toBeGreaterThan(0);
      }
      const river = RIVER.exec(line);
      expect(river, line).not.toBeNull();
      expect([river?.[2], river?.[3]]).toEqual(['25.0', '50.0']);
      const share = Number(river?.[1]);
      expect(share).toBeGreaterThanOrEqual(25);
      expect(share).toBeLessThanOrEqual(50);
      const headsUp = HEADS_UP.exec(line);
      expect(headsUp, line).not.toBeNull();
      expect([headsUp?.[2], headsUp?.[3]]).toEqual(['80.0', '95.0']);
      const rate = Number(headsUp?.[1]);
      expect(rate).toBeGreaterThanOrEqual(80);
      expect(rate).toBeLessThanOrEqual(95);

      const styleLines = run.lines.filter((l) => l.startsWith('Style: '));
      expect(styleLines.map((l) => l.split(',')[0])).toEqual([
        'Style: TAG',
        'Style: Calling station',
        'Style: Maniac',
        'Style: Rock',
      ]);
      for (const styleLine of styleLines) {
        console.log(styleLine);
        for (const stat of ['VPIP', 'PFR', 'aggression']) {
          const m = new RegExp(`${stat} (\\d+\\.\\d)% \\(band (\\d+\\.\\d)-(\\d+\\.\\d)%\\)`).exec(
            styleLine,
          );
          expect(m, `${styleLine} ${stat}`).not.toBeNull();
          const [value, lo, hi] = (m as RegExpExecArray).slice(1, 4).map(Number) as [
            number,
            number,
            number,
          ];
          expect(value, `${styleLine} ${stat}`).toBeGreaterThanOrEqual(lo);
          expect(value, `${styleLine} ${stat}`).toBeLessThanOrEqual(hi);
        }
      }
    },
    SLOW_TIMEOUT_MS,
  );

  it(
    'AC#5 a Maniac bluff figure outside its band prints an Outside band line and exits 1',
    () => {
      const judged = new Map([['Maniac' as StyleName, STYLE_BANDS.Maniac]]);
      const judge = (riverBluffs: number, headsUpBets: number) => {
        const tally: BluffTally = {
          ...EMPTY_BLUFF_TALLY,
          riverBluffs,
          riverBets: 1000,
          headsUpBets,
          headsUpFlops: 1000,
        };
        return judgeBluffBands(new Map([['Maniac', tally]]), judged);
      };
      expect(judge(249, 850)).toEqual([
        'Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)',
      ]);
      expect(judge(300, 951)).toEqual([
        'Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)',
      ]);
      expect(judge(250, 950)).toEqual([]);
      expect(judge(500, 800)).toEqual([]);

      const first = capture(MIXED_6, bandsWith(WIDE, WIDE));
      expect(first.err).toBe('');
      expect(first.code).toBe(0);
      const firstLine = maniacBluffLine(first.lines);
      const v = Number(RIVER.exec(firstLine)?.[1]);
      const w = Number(HEADS_UP.exec(firstLine)?.[1]);
      expect(Number.isFinite(v) && Number.isFinite(w)).toBe(true);

      const exact = capture(MIXED_6, bandsWith([v, v], [w, w]));
      expect(exact.err).toBe('');
      expect(exact.code).toBe(0);
      const exactLine = maniacBluffLine(exact.lines);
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
      const river = capture(MIXED_6, bandsWith([above, 100], WIDE));
      expect(river.code).toBe(1);
      maniacBluffLine(river.lines);
      expect(outsideLines(river.lines)).toEqual([
        `Outside band: Maniac river bluff share ${v.toFixed(1)}% (band ${above.toFixed(1)}-100.0%)`,
      ]);
      expect(river.lines).toContain('Style check: failed');

      const below = tenth(w - 0.1);
      const headsUp = capture(MIXED_6, bandsWith(WIDE, [0, below]));
      expect(headsUp.code).toBe(1);
      maniacBluffLine(headsUp.lines);
      expect(outsideLines(headsUp.lines)).toEqual([
        `Outside band: Maniac heads-up c-bet rate ${w.toFixed(1)}% (band 0.0-${below.toFixed(1)}%)`,
      ]);
      expect(headsUp.lines).toContain('Style check: failed');
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'Maniac bluff bands are judged only on Mixed 6-max cash check runs',
    () => {
      const impossible = bandsWith([100, 100], [100, 100]);
      const runs = {
        a: capture('--hands 300 --seed 42 --lineup mixed --size 6'.split(' '), impossible),
        b: capture(
          '--hands 300 --seed 42 --lineup tough --size 6 --check-styles'.split(' '),
          impossible,
        ),
        c: capture(
          '--hands 300 --seed 42 --lineup mixed --size 5 --check-styles'.split(' '),
          impossible,
        ),
        d: capture(
          '--hands 50 --seed 42 --lineup mixed --size 6 --game sng --check-styles'.split(' '),
          impossible,
        ),
        e: capture(
          '--hands 300 --seed 42 --lineup tag,tag,maniac,rock,calling-station,tag --check-styles'.split(
            ' ',
          ),
          impossible,
        ),
      };
      for (const [name, run] of Object.entries(runs)) {
        expect(run.err, name).toBe('');
        for (const line of bluffLines(run.lines)) expect(line, name).not.toContain('(band ');
        expect(maniacOutsideLines(run.lines), name).toEqual([]);
      }
      expect(runs.a.code).toBe(0);
      for (const [name, run] of Object.entries(runs).filter(([n]) => n !== 'a')) {
        const clean =
          run.lines.includes('Style check: passed') &&
          run.lines.includes('Invariant violations: 0');
        expect(run.code, name).toBe(clean ? 0 : 1);
      }
    },
    FAST_TIMEOUT_MS,
  );

  it('the Maniac carries the REQ-111.3 bluff bands', () => {
    expect(STYLE_BANDS.Maniac.riverBluffShare).toEqual([25, 50]);
    expect(STYLE_BANDS.Maniac.headsUpCbetRate).toEqual([80, 95]);
    expect(STYLE_BANDS.Maniac.vpip).toEqual([50, 75]);
    expect(STYLE_BANDS.Maniac.pfr).toEqual([35, 60]);
    expect(STYLE_BANDS.Maniac.aggression).toEqual([65, 85]);
    expect(STYLE_BANDS.TAG).toEqual({
      vpip: [18, 26],
      pfr: [14, 22],
      aggression: [45, 66],
      riverBluffShare: [8, 20],
      headsUpCbetRate: [60, 80],
    });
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
    expect(readFileSync(join(REPO_ROOT, THIS_FILE), 'utf8')).toContain(
      "it.runIf(SLOW)(\n    'AC#4 AC#6 Mixed 6-max 100,000 hands",
    );
  });
});
