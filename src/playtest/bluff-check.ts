import type { StyleName } from '../bots/style';
import type { BetRecord } from './bet-record';
import type { PlayedHand } from './runner';
import {
  bandText,
  countedSeatStyles,
  roundStat,
  STYLE_ORDER,
  type Band,
  type StyleBands,
} from './style-check';

/** One style's bluff counts over a playtest run (REQ-111.8, REQ-112.2). */
export interface BluffTally {
  readonly continuationBetBluffs: number;
  readonly semiBluffs: number;
  /** Semi-bluffs that were raises (REQ-111.2). */
  readonly semiBluffRaises: number;
  readonly riverBluffs: number;
  /** River bets (not raises), value and bluff (A-1). */
  readonly riverBets: number;
  /** Heads-up flops where the style made the last preflop raise and no one bet before its turn (A-2). */
  readonly headsUpFlops: number;
  /** Those flops where its first action was a bet. */
  readonly headsUpBets: number;
  /** Continuation-bet and river bluffs. */
  readonly pureBluffs: number;
  /** Pure bluffs whose hand the bluffer won by a fold-out (A-3). */
  readonly pureBluffsWon: number;
  /** Sum of the pure bluffs' breakEvenFoldRate (0..1). */
  readonly breakEvenTotal: number;
}
export const EMPTY_BLUFF_TALLY: BluffTally = Object.freeze({
  continuationBetBluffs: 0,
  semiBluffs: 0,
  semiBluffRaises: 0,
  riverBluffs: 0,
  riverBets: 0,
  headsUpFlops: 0,
  headsUpBets: 0,
  pureBluffs: 0,
  pureBluffsWon: 0,
  breakEvenTotal: 0,
});

/** Percent values (0..100), unrounded; null when the denominator is 0. */
export interface BluffFigures {
  readonly riverBluffShare: number | null;
  readonly headsUpCbetRate: number | null;
  readonly wonWithoutShowdown: number | null;
  readonly meanBreakEvenFoldRate: number | null;
}

const share = (part: number, whole: number): number | null =>
  whole === 0 ? null : (100 * part) / whole;

export function bluffFigures(tally: BluffTally): BluffFigures {
  return {
    riverBluffShare: share(tally.riverBluffs, tally.riverBets),
    headsUpCbetRate: share(tally.headsUpBets, tally.headsUpFlops),
    wonWithoutShowdown: share(tally.pureBluffsWon, tally.pureBluffs),
    meanBreakEvenFoldRate: share(tally.breakEvenTotal, tally.pureBluffs),
  };
}

type MutableTally = { -readonly [K in keyof BluffTally]: BluffTally[K] };

/** Per-style bluff tallies of a playtest run, fed bet records (onBet) and then each PlayedHand (add). */
export class BluffCheck {
  private readonly tallyOf = new Map<StyleName, MutableTally>();
  private buffer: BetRecord[] = [];

  /** Buffers one record of the hand being played (pass as PlaytestSeams.onBet). */
  readonly onBet = (record: BetRecord): void => {
    this.buffer.push(record);
  };

  /** Counts `hand` and the records buffered since the last add, then clears the buffer either way.
   *  A violating or abandoned hand counts nothing (A-6). */
  add(hand: PlayedHand): void {
    const records = this.buffer;
    this.buffer = [];
    const seats = countedSeatStyles(hand);
    const result = hand.final.result;
    if (seats === null || result === null) return;
    for (const style of seats.values()) this.tally(style);
    for (const record of records) {
      // A traced bluff that was not a bet or raise is the audit's concern, never a tally (TASK-16.10 A-5).
      if (record.action.type !== 'bet' && record.action.type !== 'raise') continue;
      const t = this.tally(record.style);
      if (record.reason === 'continuation-bet bluff') t.continuationBetBluffs++;
      else if (record.reason === 'semi-bluff') {
        t.semiBluffs++;
        if (record.action.type === 'raise') t.semiBluffRaises++;
      } else if (record.reason === 'river bluff') t.riverBluffs++;
      if (record.street === 'river' && record.action.type === 'bet') t.riverBets++;
      if (record.reason === 'continuation-bet bluff' || record.reason === 'river bluff') {
        t.pureBluffs++;
        t.breakEvenTotal += record.breakEvenFoldRate ?? 0;
        const won = result.awards.some((award) =>
          award.winners.some((w) => w.seat === record.seat),
        );
        if (result.endedBy === 'fold' && won) t.pureBluffsWon++;
      }
    }
    this.countHeadsUpFlop(hand, seats);
  }

  /** One entry per seated style (≥ 1 counted seat), insertion order; zero tallies included. */
  tallies(): ReadonlyMap<StyleName, BluffTally> {
    return this.tallyOf;
  }

