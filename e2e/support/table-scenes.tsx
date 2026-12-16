import { StrictMode, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { recommend, userAdviceOptions } from '../../src/advice/recommend';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { HandState } from '../../src/engine/hand';
import { playerView } from '../../src/engine/player-view';
import { EMPTY_STYLE_COUNTS, type StyleCounts } from '../../src/stats/style-stats';
import { BANTER_LINES } from '../../src/table/banter';
import { decisionRecord } from '../../src/table/hand-record';
import { hintCard, type HintCardView } from '../../src/table/hint';
import { storedReviewEntries } from '../../src/table/review';
import {
  completedHand,
  countObserved,
  nextHand,
  seatSession,
  withSpeed,
  type CompletedHand,
  type ObservedCounts,
  type Speed,
  type TableState,
} from '../../src/table/session';
import css from '../../src/ui/styles.css?inline';
import { TableView, type ReviewState } from '../../src/ui/table/Table';
import type { SeatBubble } from '../../src/ui/table/useBanter';
import {
  BET_ALL_IN,
  BIG_BLIND_999,
  BIG_POT,
  CALL_ALL_IN,
  CAPPED_FLOP,
  FLOP_BET,
  KINGS_SHOWDOWN,
  MOTION_HISTORY,
  NINE_SEAT_EIGHT_ROWS,
  PREFLOP,
  RAISE_ALL_IN,
  RAISE_TAKES_BLINDS,
  REVIEW_BEN_AIR_FLOP,
  REVIEW_BEN_BLUFFS,
  REVIEW_BLUFF_CHECK,
  REVIEW_DEE_MUCKS,
  REVIEW_LOST_48,
  SEAT_1_DEALT,
  SHOWN_HANDS,
  SIDE_POT_RIVER,
  SIX_SEAT_LIMPED,
  SIDE_POT_SHOWDOWN,
  SIT_AND_GO_DEALT,
  SIT_AND_GO_EMPTY_SEAT,
  SPLIT_SIDE_POT_SHOWDOWN,
  TEN_SEAT_FLOP,
  TEN_SEAT_LIMPED,
  TEN_SEAT_NINE_ROWS,
  TEN_SEAT_SHOWDOWN,
  TEN_SEAT_SIDE_POT,
  raiseThenFold,
  sitAndGoUserAt,
  userTurnAt,
  withFinalStacks,
} from '../../tests/support/table-scenarios';
import { playSession } from '../../tests/support/session-play';

// Test-only page (D-8): never imported by the app, built and injected by table-harness-bundle.ts.
const SCENES: Partial<Record<string, TableState>> = {
  'flop-bet': FLOP_BET,
  'seat-1': SEAT_1_DEALT,
  'shown-hands': SHOWN_HANDS,
  'capped-flop': CAPPED_FLOP,
  'call-all-in': CALL_ALL_IN,
  'raise-all-in': RAISE_ALL_IN,
  'bet-all-in': BET_ALL_IN,
  'side-pot-river': SIDE_POT_RIVER,
  'side-pot-showdown': SIDE_POT_SHOWDOWN,
  'split-side-pot': SPLIT_SIDE_POT_SHOWDOWN,
  'side-pot-held': SIDE_POT_SHOWDOWN,
  'split-side-pot-held': SPLIT_SIDE_POT_SHOWDOWN,
  'ten-seat-hint': TEN_SEAT_FLOP,
  'ten-seat-review': TEN_SEAT_SHOWDOWN,
  'ten-seat-nine-rows': TEN_SEAT_NINE_ROWS,
  'ten-seat-side-pot': TEN_SEAT_SIDE_POT,
  'nine-seat-eight-rows': NINE_SEAT_EIGHT_ROWS,
  'review-header': REVIEW_LOST_48,
  'review-shown': REVIEW_DEE_MUCKS,
  'review-fold-out': RAISE_TAKES_BLINDS,
  'review-bluff': REVIEW_BEN_BLUFFS,
  'review-air-bluff': REVIEW_BEN_AIR_FLOP,
  'review-bluff-check': REVIEW_BLUFF_CHECK,
  'big-pot': BIG_POT,
  'big-blind-999': BIG_BLIND_999,
  'sit-and-go-dealt': SIT_AND_GO_DEALT,
  'sit-and-go-empty-seat': SIT_AND_GO_EMPTY_SEAT,
  'preflop-raise': PREFLOP,
  'six-seat-bets': SIX_SEAT_LIMPED,
  'ten-seat-bets': TEN_SEAT_LIMPED,
  'kings-showdown': KINGS_SHOWDOWN,
};
/** TASK-3.14's counts (VPIP 3, PFR 2, two postflop bets or raises and two calls) over `handsDealt` hands. */
const counted = (handsDealt: number): StyleCounts => ({
  ...EMPTY_STYLE_COUNTS,
  handsDealt,
  voluntary: 3,
  preflopRaised: 2,
  postflopAggressive: 2,
  postflopCalls: 2,
});
/** The table ready for hand 21 of a headless default session and its observed counts (TASK-3.14 SPEC-01). */
function after20Hands(): { table: TableState; observed: ObservedCounts } {
  const played = playSession(seatSession(), 20, (n) => replayCodeFromWords([n, 86, 86, 86]));
  const observed = played.reduce<ObservedCounts>(
    (counts, done) => countObserved(counts, completedHand(done) as CompletedHand),
    {},
  );
  return { table: nextHand(played.at(-1) as TableState), observed };
}
/** Stats scenes (TASK-3.14), built only when shown. Ben (seat 2) is bot id 2 at KINGS_SHOWDOWN's next hand;
 *  in stats-replaced, Cal (seat 3, bot id 3) busted and Jay replaces him. */
const STATS_SCENES: Partial<Record<string, () => { table: TableState; observed: ObservedCounts }>> =
  {
    'stats-20': after20Hands,
    'stats-10': () => ({ table: nextHand(KINGS_SHOWDOWN), observed: { 2: counted(10) } }),
    'stats-9': () => ({ table: nextHand(KINGS_SHOWDOWN), observed: { 2: counted(9) } }),
    'stats-replaced': () => ({
      table: nextHand(withFinalStacks([160, 222, 0, 160, 96, 165])),
      observed: { 3: counted(25) },
    }),
  };
/** A ready card as long as a real three-sentence one with nine opponent lines (layout only, SPEC-17). */
const TEN_SEAT_CARD: HintCardView = {
  action: 'Check',
  chartBasis: null,
  equity: '14.8%',
  requiredEquity: '0.0%',
  explanation:
    'Your equity, your share of the pot if the hand were played out to the end, is 14.8% against all their hands and 9.6% against the hands that would call a bet. Your equity against the hands that would call is not above 50.0%, so a bet would not be a value bet, a bet that worse hands will call. Checking is free, with 0.0% equity required, so check.',
  opponents: TEN_SEAT_FLOP.seats
    .filter((s) => s.kind === 'bot')
    .map((s) => ({ seat: s.seat, name: s.name, basis: 'typical player' })),
};
const HINTS: Partial<Record<string, { status: 'ready'; card: HintCardView }>> = {
  'ten-seat-hint': { status: 'ready', card: TEN_SEAT_CARD },
};
/** TASK-8.4 (A-5): fixed user turns whose card is worked out in the page (preflop chart advice), built only
 *  when shown. */
const LABEL_SCENES: Partial<Record<string, () => TableState>> = {
  'six-seat-hint': () => userTurnAt(6),
  'seven-seat-hint': () => userTurnAt(7),
  'eight-seat-hint': () => userTurnAt(8),
  'short-stack-hint': () => sitAndGoUserAt(9),
};
/** The real card at `t`; short-stack-hint also gets the 6-max label so both lines show (layout only). */
function labelCard(t: TableState): HintCardView {
  const view = playerView(t.hand as HandState, t.config.userSeat);
  const card = hintCard(recommend(view, userAdviceOptions()), view, t);
  return t.config.gameType === 'sit-and-go'
    ? { ...card, approximateLabel: 'approximate (based on 6-max)' }
    : card;
}
/** The open review of `table`'s finished hand, graded here in the page (about 1.2 s for ten seats). */
function openReview(table: TableState): ReviewState {
  const hand = completedHand(table) as CompletedHand;
  return { entries: storedReviewEntries(hand, hand.userDecisions.map(decisionRecord)), open: true };
}
/** TASK-9.9 (A-5): fixed hands finished with two preflop decisions, reviewed in the page, built only when shown. */
const REVIEW_LABEL_SCENES: Partial<Record<string, () => TableState>> = {
  'five-seat-review': () => raiseThenFold(userTurnAt(5)),
  'six-seat-review': () => raiseThenFold(userTurnAt(6)),
  'eight-seat-review': () => raiseThenFold(userTurnAt(8)),
  'short-stack-review': () => raiseThenFold(sitAndGoUserAt(10)),
};
/** TASK-4.2: the user's turn at 2-10 seats, built only when shown, with a bubble at every bot seat. */
const BANTER_SCENES: Partial<Record<string, () => TableState>> = Object.fromEntries(
  [2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [`banter-${n}`, () => userTurnAt(n)]),
);
/** TASK-4.7: the user's turn at 2-10 seats with no bubbles, built only when shown. */
const PLAYER_SCENES: Partial<Record<string, () => TableState>> = Object.fromEntries(
  [2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [`players-${n}`, () => userTurnAt(n)]),
);
/** The longest approved banter line. */
const LONGEST_LINE = Object.values(BANTER_LINES)
  .flatMap((groups) => Object.values(groups).flat())
  .reduce((a, b) => (b.length > a.length ? b : a));
const root = document.getElementById('root');
const banterTable = BANTER_SCENES[root?.dataset.scene ?? '']?.();
const bubbles: readonly SeatBubble[] | undefined = banterTable?.seats
  .filter((s) => s.kind === 'bot')
  .map((s) => ({ key: String(s.seat), seat: s.seat, text: LONGEST_LINE }));
const stats = STATS_SCENES[root?.dataset.scene ?? '']?.();
const labelTable = LABEL_SCENES[root?.dataset.scene ?? '']?.();
const reviewLabelTable = REVIEW_LABEL_SCENES[root?.dataset.scene ?? '']?.();
/** TASK-4.6: the motion scene steps through MOTION_HISTORY (window.__tlhStep) with the Speed radios shown. */
const motion = root?.dataset.scene === 'motion';
const table =
  SCENES[root?.dataset.scene ?? ''] ??
  stats?.table ??
  labelTable ??
  reviewLabelTable ??
  banterTable ??
  PLAYER_SCENES[root?.dataset.scene ?? '']?.() ??
  (motion ? MOTION_HISTORY[0] : undefined);
const hint =
  HINTS[root?.dataset.scene ?? ''] ??
  (labelTable === undefined ? null : { status: 'ready' as const, card: labelCard(labelTable) });
if (!root || table === undefined)
  throw new Error('Table scenes need #root with a known data-scene');
const REVIEW_SCENES = [
  'ten-seat-review',
  'review-header',
  'review-shown',
  'review-fold-out',
  'review-bluff',
  'review-air-bluff',
  'review-bluff-check',
];
/** A closed held review (as after Close review), so Deal next hand shows (TASK-3.16 SPEC-06). */
const HELD_SCENES = [
  'side-pot-held',
  'split-side-pot-held',
  'ten-seat-nine-rows',
  'ten-seat-side-pot',
  'nine-seat-eight-rows',
];
const review =
  REVIEW_SCENES.includes(root.dataset.scene ?? '') || reviewLabelTable !== undefined
    ? openReview(table)
    : HELD_SCENES.includes(root.dataset.scene ?? '')
      ? { entries: [], open: false }
      : null;

const style = document.createElement('style');
style.textContent = css;
document.head.append(style);

const noop = (): void => undefined;
/** The scene's table; the action log toggle works, as App holds it (TASK-4.3). */
function Scene({ table }: { readonly table: TableState }): React.JSX.Element {
  const [logCollapsed, setLogCollapsed] = useState(false);
  return (
    <TableView
      table={table}
      onAct={noop}
      onLeave={noop}
      hint={hint}
      onHint={noop}
      review={review}
      onDealNext={noop}
      onCloseReview={noop}
      observed={stats?.observed}
      logCollapsed={logCollapsed}
      onLogCollapsedChange={setLogCollapsed}
      bubbles={bubbles}
    />
  );
}
declare global {
  interface Window {
    /** Commits the motion scene's next MOTION_HISTORY state (layout effects included) before returning. */
    __tlhStep: () => void;
  }
}

function MotionScene(): React.JSX.Element {
  const [step, setStep] = useState(0);
  const [speed, setSpeed] = useState<Speed>('rapid');
  useLayoutEffect(() => {
    window.__tlhStep = () =>
      flushSync(() => setStep((i) => Math.min(i + 1, MOTION_HISTORY.length - 1)));
  }, []);
  return (
    <TableView
      table={withSpeed(MOTION_HISTORY[step] as TableState, speed)}
      onAct={noop}
      onLeave={noop}
      onSpeedChange={setSpeed}
    />
  );
}
createRoot(root).render(
  <StrictMode>
    <main className="table-screen">
      <h1>Table scene</h1>
      {motion ? <MotionScene /> : <Scene table={table} />}
    </main>
  </StrictMode>,
);
