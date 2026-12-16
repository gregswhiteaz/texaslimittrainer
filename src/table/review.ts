import { chartBasisText, formatPct } from '../advice/explain';
import { GRADE_LABELS, gradeView, type Grade, type GradeResult } from '../advice/grade';
import { handClassOf } from '../advice/hand-class';
import { callOdds, toPct } from '../advice/postflop';
import { chartSpotOf, referenceSizeOf, type PreflopAdvice } from '../advice/preflop';
import {
  ACTION_RANGE_ADVICE,
  approximateLabel,
  shortStackNote,
  type ApproximateLabel,
  type RecommendOptions,
} from '../advice/recommend';
import { RANK_NAMES } from '../advice/explanations';
import { bluffHand, type BluffHand } from '../advice/ranges';
import { cardRank, RANK_CHARS, type Card } from '../engine/cards';
import type { ReplayCode } from '../engine/deck';
import type { Action, ActionRecord, SeatNumber } from '../engine/hand';
import type { PlayerView } from '../engine/player-view';
import { actionLabel } from './action-bar';
import { handName } from './hand-result';
import type { HandRecordDecision } from './hand-record';
import { amountText, type AmountUnit } from './money';
import { opponentLines, type HintCardView } from './hint';
import type { CompletedHand } from './session';
import { positionName } from './table-view';

export type ReviewStreet = 'preflop' | 'flop' | 'turn' | 'river';

export const STREET_LABELS: Readonly<Record<ReviewStreet, string>> = {
  preflop: 'Preflop',
  flop: 'Flop',
  turn: 'Turn',
  river: 'River',
};

export interface ReviewEntry {
  readonly street: ReviewStreet;
  readonly streetLabel: string;
  /** The board in that decision's view (a copy). */
  readonly board: readonly Card[];
  readonly userAction: Action;
  readonly userActionText: string;
  readonly adviceText: string;
  readonly grade: Grade;
  readonly gradeLabel: string;
  readonly result: GradeResult;
}

/** REQ-043.12 as amended by REQ-104.5: true iff the user's only decision in the hand was a preflop fold. */
export function isLonePreflopFold(hand: CompletedHand): boolean {
  const [first, ...rest] = hand.userDecisions;
  return (
    first !== undefined &&
    rest.length === 0 &&
    first.action.type === 'fold' &&
    first.view.street === 'preflop'
  );
}

/** The hand-end rule, before grades are known: false iff the user made no decision or a lone preflop fold
 *  (REQ-043.12). For a lone preflop fold the table then waits for its grade: afterGradedLoneFold (REQ-104). */
export function opensReview(hand: CompletedHand): boolean {
  const [first, ...rest] = hand.userDecisions;
  if (first === undefined) return false;
  return rest.length > 0 || first.action.type !== 'fold' || first.view.street !== 'preflop';
}

export type AfterHandReview = 'panel' | 'badge' | 'none';

/** What the table shows when `hand` ends, before grades are known (REQ-043.8/.11/.12/.13): the panel only with
 *  auto-open on. 'none' for a lone preflop fold, which afterGradedLoneFold decides once graded (REQ-104.5). */
export function afterHandReview(hand: CompletedHand, autoOpen: boolean): AfterHandReview {
  if (!opensReview(hand)) return 'none';
  return autoOpen ? 'panel' : 'badge';
}

/** REQ-104.1/.2/.5: once a hand's stored entries are known. For a lone preflop fold: 'panel' if its grade is
 *  'minor' or 'major' (whatever auto-open), 'deal' if 'correct'. null for any other hand (decided at hand end
 *  by afterHandReview). RangeError('Review needs one stored decision per user decision') if a lone fold's
 *  decisions do not have length 1. */
export function afterGradedLoneFold(
  hand: CompletedHand,
  decisions: readonly HandRecordDecision[],
): 'panel' | 'deal' | null {
  if (!isLonePreflopFold(hand)) return null;
  const [only, ...rest] = decisions;
  if (only === undefined || rest.length > 0) {
    throw new RangeError('Review needs one stored decision per user decision');
  }
  return only.grade.grade === 'correct' ? 'deal' : 'panel';
}

