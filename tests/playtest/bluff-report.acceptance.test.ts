import { describe, expect, it } from 'vitest';
import type { StyleName } from '../../src/bots/style';
import type { Action, SeatNumber } from '../../src/engine/hand';
import type { PlayerView, SeatPolicy } from '../../src/engine/player-view';
import type { BetReason, BetRecord } from '../../src/playtest/bet-record';
import { BluffCheck, formatBluffReport } from '../../src/playtest/bluff-check';
import { main, parseArgs } from '../../src/playtest/cli';
import {
  handReplayCode,
  playHand,
  runPlaytest,
  type PlayedHand,
  type PlaytestSeams,
} from '../../src/playtest/runner';
import { roundStat, type StyleBandTable } from '../../src/playtest/style-check';

// About 25 s alone; the full parallel suite can slow it several times over.
const TIMEOUT_MS = 240_000;
const BLUFF_LINE =
  /^Bluffs: (TAG|Calling station|Maniac|Rock), continuation-bet bluffs (\d+), semi-bluffs (\d+), river bluffs (\d+), river bluff share (n\/a|\d+\.\d% \(\d+\/\d+\)), heads-up c-bet rate (n\/a|\d+\.\d% \(\d+\/\d+\)), pure bluffs won without showdown (n\/a|\d+\.\d% \(\d+\/\d+\)), mean break-even fold rate (n\/a|\d+\.\d%) \(reported, no pass bar\)$/;
const STYLES: readonly StyleName[] = ['TAG', 'Calling station', 'Maniac', 'Rock'];

function capture(argv: string[], seams?: PlaytestSeams, bands?: StyleBandTable) {
  let out = '';
  let err = '';
  const code = main(argv, { out: (t) => (out += t), err: (t) => (err += t) }, seams, bands);
  return { code, out, err, lines: out.split('\n') };
}

/** Plain runs shared between tests. */
const shared = new Map<string, ReturnType<typeof capture>>();
function sharedCapture(argv: string[]) {
  const key = argv.join(' ');
  let run = shared.get(key);
  if (run === undefined) {
    run = capture(argv);
    shared.set(key, run);
  }
  return run;
}

const MIXED = ['--hands', '1000', '--seed', '42', '--size', '6', '--lineup', 'mixed'];
const ALL_TAG = ['--hands', '1000', '--seed', '42', '--size', '6'];

interface Collected {
  readonly hand: PlayedHand;
  readonly records: readonly BetRecord[];
}

/** The clean hands of the run `argv` describes, each with its bet records, played with runPlaytest directly. */
const collected = new Map<string, Collected[]>();
function collect(argv: string[]): Collected[] {
  const key = argv.join(' ');
  const cached = collected.get(key);
  if (cached !== undefined) return cached;
  const parsed = parseArgs(argv);
  if (parsed.kind !== 'run') throw new Error('not a run');
  const hands: Collected[] = [];
  let pending: BetRecord[] = [];
  runPlaytest(
    parsed.options,
    (hand) => {
      if (hand.violations === 0 && hand.final.result !== null) {
        hands.push({ hand, records: pending });
      }
      pending = [];
    },
    { onBet: (record) => pending.push(record) },
  );
  collected.set(key, hands);
  return hands;
}

interface PrintedBluffs {
  readonly style: StyleName;
  readonly cbet: number;
  readonly semi: number;
  readonly river: number;
  readonly riverShare: string;
  readonly headsUp: string;
  readonly won: string;
  readonly mean: string;
}

function parseBluffLine(line: string): PrintedBluffs {
  const m = BLUFF_LINE.exec(line);
  if (m === null) throw new Error(`not a bluff line: ${line}`);
  return {
    style: m[1] as StyleName,
    cbet: Number(m[2]),
    semi: Number(m[3]),
    river: Number(m[4]),
    riverShare: m[5] as string,
    headsUp: m[6] as string,
    won: m[7] as string,
    mean: m[8] as string,
  };
}

/** The `Bluffs:` lines that follow the `Bluff stats:` header, checked to be directly followed by `Style stats:`. */
function bluffBlock(lines: readonly string[]): PrintedBluffs[] {
  const start = lines.findIndex((line) => line.startsWith('Bluff stats: '));
  expect(start).toBeGreaterThan(0);
  let end = start + 1;
  while (lines[end]?.startsWith('Bluffs: ')) end++;
  expect(lines[end]).toMatch(/^Style stats: /);
  return lines.slice(start + 1, end).map(parseBluffLine);
}

