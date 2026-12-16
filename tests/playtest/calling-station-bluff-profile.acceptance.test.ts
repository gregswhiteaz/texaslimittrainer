// TASK-16.14: any Calling station bluff fails every --check-styles run with a Calling station seat (REQ-111.5, .8).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BluffTrace } from '../../src/bots/bluff';
import { seatLineUp } from '../../src/bots/lineup';
import type { StyleName } from '../../src/bots/style';
import type { DecisionSink } from '../../src/playtest/bet-record';
import {
  EMPTY_BLUFF_TALLY,
  FORBIDDEN_BLUFFS,
  judgeForbiddenBluffs,
  NO_BLUFFS,
  type BluffTally,
} from '../../src/playtest/bluff-check';
import { main } from '../../src/playtest/cli';
import { seatStylesPolicyFactory } from '../../src/playtest/policy';
import type { PolicyFactory } from '../../src/playtest/runner';
import { STYLE_BANDS, type Band, type StyleBandTable } from '../../src/playtest/style-check';
import { REPO_ROOT } from '../support/sandbox';

const FAST_TIMEOUT_MS = 240_000;
const THIS_FILE = 'tests/playtest/calling-station-bluff-profile.acceptance.test.ts';
const BOTS_FILE = 'tests/bots/calling-station-bluff.acceptance.test.ts';
const WIDE: Band = [0, 100];
const mixed6 = (hands: number): string[] =>
  `--hands ${hands} --seed 42 --lineup mixed --size 6 --check-styles`.split(' ');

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
const bluffsLine = (lines: readonly string[], style: StyleName) =>
  lines.find((line) => line.startsWith(`Bluffs: ${style}, `)) ?? '';

type Relabel = 'semi-bluffs' | 'river bluffs';
/** The bluff trace a relabel gives a Calling station bet or raise, or null when it leaves the decision alone. */
const RELABEL: Record<Relabel, (street: string, type: string) => BluffTrace | null> = {
  'semi-bluffs': (street, type) =>
    (street === 'flop' || street === 'turn') && (type === 'bet' || type === 'raise')
      ? { reason: 'semi-bluff', breakEvenFoldRate: 0 }
      : null,
  'river bluffs': (street, type) =>
    street === 'river' && type === 'bet'
      ? { reason: 'river bluff', foldChance: 0, breakEvenFoldRate: 0 }
      : null,
};

/** The Mixed 6-max line-up's policies with the first matching Calling station decision traced as `relabel`;
 *  `count()` is how many were relabelled. */
