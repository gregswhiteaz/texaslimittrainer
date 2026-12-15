// TASK-16.9: the Rock's REQ-111.2 bluff limits, judged on every --check-styles run with a Rock seat.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BluffTrace } from '../../src/bots/bluff';
import { seatLineUp } from '../../src/bots/lineup';
import type { StyleName } from '../../src/bots/style';
import type { DecisionSink } from '../../src/playtest/bet-record';
import {
  bluffLimitLines,
  EMPTY_BLUFF_TALLY,
  FORBIDDEN_BLUFFS,
  judgeForbiddenBluffs,
  type BluffTally,
} from '../../src/playtest/bluff-check';
import { main } from '../../src/playtest/cli';
import { seatStylesPolicyFactory } from '../../src/playtest/policy';
import type { PolicyFactory } from '../../src/playtest/runner';
import { STYLE_BANDS, type Band, type StyleBandTable } from '../../src/playtest/style-check';
import { REPO_ROOT } from '../support/sandbox';

const SLOW = process.env.TLH_SLOW_TESTS === '1';
const FAST_TIMEOUT_MS = 240_000;
const SLOW_TIMEOUT_MS = 600_000;
const THIS_FILE = 'tests/playtest/rock-bluff-profile.acceptance.test.ts';
const WIDE: Band = [0, 100];
const ZERO_LIMITS =
  'Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 0 (each must be 0)';
const mixed6 = (hands: number, check = true): string[] =>
  `--hands ${hands} --seed 42 --lineup mixed --size 6${check ? ' --check-styles' : ''}`.split(' ');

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

const outsideLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Outside band:'));
const limitLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Bluff limits:'));

type Relabel = 'semi-bluff raises' | 'continuation-bet bluffs' | 'river bluffs';
/** The bluff trace a relabel gives a Rock bet or raise, or null when it leaves the decision alone. */
const RELABEL: Record<Relabel, (street: string, type: string) => BluffTrace | null> = {
  'semi-bluff raises': (street, type) =>
    (street === 'flop' || street === 'turn') && type === 'raise'
      ? { reason: 'semi-bluff', breakEvenFoldRate: 0 }
      : null,
  'continuation-bet bluffs': (street, type) =>
    street === 'flop' && type === 'bet'
      ? { reason: 'continuation-bet bluff', foldChance: 0, breakEvenFoldRate: 0 }
      : null,
  'river bluffs': (street, type) =>
    street === 'river' && type === 'bet'
      ? { reason: 'river bluff', foldChance: 0, breakEvenFoldRate: 0 }
      : null,
};

/** The Mixed 6-max line-up's policies with every matching Rock decision traced as `relabel`; `count()` is how
 *  many were relabelled. */
function relabelling(relabel: Relabel) {
  const base = seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1));
  let relabelled = 0;
  const makePolicy: PolicyFactory = (code, seat, sink) => {
    const wrapped: DecisionSink | undefined =
      sink === undefined
        ? undefined
        : (trace) => {
            const bluff =
              trace.style === 'Rock'
                ? RELABEL[relabel](trace.view.street, trace.decision.action.type)
                : null;
            if (bluff === null) return sink(trace);
            relabelled++;
            sink({ ...trace, decision: { ...trace.decision, bluff } });
          };
    return base(code, seat, wrapped);
  };
  return { makePolicy, count: () => relabelled };
}