const styleLineOrder = (lines: readonly string[]) =>
  lines.filter((line) => line.startsWith('Style: ')).map((line) => line.split(',')[0]?.slice(7));

/** Independent rule: the seats that count in a clean hand, with their style. */
function seatStyles(hand: PlayedHand): Map<SeatNumber, StyleName> {
  const result = new Map<SeatNumber, StyleName>();
  for (const { seat } of hand.record.seats) {
    if (hand.lineUp === undefined) {
      result.set(seat, 'TAG');
    } else {
      const s = hand.lineUp.find((l) => l.seat === seat);
      if (s?.kind === 'bot' && s.style !== null) result.set(seat, s.style);
    }
  }
  return result;
}

const pct = (part: number, whole: number) =>
  whole === 0
    ? 'n/a'
    : `${(roundStat((100 * part) / whole) as number).toFixed(1)}% (${part}/${whole})`;

/** Seat `s` picks the first of its scripted types that is legal; then checks, or calls when it can't. */
function typed(types: readonly Action['type'][]): SeatPolicy {
  let next = 0;
  return (view: PlayerView) => {
    const want = types[next];
    if (want !== undefined) {
      next++;
      const action = view.legalActions.find((a) => a.type === want);
      if (action === undefined) throw new Error(`${want} is not legal for seat ${view.seat}`);
      return action;
    }
    return (view.legalActions.find((a) => a.type === 'check') ??
      view.legalActions.find((a) => a.type === 'call')) as Action;
  };
}

/** A 3-seat all-TAG hand, button seat 1, with each seat's scripted action types. */
function scripted(k: number, scripts: Record<SeatNumber, readonly Action['type'][]>): PlayedHand {
  const hand = playHand(handReplayCode(42, k), 3, 1, k, {
    makePolicy: (_code, seat) => typed(scripts[seat] ?? []),
  });
  expect(hand.violations).toBe(0);
  expect(hand.final.result).not.toBeNull();
  return hand;
}

const record = (
  seat: SeatNumber,
  reason: BetReason,
  street: BetRecord['street'],
  type: 'bet' | 'raise' = 'bet',
  breakEvenFoldRate: number | null = reason === 'value' ? null : 0.2,
): BetRecord => ({
  hand: 1,
  actionNumber: 1,
  seat,
  style: 'TAG',
  street,
  action: { seat, type, amount: 8 },
  reason,
  handClass: null,
  liveOpponents: 1,
  betsOnStreet: type === 'bet' ? 0 : 1,
  checkedThisStreet: false,
  valueDecision: type,
  foldChance: null,
  breakEvenFoldRate,
});

const tagLine = (check: BluffCheck) =>
  formatBluffReport(check.tallies())
    .split('\n')
    .find((line) => line.startsWith('Bluffs: TAG, ')) as string;