/** The grade summary badge shown instead of the panel when auto-open is off (TASK-9.7). */
export interface ReviewBadge {
  /** "1 Major, 1 Minor" | "3 Major" | "1 Minor" | "All correct". */
  readonly text: string;
  readonly worst: Grade;
  /** `Open hand review: ${text}`. */
  readonly label: string;
}

/** The summary of a hand's grades, in any order. RangeError('A review badge needs at least one grade') if
 *  empty. */
export function reviewBadge(grades: readonly Grade[]): ReviewBadge {
  if (grades.length === 0) throw new RangeError('A review badge needs at least one grade');
  const major = grades.filter((g) => g === 'major').length;
  const minor = grades.filter((g) => g === 'minor').length;
  const parts: string[] = [];
  if (major > 0) parts.push(`${major} Major`);
  if (minor > 0) parts.push(`${minor} Minor`);
  const text = parts.join(', ') || 'All correct';
  const worst: Grade = major > 0 ? 'major' : minor > 0 ? 'minor' : 'correct';
  return { text, worst, label: `Open hand review: ${text}` };
}

/** One entry per user decision, same order. Errors from gradeView propagate (A-5). */
export function reviewEntries(
  hand: CompletedHand,
  options?: RecommendOptions,
): readonly ReviewEntry[] {
  return hand.userDecisions.map(({ view, action, observed }) => {
    // A decision is only ever captured on a betting street.
    const street = view.street as ReviewStreet;
    // The decision-time snapshot, so the review repeats the hint after later hands change the stats (A-5).
    const result = gradeView(
      view,
      action.type,
      observed === undefined ? options : { ...options, observedOpponents: observed },
    );
    return {
      street,
      streetLabel: STREET_LABELS[street],
      board: [...view.board],
      userAction: action,
      userActionText: actionLabel(action),
      adviceText: actionLabel(result.recommendation.move),
      grade: result.grade,
      gradeLabel: GRADE_LABELS[result.grade],
      result,
    };
  });
}

/** The review the user sees: postflop grades against action-based opponent ranges (TASK-7.5). */
export function userReviewEntries(hand: CompletedHand): readonly ReviewEntry[] {
  return reviewEntries(hand, ACTION_RANGE_ADVICE);
}

/** A review entry read from the decision's stored entry (TASK-9.3): nothing is graded again. */
export interface StoredReviewEntry {
  readonly street: ReviewStreet;
  readonly streetLabel: string;
  /** The board in that decision's view (a copy). */
  readonly board: readonly Card[];
  readonly userActionText: string;
  readonly adviceText: string;
  readonly grade: Grade;
  readonly gradeLabel: string;
  /** Preflop (basis 'chart') only: the hint's chart line. */
  readonly chartBasis: string | null;
  /** Postflop only, one decimal with %. */
  readonly equity: string | null;
  readonly requiredEquity: string | null;
  readonly explanation: string;
  readonly opponents: HintCardView['opponents'];
  /** The stored entry it was built from. */
  readonly decision: HandRecordDecision;
  /** approximateLabel(view.players.length); present only when it is not null (REQ-041.1, A-2). */
  readonly approximateLabel?: ApproximateLabel;
  /** shortStackNote(view); present only when it is not null (REQ-041.2, A-2). */
  readonly shortStackNote?: string;
  /** bluffCheckTip(view, action, names, unit); present only when it is not null (REQ-116, TASK-18.3). */
  readonly bluffCheck?: string;
}

/** The chart line of a preflop decision, from the inputs recommendPreflop uses (A-4). */
function chartLine(view: PlayerView, recommended: Action): string {
  const referenceSize = referenceSizeOf(view.players.length);
  return chartBasisText({
    referenceSize,
    position: chartSpotOf(view, referenceSize).position,
    handClass: handClassOf(view.holeCards),
    action: recommended.type as PreflopAdvice,
  });
}

/** Nearest whole number of num ÷ den, halves up, in integers (A-3). */
function oneIn(num: number, den: number): number {
  return Math.floor((2 * num + den) / (2 * den));
}

/**
 * The river bluff-catching tip (REQ-116): only for a call of the river's single bet or raise (A-2), from the
 * view's public actions and the call odds the advice uses, so the bluffing share equals the Required equity.
 * RangeError('Seat <n> is not at the table') if the bettor has no name.
 */