describe('Rock bluff limits (TASK-16.9, REQ-111.2)', () => {
  it.runIf(SLOW)(
    'AC#7 Mixed 6-max 100,000 hands: no forbidden Rock bluffs and every REQ-027 band',
    () => {
      const run = capture(mixed6(100_000));
      const bluffs = run.lines.find((l) => l.startsWith('Bluffs: Rock, '));
      console.log(bluffs);
      console.log(`exit ${run.code}`);
      expect(run.err).toBe('');
      expect(run.code).toBe(0);
      expect(run.lines).toContain('Style check: passed');
      expect(run.lines).toContain('Invariant violations: 0');
      expect(outsideLines(run.lines)).toEqual([]);
      expect(bluffs).toBeDefined();
      expect(bluffs).toContain('continuation-bet bluffs 0,');
      expect(bluffs).toContain('river bluffs 0,');
      expect(Number(/semi-bluffs (\d+),/.exec(bluffs as string)?.[1])).toBeGreaterThan(0);
      expect(limitLines(run.lines)).toEqual([ZERO_LIMITS]);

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
    'AC#7 any Rock c-bet bluff, river bluff or semi-bluff raise prints an Outside band line and exits 1',
    () => {
      const judge = (style: StyleName, counts: Partial<BluffTally>) =>
        judgeForbiddenBluffs(new Map([[style, { ...EMPTY_BLUFF_TALLY, ...counts }]]));
      expect(judge('Rock', { semiBluffRaises: 1 })).toEqual([
        'Outside band: Rock semi-bluff raises 1 (must be 0)',
      ]);
      expect(judge('Rock', { continuationBetBluffs: 2 })).toEqual([
        'Outside band: Rock continuation-bet bluffs 2 (must be 0)',
      ]);
      expect(judge('Rock', { riverBluffs: 1 })).toEqual([
        'Outside band: Rock river bluffs 1 (must be 0)',
      ]);
      expect(judge('Rock', {})).toEqual([]);
      const all = { semiBluffRaises: 1, continuationBetBluffs: 2, riverBluffs: 1 };
      expect(judge('TAG', all)).toEqual([]);
      expect(judge('Maniac', all)).toEqual([]);
      expect([...FORBIDDEN_BLUFFS.keys()]).toEqual(['Rock']);

      const clean = capture(mixed6(300), wideBands());
      expect(clean.err).toBe('');
      expect(clean.code).toBe(0);
      expect(clean.lines).toContain('Style check: passed');
      expect(outsideLines(clean.lines)).toEqual([]);
      expect(limitLines(clean.lines)).toEqual([ZERO_LIMITS]);

      for (const relabel of Object.keys(RELABEL) as Relabel[]) {
        let hands = 300;
        let seam = relabelling(relabel);
        let run = capture(mixed6(hands), wideBands(), seam.makePolicy);
        while (seam.count() === 0 && hands < 3_000) {
          hands += 300;
          seam = relabelling(relabel);
          run = capture(mixed6(hands), wideBands(), seam.makePolicy);
        }
        const n = seam.count();
        expect(n, relabel).toBeGreaterThanOrEqual(1);
        expect(run.err, relabel).toBe('');
        expect(run.code, relabel).toBe(1);
        expect(run.lines, relabel).toContain('Invariant violations: 0');
        expect(outsideLines(run.lines), relabel).toEqual([
          `Outside band: Rock ${relabel} ${n} (must be 0)`,
        ]);
        expect(run.lines, relabel).toContain('Style check: failed');
        const counts = Object.fromEntries(
          (Object.keys(RELABEL) as Relabel[]).map((r) => [r, r === relabel ? n : 0]),
        );
        expect(limitLines(run.lines), relabel).toEqual([
          `Bluff limits: Rock, continuation-bet bluffs ${counts['continuation-bet bluffs']}, river bluffs ${counts['river bluffs']}, semi-bluff raises ${counts['semi-bluff raises']} (each must be 0)`,
        ]);
      }
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'the Rock bluff limits line prints only on check runs with a Rock, after the style lines',
    () => {
      const check = capture(mixed6(300));
      expect(check.err).toBe('');
      const rock = check.lines.findIndex((l) => l.startsWith('Style: Rock, '));
      expect(rock).toBeGreaterThan(0);
      expect(check.lines[rock + 1]).toBe(ZERO_LIMITS);
      expect(limitLines(check.lines)).toEqual([ZERO_LIMITS]);
      const lastBluffs = check.lines.findLastIndex((l) => l.startsWith('Bluffs: '));
      expect(check.lines[lastBluffs + 1]).toMatch(/^Style stats: /);

      const plain = capture(mixed6(300, false));
      expect(plain.err).toBe('');
      expect(plain.code).toBe(0);
      expect(limitLines(plain.lines)).toEqual([]);

      const tag = capture(
        '--hands 300 --seed 42 --size 3 --lineup tag,tag,tag --check-styles'.split(' '),
      );
      expect(tag.err).toBe('');
      expect(tag.lines.some((l) => l.startsWith('Style: Rock, '))).toBe(false);
      expect(limitLines(tag.lines)).toEqual([]);

      const soft = capture(
        '--hands 300 --seed 42 --lineup soft --size 6 --check-styles'.split(' '),
        wideBands(),
      );
      expect(soft.err).toBe('');
      expect(soft.code).toBe(0);
      expect(soft.lines).toContain('Style check: passed');
      expect(limitLines(soft.lines)).toEqual([ZERO_LIMITS]);
      expect(bluffLimitLines(new Map())).toEqual([]);
    },
    FAST_TIMEOUT_MS,
  );

  it('the 100,000-hand Rock profile run is opt-in and listed in test:slow', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:slow']?.split(' ')).toContain(THIS_FILE);
    expect(pkg.scripts['test:slow']?.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(pkg.scripts.test?.includes('TLH_SLOW_TESTS')).toBe(false);
    expect(readFileSync(join(REPO_ROOT, THIS_FILE), 'utf8')).toContain(
      "it.runIf(SLOW)(\n    'AC#7 Mixed 6-max 100,000 hands",
    );
  });
});
