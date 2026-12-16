import type { SeatNumber } from '../engine/hand';
import {
  addStyleCounts,
  EMPTY_STYLE_COUNTS,
  handStyleCounts,
  type StatHand,
  type StyleCounts,
} from '../stats/style-stats';
import { observedSnapshot, userAdvice, type AdviseFn } from './advice-check';
import { PLAYTEST_USER_SEAT, type PlayedHand, type PolicyFactory } from './runner';
import { addResult, newTally } from './winrate';

/** Seat 1's river calls in `hand`, in action order: each call's result in big bets (A-1, A-2).
 *  [] for a hand with violations or no result. */
export function riverCallResults(
  hand: PlayedHand,
  seat: SeatNumber = PLAYTEST_USER_SEAT,
): number[] {
  const { result, actions } = hand.final;
  if (hand.violations > 0 || result === null) return [];
  const bb = hand.record.stakes.bigBet;
  const won =
    result.awards
      .flatMap((award) => award.winners)
      .filter((w) => w.seat === seat)
      .reduce((sum, w) => sum + w.amount, 0) +
    (result.returned?.seat === seat ? result.returned.amount : 0);
  const results: number[] = [];
  actions.forEach((action, i) => {
    if (action.seat !== seat || action.street !== 'river' || action.type !== 'call') return;
    const putIn = actions
      .slice(i)
      .filter((a) => a.seat === seat)
      .reduce((sum, a) => sum + a.added, 0);
    results.push((won - putIn) / bb);
  });
  return results;
}

export interface RiverCallSummary {
  readonly calls: number;
  /** null when calls = 0. */
  readonly mean: number | null;
  /** 95% bounds; null when calls < 2. */
  readonly lower: number | null;
  readonly upper: number | null;
}

/** Summary of `results` (big bets): mean, and mean ± 1.96 · s/√n (s with n − 1). */
export function riverCallSummary(results: readonly number[]): RiverCallSummary {
  const tally = newTally();
  for (const result of results) addResult(tally, result);
  const { hands: calls, mean, m2 } = tally;
  if (calls === 0) return { calls, mean: null, lower: null, upper: null };
  if (calls < 2) return { calls, mean, lower: null, upper: null };
  const half = (1.96 * Math.sqrt(m2 / (calls - 1))) / Math.sqrt(calls);
  return { calls, mean, lower: mean - half, upper: mean + half };
}

/** The advice-following seat and its running river-call tally (REQ-114.3). */
export class RiverCallCheck {
  private readonly counts = new Map<SeatNumber, StyleCounts>();
  private readonly results: number[] = [];

  /** PlaytestOptions.userPolicy: seat 1 plays advise(view, observedSnapshot(counts, seat)).move. */
  readonly userPolicy: PolicyFactory;

  constructor(advise: AdviseFn = userAdvice) {
    this.userPolicy = (_code, seat) => (view) =>
      advise(view, observedSnapshot(this.counts, seat)).move;
  }

  /** After each hand: adds riverCallResults(hand) to the tally, then updates the observed counts (A-3). */
  add(hand: PlayedHand): void {
    this.results.push(...riverCallResults(hand));
    const { result, players } = hand.final;
    if (hand.violations === 0 && result !== null) {
      const statHand: StatHand = {
        seats: hand.record.seats,
        actions: hand.final.actions,
        board: hand.final.board,
        result,
      };
      for (const { seat } of hand.record.seats) {
        const total = this.counts.get(seat) ?? EMPTY_STYLE_COUNTS;
        this.counts.set(seat, addStyleCounts(total, handStyleCounts(statHand, seat)));
      }
    }
    // A-3: the runner replaces exactly these bots before the next hand, so their counts go now.
    if (hand.record.game === 'cash' && hand.lineUp !== undefined) {
      for (const { seat, kind } of hand.lineUp) {
        const stack = players.find((p) => p.seat === seat)?.stack ?? 0;
        if (kind === 'bot' && stack === 0) this.counts.delete(seat);
      }
    }
  }

  summary(): RiverCallSummary {
    return riverCallSummary(this.results);
  }
}

const signed = (value: number | null): string => {
  if (value === null) return 'n/a';
  const text = value.toFixed(2);
  return text.startsWith('-') ? text : `+${text}`;
};

/** The report lines (whole lines) and whether the REQ-114.3 bar passed (mean !== null && mean >= 0). */
export function formatRiverCallReport(summary: RiverCallSummary): {
  readonly text: string;
  readonly passed: boolean;
} {
  const { calls, mean, lower, upper } = summary;
  const passed = mean !== null && mean >= 0;
  const verdict = passed
    ? 'River call check: passed (REQ-114.3: mean at least 0)'
    : mean === null
      ? 'River call check: failed, no river calls of a bot bet or raise (REQ-114.3)'
      : `River call check: failed, mean ${signed(mean)} big bets per call is below 0 (REQ-114.3)`;
  const text =
    `River calls: seat 1 follows the advice, ${calls} river calls of a bot bet or raise, mean ${signed(mean)} big bets per call, 95% CI ${signed(lower)} to ${signed(upper)} (result = seat 1's net chips from the call to the end of the hand)\n` +
    `${verdict}\n`;
  return { text, passed };
}