export function bluffCheckTip(
  view: PlayerView,
  action: Action,
  names: ReadonlyMap<SeatNumber, string>,
  unit: AmountUnit = 'dollars',
): string | null {
  if (view.street !== 'river' || action.type !== 'call') return null;
  const { owed, callAmount: c, pot: w } = callOdds(view);
  if (owed <= 0) return null;
  const bets = view.actions.flatMap((a, i) =>
    a.street === 'river' && (a.type === 'bet' || a.type === 'raise') ? [i] : [],
  );
  if (bets.length !== 1) return null;
  const i = bets[0] as number;
  const x = view.actions[i] as ActionRecord;
  const name = names.get(x.seat);
  if (name === undefined) throw new RangeError(`Seat ${x.seat} is not at the table`);
  const b = x.added;
  const p = view.actions.slice(0, i).reduce((sum, a) => sum + a.added, 0);
  const $ = (n: number) => amountText(n, unit);
  const f = formatPct(toPct(b / (p + b)));
  const r = formatPct(toPct(c / (w + c)));
  return (
    `Bluff check: ${name}'s ${$(b)} ${x.type} into ${$(p)} must make you fold ${f} of the time ` +
    `(1 in ${oneIn(p + b, b)}). Calling ${$(c)} to win ${$(w)} pays if ${name} is bluffing at least ${r} ` +
    `of the time (1 in ${oneIn(w + c, c)}).`
  );
}

/** One entry per stored decision, same order. RangeError('Review needs one stored decision per user decision')
 *  if the counts differ or a stored street differs from its decision's view. No grading. */
export function storedReviewEntries(
  hand: CompletedHand,
  decisions: readonly HandRecordDecision[],
  unit: AmountUnit = 'dollars',
): readonly StoredReviewEntry[] {
  if (
    decisions.length !== hand.userDecisions.length ||
    decisions.some((d, i) => d.street !== hand.userDecisions[i]?.view.street)
  ) {
    throw new RangeError('Review needs one stored decision per user decision');
  }
  const names = new Map(hand.seats.map((s) => [s.seat, s.name]));
  return decisions.map((decision, i) => {
    const { view } = hand.userDecisions[i] as { view: PlayerView };
    const { street } = decision;
    const chart = decision.basis === 'chart';
    const label = approximateLabel(view.players.length);
    const note = shortStackNote(view);
    const bluffCheck = bluffCheckTip(view, decision.action, names, unit);
    return {
      street,
      streetLabel: STREET_LABELS[street],
      board: [...view.board],
      userActionText: actionLabel(decision.action, { unit }),
      adviceText: actionLabel(decision.recommended, { unit }),
      grade: decision.grade.grade,
      gradeLabel: GRADE_LABELS[decision.grade.grade],
      chartBasis: chart ? chartLine(view, decision.recommended) : null,
      equity: decision.equityPct === null ? null : formatPct(decision.equityPct),
      requiredEquity:
        decision.requiredEquityPct === null ? null : formatPct(decision.requiredEquityPct),
      explanation: decision.explanation,
      opponents: opponentLines(view, chart ? null : decision.opponentBasis, names),
      decision,
      ...(label === null ? {} : { approximateLabel: label }),
      ...(note === null ? {} : { shortStackNote: note }),
      ...(bluffCheck === null ? {} : { bluffCheck }),
    };
  });
}

/** The review header's summary of the finished hand (TASK-9.4). */
export interface ReviewSummary {
  readonly handNumber: number;
  readonly holeCards: readonly [Card, Card];
  readonly position: string;
  readonly net: number;
  readonly resultText: string;
  readonly replayCode: ReplayCode;
}

/** The user's net chips for the hand: award shares + returned − put in (A-2). */
export function netResult(hand: Pick<CompletedHand, 'userSeat' | 'result' | 'actions'>): number {
  const { userSeat, result } = hand;
  let net = result.returned?.seat === userSeat ? result.returned.amount : 0;
  for (const award of result.awards) {
    for (const w of award.winners) if (w.seat === userSeat) net += w.amount;
  }
  for (const a of hand.actions) if (a.seat === userSeat) net -= a.added;
  return net;
}