  private tally(style: StyleName): MutableTally {
    let t = this.tallyOf.get(style);
    if (t === undefined) {
      t = { ...EMPTY_BLUFF_TALLY };
      this.tallyOf.set(style, t);
    }
    return t;
  }

  /** A-2: the last preflop raiser's first flop action, when it had exactly one live opponent and no one bet
   *  the flop before it. */
  private countHeadsUpFlop(hand: PlayedHand, seats: ReadonlyMap<number, StyleName>): void {
    const acts = hand.final.actions;
    const raiser = acts.findLast((a) => a.street === 'preflop' && a.type === 'raise')?.seat;
    const style = raiser === undefined ? undefined : seats.get(raiser);
    if (style === undefined) return;
    const i = acts.findIndex((a) => a.street === 'flop' && a.seat === raiser);
    if (i < 0) return;
    const before = acts.slice(0, i);
    if (before.some((a) => a.street === 'flop' && a.type === 'bet')) return;
    const live = hand.record.seats.filter(
      ({ seat }) => seat !== raiser && !before.some((a) => a.seat === seat && a.type === 'fold'),
    ).length;
    if (live !== 1) return;
    const t = this.tally(style);
    t.headsUpFlops++;
    if (acts[i]?.type === 'bet') t.headsUpBets++;
  }
}

const figure = (value: number | null, part: number, whole: number): string =>
  value === null ? 'n/a' : `${(roundStat(value) as number).toFixed(1)}% (${part}/${whole})`;

/** Bands per judged style; a style missing from the map, or a band left undefined, is not judged.
 *  pureBluffProfit: judge REQ-112.1 (won without showdown ≥ mean break-even fold rate) for that style. */
export type JudgedBluffBands = ReadonlyMap<
  StyleName,
  Pick<StyleBands, 'riverBluffShare' | 'headsUpCbetRate'> & { readonly pureBluffProfit?: true }
>;

const JUDGED_FIGURES = [
  ['riverBluffShare', 'river bluff share'],
  ['headsUpCbetRate', 'heads-up c-bet rate'],
] as const;

const valueText = (value: number | null): string =>
  value === null ? 'n/a' : `${value.toFixed(1)}%`;
const isOutside = (value: number | null, [low, high]: Band): boolean =>
  value === null || value < low || value > high;

/** `Outside band: <style> <label> <value> (band lo-hi%)` for each judged figure outside its band (one-decimal
 *  value, inclusive edges; n/a is outside), styles in STYLE_ORDER. Styles with no tally are skipped. */
export function judgeBluffBands(
  tallies: ReadonlyMap<StyleName, BluffTally>,
  judged: JudgedBluffBands,
): string[] {
  const outside: string[] = [];
  for (const style of STYLE_ORDER) {
    const t = tallies.get(style);
    const bands = judged.get(style);
    if (t === undefined || bands === undefined) continue;
    const f = bluffFigures(t);
    for (const [key, label] of JUDGED_FIGURES) {
      const band = bands[key];
      if (band === undefined) continue;
      const value = roundStat(f[key]);
      if (isOutside(value, band)) {
        outside.push(`Outside band: ${style} ${label} ${valueText(value)} ${bandText(band)}`);
      }
    }
  }
  return outside;
}

/** For each style with a tally and `pureBluffProfit` set, in STYLE_ORDER: an `Outside band:` line when its
 *  one-decimal share of pure bluffs won without showdown is below its one-decimal mean break-even fold rate,
 *  or either is n/a (REQ-112.1). */
export function judgePureBluffProfit(
  tallies: ReadonlyMap<StyleName, BluffTally>,
  judged: JudgedBluffBands,
): string[] {
  const outside: string[] = [];
  for (const style of STYLE_ORDER) {
    const t = tallies.get(style);
    if (t === undefined || judged.get(style)?.pureBluffProfit !== true) continue;
    const f = bluffFigures(t);
    const won = roundStat(f.wonWithoutShowdown);
    const mean = roundStat(f.meanBreakEvenFoldRate);
    if (won === null || mean === null || won < mean) {
      outside.push(
        `Outside band: ${style} pure bluffs won without showdown ${figure(f.wonWithoutShowdown, t.pureBluffsWon, t.pureBluffs)}, ` +
          `must be at least the mean break-even fold rate ${valueText(mean)} (REQ-112.1)`,
      );
    }
  }
  return outside;
}

/** A bluff count a style must never have (REQ-111.2). */
export type ForbiddenBluff =
  'continuationBetBluffs' | 'semiBluffs' | 'riverBluffs' | 'semiBluffRaises';
