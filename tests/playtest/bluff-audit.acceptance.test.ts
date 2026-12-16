// TASK-16.10: the --check-styles bluff audit (REQ-110.1-.5) over real seeded runs, with injected rule breaks.
import { describe, expect, it } from 'vitest';
import { classifyCombo } from '../../src/advice/ranges';
import {
  breakEvenFoldRate,
  checkedThisStreet,
  madeLastPreflopRaise,
  type StyleDecision,
} from '../../src/bots/bluff';
import { seatLineUp } from '../../src/bots/lineup';
import type { StyleName } from '../../src/bots/style';
import type { Action } from '../../src/engine/hand';
import type { PlayerView } from '../../src/engine/player-view';
import type { BetRecord, DecisionTrace } from '../../src/playtest/bet-record';
import { main } from '../../src/playtest/cli';
import { seatStylesPolicyFactory } from '../../src/playtest/policy';
import type { PolicyFactory } from '../../src/playtest/runner';
import { STYLE_BANDS, type Band, type StyleBandTable } from '../../src/playtest/style-check';

const FAST_TIMEOUT_MS = 240_000;
const WIDE: Band = [0, 100];
const mixed6 = (hands: number, check = true): string[] =>
  `--hands ${hands} --seed 42 --lineup mixed --size 6${check ? ' --check-styles' : ''}`.split(' ');

function capture(argv: string[], bands?: StyleBandTable, makePolicy?: PolicyFactory) {
  let out = '';
  let err = '';
  const records: BetRecord[] = [];
  const seams = {
    ...(makePolicy === undefined ? {} : { makePolicy }),
    onBet: (r: BetRecord) => records.push(r),
  };
  const code = main(argv, { out: (t) => (out += t), err: (t) => (err += t) }, seams, bands);
  return { code, out, err, lines: out.split('\n'), records };
}

/** Every VPIP/PFR/aggression band [0, 100] and no bluff bands. */
function wideBands(): StyleBandTable {
  const table = {} as Record<StyleName, StyleBandTable[StyleName]>;
  for (const style of Object.keys(STYLE_BANDS) as StyleName[]) {
    table[style] = { vpip: WIDE, pfr: WIDE, aggression: WIDE };
  }
  return table;
}

const violationLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Bluff audit violation:'));
const auditLines = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Bluff audit'));

const live = (view: PlayerView): number =>
  view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
const betsOnStreet = (view: PlayerView): number =>
  view.actions.filter((a) => a.street === view.street && (a.type === 'bet' || a.type === 'raise'))
    .length;
const handClass = (view: PlayerView) => classifyCombo(view.holeCards, view.board);
const legal = (view: PlayerView, type: Action['type']): Action | undefined =>
  view.legalActions.find((a) => a.type === type);

/** The decision to play instead of the TAG's own at a matching spot, or null to leave it. */
type Inject = (trace: DecisionTrace) => StyleDecision | null;

/** The Mixed 6-max line-up's policies with the first TAG decision `inject` matches replaced (played and traced). */
function injecting(inject: Inject) {
  const base = seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1));
  let injected: Action | null = null;
  let count = 0;
  const makePolicy: PolicyFactory = (code, seat, sink) => {
    let pending: DecisionTrace | null = null;
    const policy = base(
      code,
      seat,
      sink === undefined
        ? undefined
        : (trace) => {
            pending = trace;
          },
    );
    return (view) => {
      pending = null;
      const played = policy(view);
      const trace = pending as DecisionTrace | null;
      if (trace === null || sink === undefined) return played;
      if (count === 0 && trace.style === 'TAG') {
        const decision = inject(trace);
        if (decision !== null) {
          count++;
          injected = decision.action;
          sink({ ...trace, decision });
          return decision.action;
        }
      }
      sink(trace);
      return played;
    };
  };
  return { makePolicy, count: () => count, action: () => injected };
}

/** Runs Mixed 6-max check runs of 600, 1,200, … 3,000 hands until `inject` fires. */
function injectedRun(inject: Inject) {
  let hands = 600;
  let seam = injecting(inject);
  let run = capture(mixed6(hands), wideBands(), seam.makePolicy);
  while (seam.count() === 0 && hands < 3_000) {
    hands += 600;
    seam = injecting(inject);
    run = capture(mixed6(hands), wideBands(), seam.makePolicy);
  }
  expect(seam.count()).toBe(1);
  const record = run.records.find((r) => r.action === seam.action());
  expect(record).toBeDefined();
  const { hand, actionNumber, seat } = record as BetRecord;
  return {
    run,
    hands,
    prefix: `Bluff audit violation: hand ${hand}, player action ${actionNumber}, seat ${seat} TAG`,
  };
}