/** 'You won <n>' (n > 0) | 'You lost <-n>' (n < 0) | 'You broke even' (0), n in the given unit. */
export function resultText(net: number, unit: AmountUnit = 'dollars'): string {
  if (net > 0) return `You won ${amountText(net, unit)}`;
  if (net < 0) return `You lost ${amountText(-net, unit)}`;
  return 'You broke even';
}

/** The header summary; positionName's RangeError propagates (cannot happen for a completedHand). */
export function reviewSummary(
  hand: CompletedHand,
  handNumber: number,
  unit: AmountUnit = 'dollars',
): ReviewSummary {
  const seats = hand.seats.map((s) => s.seat).sort((a, b) => a - b);
  const net = netResult(hand);
  return {
    handNumber,
    holeCards: [hand.userHoleCards[0], hand.userHoleCards[1]],
    position: positionName(hand.userSeat, seats, hand.button),
    net,
    resultText: resultText(net, unit),
    replayCode: hand.replayCode,
  };
}

/** An opponent's hand shown at showdown (TASK-9.5). */
export interface ShownOpponent {
  readonly seat: SeatNumber;
  readonly name: string;
  /** A copy of the shown cards. */
  readonly holeCards: readonly [Card, Card];
  readonly handName: string;
}

/** Opponents in hand.shown (showdown order), the user's seat left out; [] when hand.shown is null. Reads
 *  nothing else that holds hole cards and never deals from the replay code (REQ-043.6). */
export function shownOpponents(hand: CompletedHand): readonly ShownOpponent[] {
  return (hand.shown?.shown ?? [])
    .filter(({ seat }) => seat !== hand.userSeat)
    .map(({ seat, holeCards: [c0, c1] }) => {
      const sat = hand.seats.find((s) => s.seat === seat);
      if (sat === undefined) throw new RangeError(`Seat ${seat} is not at the table`);
      return {
        seat,
        name: sat.name,
        holeCards: [c0, c1],
        handName: handName([c0, c1, ...hand.board]),
      };
    });
}

export interface BluffLabel {
  readonly seat: SeatNumber;
  readonly text: string;
}

const BLUFF_STREETS = [
  ['flop', 3],
  ['turn', 4],
  ['river', 5],
] as const;

/** One line per shown bot (never the user), naming the latest flop/turn/river on which it bet or raised while its
 *  hand was Air or Draw on that street's board, ascending seat order; [] when hand.shown is null. Reads only the
 *  shown cards, the board, the public actions and seat names (REQ-115.1). */
export function bluffLabels(
  hand: Pick<CompletedHand, 'userSeat' | 'board' | 'actions' | 'shown'> & {
    readonly seats: readonly { readonly seat: SeatNumber; readonly name: string }[];
  },
): readonly BluffLabel[] {
  const labels: BluffLabel[] = [];
  for (const { seat, holeCards } of hand.shown?.shown ?? []) {
    if (seat === hand.userSeat) continue;
    let latest: { readonly street: 'flop' | 'turn' | 'river'; readonly hand: BluffHand } | null =
      null;
    for (const [street, n] of BLUFF_STREETS) {
      if (hand.board.length < n) break;
      const aggressive = hand.actions.some(
        (a) => a.seat === seat && a.street === street && (a.type === 'bet' || a.type === 'raise'),
      );
      if (!aggressive) continue;
      const b = bluffHand(holeCards, hand.board.slice(0, n));
      if (b !== null) latest = { street, hand: b };
    }
    if (latest === null) continue;
    const sat = hand.seats.find((s) => s.seat === seat);
    if (sat === undefined) throw new RangeError(`Seat ${seat} is not at the table`);
    const { street, hand: b } = latest;
    let text: string;
    if (b.class === 'air') {
      const high = Math.max(cardRank(holeCards[0]), cardRank(holeCards[1]));
      const word = (RANK_NAMES[RANK_CHARS.charAt(high)] as { readonly one: string }).one;
      text = `${sat.name} bluffed the ${street} with ${word} high.`;
    } else if (street === 'river') {
      text = `${sat.name} bluffed the river with a missed ${b.draw}.`;
    } else {
      text = `${sat.name} semi-bluffed the ${street} with a ${b.draw}.`;
    }
    labels.push({ seat, text });
  }
  return labels.sort((a, b) => a.seat - b.seat);
}