/** Per style, the bluff counts that must be 0 on a --check-styles run. */
export const FORBIDDEN_BLUFFS: ReadonlyMap<StyleName, readonly ForbiddenBluff[]> = new Map([
  ['Rock', ['continuationBetBluffs', 'riverBluffs', 'semiBluffRaises']],
]);
/** Styles that never bluff: every bluff count must be 0 on a --check-styles run; no Bluff limits line (REQ-111.5). */
export const NO_BLUFFS: ReadonlyMap<StyleName, readonly ForbiddenBluff[]> = new Map([
  ['Calling station', ['continuationBetBluffs', 'semiBluffs', 'riverBluffs']],
]);
const FORBIDDEN_LABEL: Readonly<Record<ForbiddenBluff, string>> = {
  continuationBetBluffs: 'continuation-bet bluffs',
  semiBluffs: 'semi-bluffs',
  riverBluffs: 'river bluffs',
  semiBluffRaises: 'semi-bluff raises',
};

/** `Bluff limits: <style>, <label> <n>, … (each must be 0)` per seated style with forbidden bluffs, in
 *  STYLE_ORDER. */
export function bluffLimitLines(
  tallies: ReadonlyMap<StyleName, BluffTally>,
  forbidden: ReadonlyMap<StyleName, readonly ForbiddenBluff[]> = FORBIDDEN_BLUFFS,
): string[] {
  const lines: string[] = [];
  for (const style of STYLE_ORDER) {
    const t = tallies.get(style);
    const keys = forbidden.get(style);
    if (t === undefined || keys === undefined) continue;
    const counts = keys.map((key) => `${FORBIDDEN_LABEL[key]} ${t[key]}`).join(', ');
    lines.push(`Bluff limits: ${style}, ${counts} (each must be 0)`);
  }
  return lines;
}

/** `Outside band: <style> <label> <n> (must be 0)` for each forbidden bluff count above 0, in STYLE_ORDER. */
export function judgeForbiddenBluffs(
  tallies: ReadonlyMap<StyleName, BluffTally>,
  forbidden: ReadonlyMap<StyleName, readonly ForbiddenBluff[]> = FORBIDDEN_BLUFFS,
): string[] {
  const outside: string[] = [];
  for (const style of STYLE_ORDER) {
    const t = tallies.get(style);
    for (const key of forbidden.get(style) ?? []) {
      if (t !== undefined && t[key] > 0) {
        outside.push(`Outside band: ${style} ${FORBIDDEN_LABEL[key]} ${t[key]} (must be 0)`);
      }
    }
  }
  return outside;
}

const PASS_BAR = '(REQ-112.1 pass bar: won without showdown must be at least the mean)';

/** The bluff block (whole lines); '' when `tallies` is empty. Styles in STYLE_ORDER. A judged figure gains
 *  ` (band lo-hi%)`; a style flagged `pureBluffProfit` ends with the REQ-112.1 pass bar instead of
 *  `(reported, no pass bar)`. */
export function formatBluffReport(
  tallies: ReadonlyMap<StyleName, BluffTally>,
  judged: JudgedBluffBands = new Map(),
): string {
  if (tallies.size === 0) return '';
  const lines = [
    'Bluff stats: river bluff share = river bluffs / river bets; heads-up c-bet rate = flop bets / flops where the style made the last preflop raise, had one live opponent and no one bet before its turn; pure bluffs = continuation-bet and river bluffs',
  ];
  for (const style of STYLE_ORDER) {
    const t = tallies.get(style);
    if (t === undefined) continue;
    const f = bluffFigures(t);
    const bands = judged.get(style);
    const banded = (text: string, band: Band | undefined): string =>
      band === undefined ? text : `${text} ${bandText(band)}`;
    const mean = valueText(roundStat(f.meanBreakEvenFoldRate));
    const bar = bands?.pureBluffProfit === true ? PASS_BAR : '(reported, no pass bar)';
    lines.push(
      `Bluffs: ${style}, continuation-bet bluffs ${t.continuationBetBluffs}, semi-bluffs ${t.semiBluffs}, river bluffs ${t.riverBluffs}, ` +
        `river bluff share ${banded(figure(f.riverBluffShare, t.riverBluffs, t.riverBets), bands?.riverBluffShare)}, ` +
        `heads-up c-bet rate ${banded(figure(f.headsUpCbetRate, t.headsUpBets, t.headsUpFlops), bands?.headsUpCbetRate)}, ` +
        `pure bluffs won without showdown ${figure(f.wonWithoutShowdown, t.pureBluffsWon, t.pureBluffs)}, ` +
        `mean break-even fold rate ${mean} ${bar}`,
    );
  }
  return lines.map((line) => `${line}\n`).join('');
}