function expectOneViolation(run: ReturnType<typeof capture>, line: string) {
  expect(run.err).toBe('');
  expect(run.code).toBe(1);
  expect(run.lines).toContain('Invariant violations: 0');
  expect(run.lines).toContain('Style check: failed');
  expect(violationLines(run.lines)).toEqual([line]);
  const summary = run.lines.filter((l) => /^Bluff audit: \d+ bluffs? audited/.test(l));
  expect(summary).toHaveLength(1);
  expect(summary[0]).toMatch(/, 1 violation$/);
}

describe('Bluff audit (TASK-16.10, REQ-110)', () => {
  it(
    'AC#1 a Mixed 6-max check run audits every recorded bluff and reports 0 violations',
    () => {
      const run = capture(mixed6(3_000), wideBands());
      expect(run.err).toBe('');
      expect(run.code).toBe(0);
      expect(run.lines).toContain('Invariant violations: 0');
      expect(run.lines).toContain('Style check: passed');
      expect(violationLines(run.lines)).toEqual([]);
      const n = run.records.filter((r) => r.reason !== 'value').length;
      expect(n).toBeGreaterThan(0);
      expect(auditLines(run.lines)).toEqual([`Bluff audit: ${n} bluffs audited, 0 violations`]);
      const limits = run.lines.findIndex((l) => l.startsWith('Bluff limits: Rock, '));
      expect(limits).toBeGreaterThan(0);
      expect(run.lines[limits + 1]).toBe(`Bluff audit: ${n} bluffs audited, 0 violations`);

      const tag = capture('--hands 300 --seed 42 --size 6 --check-styles'.split(' '), wideBands());
      expect(tag.err).toBe('');
      expect(tag.code).toBe(0);
      const style = tag.lines.findIndex((l) => l.startsWith('Style: TAG, '));
      expect(style).toBeGreaterThan(0);
      expect(tag.lines[style + 1]).toMatch(/^Bluff audit: \d+ bluffs? audited, 0 violations$/);
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#2 an injected TAG river bluff with 3 live opponents names the hand and the live-opponents condition',
    () => {
      const { run, prefix } = injectedRun(({ view, decision }) => {
        const bet = legal(view, 'bet');
        if (view.street !== 'river' || decision.value.type !== 'check' || bet === undefined)
          return null;
        const cls = handClass(view);
        if ((cls !== 'air' && cls !== 'draw') || live(view) !== 3) return null;
        return {
          action: bet,
          value: decision.value,
          bluff: {
            reason: 'river bluff',
            foldChance: 1,
            breakEvenFoldRate: breakEvenFoldRate(view, bet),
          },
        };
      });
      expectOneViolation(
        run,
        `${prefix} river bluff, live-opponents condition: 3 live opponents, at most 2`,
      );
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#2 an injected c-bet bluff with a Pair hand names the hand and the hand-class condition',
    () => {
      const { run, prefix } = injectedRun(({ view, decision }) => {
        const bet = legal(view, 'bet');
        if (view.street !== 'flop' || decision.value.type !== 'check' || bet === undefined)
          return null;
        if (betsOnStreet(view) !== 0 || !madeLastPreflopRaise(view)) return null;
        if (handClass(view) !== 'pair' || live(view) > 2) return null;
        return {
          action: bet,
          value: decision.value,
          bluff: {
            reason: 'continuation-bet bluff',
            foldChance: 1,
            breakEvenFoldRate: breakEvenFoldRate(view, bet),
          },
        };
      });
      expectOneViolation(
        run,
        `${prefix} continuation-bet bluff, hand-class condition: hand class pair, needs air`,
      );
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#3 an injected pure bluff below its break-even fold rate names the fold-chance condition',
    () => {
      let be = 0;
      const { run, prefix } = injectedRun(({ view, decision }) => {
        const bet = legal(view, 'bet');
        if (view.street !== 'river' || decision.value.type !== 'check' || bet === undefined)
          return null;
        const cls = handClass(view);
        if ((cls !== 'air' && cls !== 'draw') || live(view) > 2) return null;
        be = breakEvenFoldRate(view, bet);
        return {
          action: bet,
          value: decision.value,
          bluff: { reason: 'river bluff', foldChance: be / 2, breakEvenFoldRate: be },
        };
      });
      expect(be).toBeGreaterThan(0);
      expectOneViolation(
        run,
        `${prefix} river bluff, fold-chance condition: fold chance ${((100 * be) / 2).toFixed(1)}% below break-even fold rate ${(100 * be).toFixed(1)}%`,
      );
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#4 an injected bluff after a check on the same street names the check-raise condition',
    () => {
      let street = '';
      const { run, prefix } = injectedRun(({ view, decision }) => {
        const raise = legal(view, 'raise');
        if (view.street !== 'flop' && view.street !== 'turn') return null;
        if (!checkedThisStreet(view) || betsOnStreet(view) !== 1 || raise === undefined)
          return null;
        if (decision.value.type !== 'call' && decision.value.type !== 'fold') return null;
        if (handClass(view) !== 'draw' || live(view) > 2) return null;
        street = view.street;
        return {
          action: raise,
          value: decision.value,
          bluff: { reason: 'semi-bluff', breakEvenFoldRate: breakEvenFoldRate(view, raise) },
        };
      });
      expectOneViolation(
        run,
        `${prefix} semi-bluff, check-raise condition: the seat already checked on the ${street}`,
      );
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'AC#5 a bluff whose value decision was a bet, or a bluff rule that called, names the value-decision condition',
    () => {
      const bet = injectedRun(({ view, decision }) => {
        const move = legal(view, 'bet');
        if (view.street !== 'flop' && view.street !== 'turn') return null;
        if (betsOnStreet(view) !== 0 || checkedThisStreet(view)) return null;
        if (decision.value.type !== 'check' || move === undefined) return null;
        if (handClass(view) !== 'draw' || live(view) > 2) return null;
        return {
          action: move,
          value: move,
          bluff: { reason: 'semi-bluff', breakEvenFoldRate: breakEvenFoldRate(view, move) },
        };
      });
      expectOneViolation(
        bet.run,
        `${bet.prefix} semi-bluff, value-decision condition: value decision bet, must be check, call or fold`,
      );

      /** The first TAG flop or turn call facing one bet with a Draw, played as the call and traced with `bluff`. */
      const callSpot =
        (bluff: boolean): Inject =>
        ({ view, decision }) => {
          if (view.street !== 'flop' && view.street !== 'turn') return null;
          if (betsOnStreet(view) !== 1 || checkedThisStreet(view)) return null;
          if (decision.value.type !== 'call') return null;
          if (handClass(view) !== 'draw' || live(view) > 2) return null;
          const call = decision.value;
          return {
            action: call,
            value: call,
            bluff: bluff ? { reason: 'semi-bluff', breakEvenFoldRate: 0 } : null,
          };
        };
      const call = injectedRun(callSpot(true));
      expect(call.run.records.some((r) => r.action.type === 'call')).toBe(true);
      expectOneViolation(
        call.run,
        `${call.prefix} semi-bluff, value-decision condition: the semi-bluff rule made a call`,
      );

      const seam = injecting(callSpot(false));
      const plain = capture(mixed6(call.hands), wideBands(), seam.makePolicy);
      expect(seam.count()).toBe(1);
      expect(plain.code).toBe(0);
      expect(plain.records.some((r) => r.action.type === 'call')).toBe(false);
      const tagBluffs = (lines: readonly string[]) =>
        lines.find((l) => l.startsWith('Bluffs: TAG, '));
      expect(tagBluffs(call.run.lines)).toBeDefined();
      expect(tagBluffs(call.run.lines)).toBe(tagBluffs(plain.lines));
    },
    FAST_TIMEOUT_MS,
  );

  it(
    'the bluff audit line prints on check runs only, after the style and limit lines',
    () => {
      const check = capture(mixed6(300));
      expect(check.err).toBe('');
      const limits = check.lines.findIndex((l) => l.startsWith('Bluff limits: Rock, '));
      expect(limits).toBeGreaterThan(0);
      expect(check.lines[limits + 1]).toMatch(/^Bluff audit: \d+ bluffs? audited, 0 violations$/);
      const lastBluffs = check.lines.findLastIndex((l) => l.startsWith('Bluffs: '));
      expect(check.lines[lastBluffs + 1]).toMatch(/^Style stats: /);

      const plain = capture(mixed6(300, false));
      expect(plain.err).toBe('');
      expect(plain.code).toBe(0);
      expect(auditLines(plain.lines)).toEqual([]);
      const lastStyle = plain.lines.findLastIndex((l) => l.startsWith('Style: '));
      expect(plain.lines[lastStyle + 1]).toMatch(/^Bot results:/);

      const sng = capture(
        '--hands 300 --seed 42 --lineup mixed --size 6 --game sng --check-styles'.split(' '),
        wideBands(),
      );
      expect(sng.err).toBe('');
      expect(auditLines(sng.lines)).toHaveLength(1);
      expect(auditLines(sng.lines)[0]).toMatch(/^Bluff audit: \d+ bluffs? audited, 0 violations$/);
    },
    FAST_TIMEOUT_MS,
  );
});