function relabelling(relabel: Relabel) {
  const base = seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1));
  let relabelled = 0;
  const makePolicy: PolicyFactory = (code, seat, sink) => {
    const wrapped: DecisionSink | undefined =
      sink === undefined
        ? undefined
        : (trace) => {
            const bluff =
              trace.style === 'Calling station' && relabelled === 0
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

describe('Calling station never bluffs (TASK-16.14, REQ-111.5)', () => {
  it(
    'AC#4 one recorded Calling station bluff prints an Outside band line and exits 1',
    () => {
      const judge = (style: StyleName, counts: Partial<BluffTally>) =>
        judgeForbiddenBluffs(new Map([[style, { ...EMPTY_BLUFF_TALLY, ...counts }]]), NO_BLUFFS);
      expect(judge('Calling station', { semiBluffs: 1 })).toEqual([
        'Outside band: Calling station semi-bluffs 1 (must be 0)',
      ]);
      expect(judge('Calling station', { continuationBetBluffs: 1 })).toEqual([
        'Outside band: Calling station continuation-bet bluffs 1 (must be 0)',
      ]);
      expect(judge('Calling station', { riverBluffs: 1 })).toEqual([
        'Outside band: Calling station river bluffs 1 (must be 0)',
      ]);
      expect(judge('Calling station', {})).toEqual([]);
      const all = { continuationBetBluffs: 1, semiBluffs: 1, riverBluffs: 1 };
      for (const style of ['TAG', 'Maniac', 'Rock'] as const) {
        expect(judge(style, all), style).toEqual([]);
      }
      expect([...NO_BLUFFS.keys()]).toEqual(['Calling station']);
      expect([...FORBIDDEN_BLUFFS.keys()]).toEqual(['Rock']);

      const clean = capture(mixed6(300), wideBands());
      expect(clean.err).toBe('');
      expect(clean.code).toBe(0);
      expect(outsideLines(clean.lines)).toEqual([]);

      for (const relabel of Object.keys(RELABEL) as Relabel[]) {
        let hands = 300;
        let seam = relabelling(relabel);
        let run = capture(mixed6(hands), wideBands(), seam.makePolicy);
        while (seam.count() === 0 && hands < 3_000) {
          hands += 300;
          seam = relabelling(relabel);
          run = capture(mixed6(hands), wideBands(), seam.makePolicy);
        }
        expect(seam.count(), relabel).toBe(1);
        expect(run.err, relabel).toBe('');
        expect(run.code, relabel).toBe(1);
        expect(run.lines, relabel).toContain('Invariant violations: 0');
        expect(run.lines, relabel).toContain('Style check: failed');
        const semi = relabel === 'semi-bluffs' ? 1 : 0;
        const river = relabel === 'river bluffs' ? 1 : 0;
        expect(bluffsLine(run.lines, 'Calling station'), relabel).toContain(
          `Bluffs: Calling station, continuation-bet bluffs 0, semi-bluffs ${semi}, river bluffs ${river}, `,
        );
        expect(
          run.lines.some(
            (l) => l.startsWith('Bluff audit violation:') && l.includes('style-rule condition'),
          ),
          relabel,
        ).toBe(true);
        expect(outsideLines(run.lines), relabel).toEqual([
          `Outside band: Calling station ${relabel} 1 (must be 0)`,
        ]);
      }
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#3 a Mixed 6-max check run records no Calling station bluffs',
    () => {
      const run = capture(mixed6(3_000), wideBands());
      expect(run.err).toBe('');
      expect(run.code).toBe(0);
      expect(run.lines).toContain('Style check: passed');
      expect(run.lines).toContain('Invariant violations: 0');
      expect(outsideLines(run.lines)).toEqual([]);
      expect(bluffsLine(run.lines, 'Calling station')).toContain(
        'continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0,',
      );
      const tag =
        /^Bluffs: TAG, continuation-bet bluffs (\d+), semi-bluffs (\d+), river bluffs (\d+),/.exec(
          bluffsLine(run.lines, 'TAG'),
        );
      expect(tag).not.toBeNull();
      const total = (tag as RegExpExecArray).slice(1).reduce((sum, n) => sum + Number(n), 0);
      expect(total).toBeGreaterThan(0);
      expect(run.lines.some((l) => l.startsWith('Bluff limits: Calling station'))).toBe(false);
    },
    FAST_TIMEOUT_MS,
  );

  it('the 100,000-hand Mixed run stays in the opt-in slow group', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const slow = pkg.scripts['test:slow'] ?? '';
    expect(slow.startsWith('TLH_SLOW_TESTS=1 ')).toBe(true);
    expect(slow.split(' ')).toContain('tests/playtest/rock-bluff-profile.acceptance.test.ts');
    expect(slow.split(' ')).toContain('tests/playtest/maniac-bluff-profile.acceptance.test.ts');
    expect(slow.split(' ')).not.toContain(THIS_FILE);
    expect(slow.split(' ')).not.toContain(BOTS_FILE);
    expect(pkg.scripts.test?.includes('TLH_SLOW_TESTS')).toBe(false);
    const big = ['100', '000'];
    for (const file of [THIS_FILE, BOTS_FILE]) {
      const text = readFileSync(join(REPO_ROOT, file), 'utf8');
      expect(text.includes(big.join('')), file).toBe(false);
      expect(text.includes(big.join('_')), file).toBe(false);
    }
  });
});