describe('playtest bluff report (TASK-16.6)', () => {
  it(
    'AC#1 a seeded playtest prints one bluff line per seated style with its bluff counts',
    () => {
      for (const argv of [MIXED, ALL_TAG]) {
        const run = sharedCapture(argv);
        expect(run.code).toBe(0);
        const printed = bluffBlock(run.lines);
        expect(printed.map((p) => p.style)).toEqual(styleLineOrder(run.lines));
        expect(printed.map((p) => p.style)).toEqual(argv === MIXED ? STYLES : ['TAG']);
        const counts = new Map<string, number>();
        for (const { records } of collect(argv)) {
          for (const r of records) {
            const key = `${r.style}|${r.reason}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
        for (const p of printed) {
          expect(p.cbet).toBe(counts.get(`${p.style}|continuation-bet bluff`) ?? 0);
          expect(p.semi).toBe(counts.get(`${p.style}|semi-bluff`) ?? 0);
          expect(p.river).toBe(counts.get(`${p.style}|river bluff`) ?? 0);
        }
        expect(printed.find((p) => p.style === 'TAG')?.cbet).toBeGreaterThan(0);
      }
    },
    TIMEOUT_MS,
  );

  it('AC#2 ten river bets with two river bluffs print a 20.0% river bluff share', () => {
    const hand = playHand(handReplayCode(42, 1), 6, 1, 1);
    expect(hand.violations).toBe(0);
    const check = new BluffCheck();
    for (let i = 0; i < 10; i++) {
      check.onBet(record(2 + (i % 5), i < 2 ? 'river bluff' : 'value', 'river'));
    }
    check.onBet(record(3, 'value', 'river', 'raise'));
    check.add(hand);
    const line = tagLine(check);
    expect(line).toContain('river bluffs 2,');
    expect(line).toContain('river bluff share 20.0% (2/10)');
  });

  it('AC#3 50 heads-up raised flops with 10 opponent leads give a 70.0% c-bet rate', () => {
    const check = new BluffCheck();
    let k = 0;
    const add = (n: number, scripts: Record<SeatNumber, readonly Action['type'][]>) => {
      for (let i = 0; i < n; i++) check.add(scripted(++k, scripts));
    };
    add(10, { 1: ['raise'], 2: ['fold'], 3: ['call', 'bet'] });
    add(28, { 1: ['raise', 'bet'], 2: ['fold'], 3: ['call', 'check'] });
    add(12, { 1: ['raise', 'check'], 2: ['fold'], 3: ['call', 'check'] });
    add(5, { 1: ['raise', 'bet'], 2: ['call', 'check'], 3: ['call', 'check'] });
    expect(tagLine(check)).toContain('heads-up c-bet rate 70.0% (28/40)');
  });

  it('AC#4 three pure bluffs, two won without showdown, print 66.7% and a 20.0% mean break-even fold rate', () => {
    const foldOut = { 1: ['raise'], 2: ['fold'], 3: ['fold'] } as const;
    const a = scripted(1, foldOut);
    const b = scripted(2, foldOut);
    const c = scripted(3, { 1: ['raise'], 2: ['fold'], 3: ['call'] });
    for (const h of [a, b]) {
      expect(h.final.result?.endedBy).toBe('fold');
      expect(h.final.result?.awards.some((w) => w.winners.some((x) => x.seat === 1))).toBe(true);
    }
    expect(c.final.result?.endedBy).toBe('showdown');
    const check = new BluffCheck();
    check.onBet(record(1, 'continuation-bet bluff', 'flop', 'bet', 0.2));
    check.add(a);
    check.onBet(record(1, 'river bluff', 'river', 'bet', 0.25));
    check.add(b);
    check.onBet(record(1, 'river bluff', 'river', 'bet', 0.15));
    check.add(c);
    const line = tagLine(check);
    expect(line).toContain('pure bluffs won without showdown 66.7% (2/3)');
    expect(line).toContain('mean break-even fold rate 20.0%');
  });

  it('AC#5 a figure with no river bets, heads-up raised flops or pure bluffs reads n/a', () => {
    let k = 1;
    let preflop = playHand(handReplayCode(42, k), 6, 1, k);
    while (preflop.final.actions.some((a) => a.street !== 'preflop')) {
      k++;
      preflop = playHand(handReplayCode(42, k), 6, 1, k);
    }
    expect(preflop.violations).toBe(0);
    const empty = new BluffCheck();
    empty.add(preflop);
    expect(tagLine(empty)).toBe(
      'Bluffs: TAG, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share n/a, heads-up c-bet rate n/a, pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)',
    );
    const values = new BluffCheck();
    values.onBet(record(2, 'value', 'river'));
    values.onBet(record(3, 'value', 'river'));
    values.add(preflop);
    expect(tagLine(values)).toBe(
      'Bluffs: TAG, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share 0.0% (0/2), heads-up c-bet rate n/a, pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)',
    );
  });

  it(
    'AC#6 Mixed runs mark the profit figures as reported with no pass bar and they never change the exit code',
    () => {
      const tail =
        /, pure bluffs won without showdown (n\/a|\d+\.\d% \(\d+\/\d+\)), mean break-even fold rate (n\/a|\d+\.\d%) \(reported, no pass bar\)/;
      let wonBelowBreakEven = 0;
      const wide: StyleBandTable = Object.fromEntries(
        STYLES.map((style) => [style, { vpip: [0, 100], pfr: [0, 100], aggression: [0, 100] }]),
      ) as unknown as StyleBandTable;
      for (let seed = 1; seed <= 10; seed++) {
        const argv = ['--hands', '300', '--seed', String(seed), '--size', '6', '--lineup', 'mixed'];
        const run = capture(argv);
        expect(run.code).toBe(0);
        const lines = run.lines.filter((line) => line.startsWith('Bluffs: '));
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) {
          expect(line).toMatch(BLUFF_LINE);
          expect(line).toMatch(
            /mean break-even fold rate (n\/a|\d+\.\d%) \(reported, no pass bar\)$/,
          );
        }
        const tag = parseBluffLine(lines.find((l) => l.startsWith('Bluffs: TAG, ')) as string);
        if (tag.won !== 'n/a' && tag.mean !== 'n/a' && parseFloat(tag.won) < parseFloat(tag.mean)) {
          wonBelowBreakEven++;
        }

        const checked = capture([...argv, '--check-styles'], undefined, wide);
        const passed =
          checked.out.includes('Style check: passed\n') &&
          checked.out.includes('Invariant violations: 0\n');
        expect(checked.code).toBe(passed ? 0 : 1);
        const checkedLines = checked.lines.filter((line) => line.startsWith('Bluffs: '));
        expect(checkedLines.length).toBeGreaterThan(0);
        for (const line of checkedLines) expect(line).toMatch(tail);
      }
      expect(wonBelowBreakEven).toBeGreaterThan(0);
    },
    TIMEOUT_MS,
  );

  it(
    "a real Mixed run's bluff figures match an independent recomputation",
    () => {
      interface Totals {
        riverBets: number;
        riverBluffs: number;
        spots: number;
        spotBets: number;
        pure: number;
        pureWon: number;
        befr: number;
      }
      const totals = new Map<StyleName, Totals>();
      const of = (style: StyleName): Totals => {
        let t = totals.get(style);
        if (t === undefined) {
          t = { riverBets: 0, riverBluffs: 0, spots: 0, spotBets: 0, pure: 0, pureWon: 0, befr: 0 };
          totals.set(style, t);
        }
        return t;
      };
      for (const { hand, records } of collect(MIXED)) {
        const styles = seatStyles(hand);
        const result = hand.final.result as NonNullable<PlayedHand['final']['result']>;
        for (const r of records) {
          const t = of(r.style);
          if (r.street === 'river' && r.action.type === 'bet') t.riverBets++;
          if (r.reason === 'river bluff') t.riverBluffs++;
          if (r.reason === 'river bluff' || r.reason === 'continuation-bet bluff') {
            t.pure++;
            t.befr += r.breakEvenFoldRate as number;
            const winners = result.awards.flatMap((a) => a.winners.map((w) => w.seat));
            if (result.endedBy === 'fold' && winners.includes(r.seat)) t.pureWon++;
          }
        }
        const acts = hand.final.actions;
        let raiser: SeatNumber | null = null;
        for (const a of acts) if (a.street === 'preflop' && a.type === 'raise') raiser = a.seat;
        if (raiser === null || !styles.has(raiser)) continue;
        let folded = new Set<SeatNumber>();
        let opponentBet = false;
        for (const a of acts) {
          if (a.street === 'flop' && a.seat === raiser) {
            const live = hand.record.seats.filter(
              (s) => s.seat !== raiser && !folded.has(s.seat),
            ).length;
            if (live === 1 && !opponentBet) {
              const t = of(styles.get(raiser) as StyleName);
              t.spots++;
              if (a.type === 'bet') t.spotBets++;
            }
            break;
          }
          if (a.type === 'fold') folded = new Set([...folded, a.seat]);
          if (a.street === 'flop' && a.type === 'bet') opponentBet = true;
        }
      }
      const printed = bluffBlock(sharedCapture(MIXED).lines);
      expect(printed.map((p) => p.style)).toEqual(STYLES);
      for (const p of printed) {
        const t = of(p.style);
        expect(p.riverShare).toBe(pct(t.riverBluffs, t.riverBets));
        expect(p.headsUp).toBe(pct(t.spotBets, t.spots));
        expect(p.won).toBe(pct(t.pureWon, t.pure));
        expect(p.mean).toBe(
          t.pure === 0 ? 'n/a' : `${(roundStat((100 * t.befr) / t.pure) as number).toFixed(1)}%`,
        );
      }
      const tag = of('TAG');
      expect(tag.riverBluffs).toBeGreaterThan(0);
      expect(tag.spots).toBeGreaterThan(0);
      expect(tag.pure).toBeGreaterThan(0);
    },
    TIMEOUT_MS,
  );
});
