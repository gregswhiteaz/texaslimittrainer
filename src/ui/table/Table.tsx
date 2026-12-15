import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, Stakes } from '../../engine/hand';
import { userActionBar } from '../../table/action-bar';
import { actionLog } from '../../table/action-log';
import { banterWords } from '../../table/banter';
import { handResultView, type HandResultView } from '../../table/hand-result';
import {
  hintArrived,
  hintCard,
  hintFailed,
  hintedAt,
  NO_HINT,
  requestHint,
  shownHint,
  toggleHint,
  type HintCardView,
} from '../../table/hint';
import type { HandRecordDecision } from '../../table/hand-record';
import { showsCheckPanel } from '../../table/check-panel';
import { opponentStats, type OpponentStatsView } from '../../table/opponent-stats';
import {
  afterGradedLoneFold,
  afterHandReview,
  bluffLabels,
  isLonePreflopFold,
  reviewBadge as summaryBadge,
  reviewSummary,
  shownOpponents,
  storedReviewEntries,
  type BluffLabel,
  type ReviewBadge,
  type ReviewSummary,
  type ShownOpponent,
  type StoredReviewEntry,
} from '../../table/review';
import {
  buyIn,
  completedHand,
  handInProgress,
  nextStep,
  sitAndGoOver,
  SPEEDS,
  type NextStep,
  userBusted,
  type CompletedHand,
  type ObservedCounts,
  type Speed,
  type TableState,
} from '../../table/session';
import { amountText, amountUnit, type AmountUnit } from '../../table/money';
import { chipStack } from '../../table/chips';
import { motionFrame } from '../../table/motion';
import { tableView, type SeatView } from '../../table/table-view';
import { handsCompleted } from '../../table/session-clock';
import { playerView } from '../../engine/player-view';
import type { SeatNumber } from '../../engine/hand';
import {
  sharedAdviceClient,
  createAdviceWorker as createProductionWorker,
} from '../advice/advice-client';
import { CardBack, PlayingCard } from '../cards/PlayingCard';
import {
  SettingsDialog,
  type SettingsDialogProps,
  type SettingsOverlayOptions,
} from '../settings/SettingsDialog';
import { SPEED_LABELS } from '../speed-labels';
import { ActionBar } from './ActionBar';
import { ActionLog } from './ActionLog';
import { AvatarBadge } from './AvatarBadge';
import { BustDialog } from './BustDialog';
import { CheckPanel } from './CheckPanel';
import { HintCard, type HintStatus } from './HintCard';
import { LeaveDialog } from './LeaveDialog';
import { SaveFailedDialog } from './SaveFailedDialog';
import { SessionClock } from './SessionClock';
import { ReviewPanel } from './ReviewPanel';
import { DealerButton, SeatChips } from './TableArt';
import { useBanter, type SeatBubble } from './useBanter';
import { useCheckPanel } from './useCheckPanel';
import { useTableMotion } from './useTableMotion';
import { useTableSession, type TableSessionOptions } from './useTableSession';

export interface ReviewState {
  /** null while the hand's grades are still being worked out (A-2): no panel is shown yet. */
  readonly entries: readonly StoredReviewEntry[] | null;
  readonly open: boolean;
}

/** The review held for `hand`, the hand just played. */
export interface HeldReview extends ReviewState {
  readonly hand: CompletedHand;
}

/** `review` with `entries` iff it is still held for `hand`; else unchanged (a late result is ignored). */
export function reviewGraded(
  review: HeldReview | null,
  hand: CompletedHand,
  entries: readonly StoredReviewEntry[],
): HeldReview | null {
  return review?.hand === hand ? { ...review, entries } : review;
}

export interface TableViewProps {
  readonly table: TableState;
  readonly onAct: (action: Action) => void;
  readonly onLeave: () => void;
  /** Pauses to Home (REQ-004.9). The Home button is rendered only when given (A-6). */
  readonly onHome?: () => void;
  /** Opens Settings over the table (TASK-12.3). The Settings control is rendered only when given (A-7). */
  readonly onSettings?: () => void;
  readonly settingsRef?: React.Ref<HTMLButtonElement>;
  /** Non-null while the Settings overlay is open (TASK-12.3 D-5). */
  readonly settingsDialog?: SettingsDialogProps | null;
  /** Changes the session's speed (REQ-011.3). The Speed control is rendered only when given (D-2). */
  readonly onSpeedChange?: (speed: Speed) => void;
  /** Non-null while a reviewed hand is held (A-3). Optional: earlier callers render as before. */
  readonly review?: ReviewState | null;
  readonly onDealNext?: () => void;
  /** See results on a finished sit-and-go with a held review (TASK-5.8): ends the session. */
  readonly onSeeResults?: () => void;
  readonly onCloseReview?: () => void;
  readonly dealNextRef?: React.Ref<HTMLButtonElement>;
  /** Rebuy in the bust dialog (REQ-007.2). */
  readonly onRebuy?: () => void;
  /** The hint shown above the action row; null or absent while closed (TASK-8.1). */
  readonly hint?: { readonly status: HintStatus; readonly card: HintCardView | null } | null;
  /** Hint / Hide hint. */
  readonly onHint?: () => void;
  /** The grade summary badge (auto-open off, TASK-9.7); shown only after the result with no held review. */
  readonly reviewBadge?: ReviewBadge | null;
  /** Opens the review from the badge. */
  readonly onOpenReview?: () => void;
  /** Non-null while the Leave-now dialog is open (TASK-10.2). */
  readonly leavePrompt?: { readonly onConfirm: () => void; readonly onCancel: () => void } | null;
  /** Non-null while the last hand's write has failed (TASK-13.3): the save-failed dialog, before the bust one. */
  readonly saveFailed?: { readonly retrying: boolean; readonly onRetry: () => void } | null;
  /** A-4: header Speed, Home and Leave table disabled; no bust dialog, review panel, badge or Deal next. */
  readonly leaving?: boolean;
  readonly leaveRef?: React.Ref<HTMLButtonElement>;
  /** REQ-050.3: style labels on bot seats (default on). */
  readonly showOpponentStyles?: boolean;
  /** The session's observed counts by bot id, for the seat stats panels (TASK-3.14; default none). */
  readonly observed?: ObservedCounts;
  /** The action log shows only its heading row (TASK-4.3; default expanded). */
  readonly logCollapsed?: boolean;
  readonly onLogCollapsedChange?: (collapsed: boolean) => void;
  /** Bot speech bubbles to show now (TASK-4.2; default none). */
  readonly bubbles?: readonly SeatBubble[];
  /** The session clock line under the header line (TASK-4.9 D-2); absent: the header line alone, as before. */
  readonly clock?: React.ReactNode;
  /** The check panel over the felt (TASK-15.1; default hidden). */
  readonly checkPanel?: boolean;
}

/** The open seat stats panel: opened by hovering (closes on leave) or by a tap or click (pinned, A-3). */
interface OpenStats {
  readonly seat: SeatNumber;
  readonly via: 'hover' | 'tap';
}

/** Pointer handlers of a bot seat's stats panel. Hover ignores touch, which fires pointerleave after a tap (A-4). */
interface SeatStatsHandlers {
  readonly onPointerEnter: (event: React.PointerEvent) => void;
  readonly onPointerLeave: (event: React.PointerEvent) => void;
  readonly onClick: () => void;
  /** A-3: a pointer press on the seat doesn't move focus, so blur never closes a panel the click toggles. */
  readonly onMouseDown: (event: React.MouseEvent) => void;
}

function SeatStats({ stats }: { readonly stats: OpponentStatsView }): React.JSX.Element {
  return (
    <div className="seat-stats" role="group" aria-label={`${stats.name}'s stats`} data-part="stats">
      <span data-part="stats-vpip">{stats.vpip}</span>
      <span data-part="stats-pfr">{stats.pfr}</span>
      <span data-part="stats-aggression">{stats.aggression}</span>
      <span data-part="stats-hands">{stats.handsText}</span>
    </div>
  );
}

function SeatMarkers({
  seat,
  unit,
  won,
  stakes,
}: {
  readonly seat: SeatView;
  readonly unit: AmountUnit;
  /** The seat's total award once the hand has a result; else 0. */
  readonly won: number;
  readonly stakes: Stakes;
}): React.JSX.Element {
  return (
    <>
      {seat.streetAmount > 0 && (
        <>
          {/* D-3: the amount shows beside the chips; the street line is for screen readers only. */}
          <span className="visually-hidden">
            <span data-part="street">{`This street ${amountText(seat.streetAmount, unit)}`}</span>
          </span>
          <SeatChips
            kind="bet"
            chips={seat.chips}
            text={amountText(seat.streetAmount, unit)}
            side={seat.betSide}
          />
        </>
      )}
      {won > 0 && (
        <SeatChips
          kind="won"
          chips={chipStack(won, stakes.smallBet, stakes.bigBet)}
          text={amountText(won, unit)}
          side={seat.betSide}
        />
      )}
      {seat.action !== null && <span data-part="action">{seat.action}</span>}
      {seat.toAct && <span data-part="to-act">To act</span>}
      {seat.isButton && <DealerButton />}
    </>
  );
}

function Seat({
  seat,
  unit,
  won,
  stakes,
  showStyle,
  stats = null,
  handlers,
  onCloseStats,
  ref,
}: {
  readonly seat: SeatView;
  readonly unit: AmountUnit;
  readonly won: number;
  readonly stakes: Stakes;
  readonly showStyle: boolean;
  /** The open stats panel's content; null while closed. */
  readonly stats?: OpponentStatsView | null;
  readonly handlers?: SeatStatsHandlers;
  /** Closes this seat's panel: Escape on, or focus leaving, its stats button (D-2). */
  readonly onCloseStats?: () => void;
  readonly ref?: React.Ref<HTMLLIElement>;
}): React.JSX.Element {
  const className = `seat${seat.isUser ? ' seat-user' : ''}${seat.toAct ? ' seat-to-act' : ''}`;
  const style =
    seat.slot === null ? undefined : { left: `${seat.slot.left}%`, top: `${seat.slot.top}%` };
  if (seat.empty === true) {
    return (
      <li data-seat={seat.seat} data-empty="" className="seat seat-empty" style={style}>
        <span className="visually-hidden">Empty seat</span>
      </li>
    );
  }
  if (seat.isUser) {
    return (
      <li data-seat={seat.seat} data-user="" className={className}>
        <span data-part="name">{seat.name}</span>
        <span aria-hidden="true"> · </span>
        <span data-part="position">{seat.position}</span>
        <span className="seat-line">
          Stack <span data-part="stack">{amountText(seat.stack, unit)}</span>
        </span>
        <SeatMarkers seat={seat} unit={unit} won={won} stakes={stakes} />
        {seat.holeCards !== null && (
          <div role="group" aria-label="Your cards" className="table-cards">
            <PlayingCard card={seat.holeCards[0]} />
            <PlayingCard card={seat.holeCards[1]} />
          </div>
        )}
      </li>
    );
  }
  return (
    <li ref={ref} data-seat={seat.seat} className={className} style={style} {...handlers}>
      <button
        type="button"
        className="seat-stats-target"
        aria-expanded={stats !== null}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onCloseStats?.();
          }
        }}
        onBlur={onCloseStats}
      >
        <span className="visually-hidden">{`${seat.name}'s stats`}</span>
      </button>
      <span className="seat-name-row">
        <AvatarBadge seat={seat.seat} name={seat.name} />
        <span data-part="name">{seat.name}</span>
      </span>
      <span className="seat-line">
        {showStyle && (
          <>
            <span data-part="style">{seat.style}</span>
            {' · '}
          </>
        )}
        <span data-part="stack">{amountText(seat.stack, unit)}</span>
      </span>
      <SeatMarkers seat={seat} unit={unit} won={won} stakes={stakes} />
      {seat.holdsCards && <CardBack size="small" />}
      {stats !== null && <SeatStats stats={stats} />}
    </li>
  );
}

function HandResult({
  result,
  scrolls,
}: {
  readonly result: HandResultView;
  readonly scrolls: boolean;
}): React.JSX.Element {
  return (
    <div role="status" className="hand-result" tabIndex={scrolls ? 0 : undefined}>
      <p className="hand-result-title">Hand over</p>
      {result.pots !== undefined && (
        <ul aria-label="Pot winners">
          {result.pots.map((p) => (
            <li key={p.pot} data-pot={p.pot}>
              <span data-part="pot">{p.potText}</span>
              <span aria-hidden="true"> · </span>
              <span data-part="pot-winners">{p.winnersText}</span>
            </li>
          ))}
        </ul>
      )}
      <ul aria-label="Winners">
        {result.winners.map((winner) => (
          <li key={winner.seat} data-seat={winner.seat}>
            <span data-part="winner">{winner.text}</span>
            {winner.handName !== null && (
              <>
                <span aria-hidden="true"> · </span>
                <span data-part="hand-name">{winner.handName}</span>
              </>
            )}
            {winner.holeCards !== null && (
              <div
                role="group"
                aria-label={winner.isUser ? 'Your shown cards' : `${winner.name}'s cards`}
                className="table-cards"
              >
                <PlayingCard card={winner.holeCards[0]} />
                <PlayingCard card={winner.holeCards[1]} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {result.shown.length > 0 && (
        <ul aria-label="Shown hands">
          {result.shown.map((hand) => (
            <li key={hand.seat} data-shown-seat={hand.seat}>
              <span data-part="shown">{hand.text}</span>
              <span aria-hidden="true"> · </span>
              <span data-part="hand-name">{hand.handName}</span>
              <div
                role="group"
                aria-label={hand.isUser ? 'Your shown cards' : `${hand.name}'s cards`}
                className="table-cards"
              >
                <PlayingCard card={hand.holeCards[0]} />
                <PlayingCard card={hand.holeCards[1]} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The review header's summary (TASK-9.4) and the opponents shown at showdown (TASK-9.5) of the table's
 *  finished hand; no summary and no shown hands before the hand has a result. */
function reviewHeader(table: TableState): {
  summary: ReviewSummary | null;
  shown: readonly ShownOpponent[];
  bluffs: readonly BluffLabel[];
} {
  const hand = completedHand(table);
  return hand === null
    ? { summary: null, shown: [], bluffs: [] }
    : {
        summary: reviewSummary(hand, table.handNumber, amountUnit(table.config)),
        shown: shownOpponents(hand),
        bluffs: bluffLabels(hand),
      };
}

const NO_OBSERVED: ObservedCounts = {};
const NO_BUBBLES: readonly SeatBubble[] = [];

/** TASK-4.2 A-8: bubbles in their own layer at their bot seat's slot, above it (below it for a top seat). */
function BanterLayer({
  bubbles,
  seats,
}: {
  readonly bubbles: readonly SeatBubble[];
  readonly seats: readonly SeatView[];
}): React.JSX.Element | null {
  const placed = bubbles.flatMap((bubble) => {
    const seat = seats.find((s) => s.seat === bubble.seat);
    return seat === undefined || seat.isUser || seat.empty === true || seat.slot === null
      ? []
      : [{ bubble, slot: seat.slot }];
  });
  if (placed.length === 0) return null;
  return (
    <div className="banter-layer">
      {placed.map(({ bubble, slot }) => (
        <p
          key={bubble.key}
          className="banter-bubble"
          data-banter-seat={bubble.seat}
          data-place={slot.top >= 25 ? 'above' : 'below'}
          style={{ left: `${slot.left}%`, top: `${slot.top}%` }}
        >
          {bubble.text}
        </p>
      ))}
    </div>
  );
}

/** The header Settings control's gear (TASK-12.3 D-1), drawn in code: eight teeth round a ring. */
function GearIcon(): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
    >
      <path
        strokeWidth="3.5"
        d="M18 12L22 12M16.24 16.24L19.07 19.07M12 18L12 22M7.76 16.24L4.93 19.07M6 12L2 12M7.76 7.76L4.93 4.93M12 6L12 2M16.24 7.76L19.07 4.93"
      />
      <circle cx="12" cy="12" r="6" strokeWidth="2.5" />
      <circle cx="12" cy="12" r="2.5" strokeWidth="2" />
    </svg>
  );
}

/** Presentational table (D-7): everything shown comes from tableView, and the seat stats panels from
 *  opponentStats (TASK-3.14). */
export function TableView({
  table,
  onAct,
  onLeave,
  onHome,
  onSettings,
  settingsRef,
  settingsDialog = null,
  onSpeedChange,
  review = null,
  onDealNext,
  onSeeResults,
  onCloseReview,
  dealNextRef,
  onRebuy,
  hint = null,
  onHint,
  reviewBadge = null,
  onOpenReview,
  leavePrompt = null,
  saveFailed = null,
  leaving = false,
  leaveRef,
  showOpponentStyles = true,
  observed = NO_OBSERVED,
  logCollapsed = false,
  onLogCollapsedChange,
  bubbles = NO_BUBBLES,
  clock,
  checkPanel = false,
}: TableViewProps): React.JSX.Element {
  const [open, setOpen] = useState<OpenStats | null>(null);
  const openSeat = useRef<HTMLLIElement>(null);
  // A pinned panel closes on a pointerdown anywhere outside its seat.
  useEffect(() => {
    if (open?.via !== 'tap') return undefined;
    const close = (event: PointerEvent): void => {
      if (!(event.target instanceof Node && openSeat.current?.contains(event.target)))
        setOpen(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const handlersFor = (seat: SeatNumber): SeatStatsHandlers => ({
    onPointerEnter: (event) => {
      if (event.pointerType !== 'touch') setOpen({ seat, via: 'hover' });
    },
    onPointerLeave: (event) => {
      if (event.pointerType !== 'touch') {
        setOpen((o) => (o?.seat === seat && o.via === 'hover' ? null : o));
      }
    },
    onClick: () =>
      setOpen((o) => (o?.seat === seat && o.via === 'tap' ? null : { seat, via: 'tap' })),
    onMouseDown: (event) => event.preventDefault(),
  });
  const closeStats = (seat: SeatNumber) => (): void =>
    setOpen((o) => (o?.seat === seat ? null : o));
  const model = tableView(table);
  const bar = userActionBar(table);
  const result = handResultView(table);
  const won = new Map(result?.winners.map((w) => [w.seat, w.amount]));
  const ring = useRef<HTMLDivElement>(null);
  useTableMotion(ring, motionFrame(table, model, result), table.config.speed);
  // TASK-3.29 D-2: 9–10 seats leave the felt little room, so the result becomes a fixed scrolling window.
  const crowded = model.seats.length >= 9;
  // D-2: the open review takes the right column; otherwise the action log does.
  const showReview = !leaving && review?.open === true && review.entries !== null;
  return (
    <>
      <header className="table-header">
        {clock === undefined ? (
          <p className="table-header-line">{model.header}</p>
        ) : (
          <div className="table-header-info">
            <p className="table-header-line">{model.header}</p>
            {clock}
          </div>
        )}
        <div className="table-header-actions">
          {onSpeedChange && (
            <div role="radiogroup" aria-labelledby="table-speed" className="table-speed">
              <span id="table-speed">Speed</span>
              {SPEEDS.map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="table-speed"
                    value={value}
                    checked={table.config.speed === value}
                    disabled={leaving}
                    onChange={() => onSpeedChange(value)}
                  />
                  {SPEED_LABELS[value]}
                </label>
              ))}
            </div>
          )}
          {onHome && (
            <button type="button" className="table-home" disabled={leaving} onClick={onHome}>
              Home
            </button>
          )}
          {onSettings && (
            <button
              ref={settingsRef}
              type="button"
              className="table-settings"
              disabled={leaving}
              onClick={onSettings}
            >
              <GearIcon />
              <span className="visually-hidden">Settings</span>
            </button>
          )}
          <button
            ref={leaveRef}
            type="button"
            className="table-leave"
            disabled={leaving}
            onClick={onLeave}
          >
            Leave table
          </button>
        </div>
      </header>
      <div className="table-layout">
        <div className="table-main">
          <section
            aria-label="Table"
            className="table"
            data-street={model.street ?? ''}
            data-action-count={model.actionCount}
          >
            <div ref={ring} className="table-ring" data-crowded={crowded ? '' : undefined}>
              <div className="table-felt">
                <div role="group" aria-label="Board" className="table-cards table-board">
                  {model.board.map((card) => (
                    <PlayingCard key={card} card={card} />
                  ))}
                  {Array.from({ length: model.placeholders }, (_, i) => (
                    <span key={i} className="board-slot" aria-hidden="true" />
                  ))}
                </div>
                {model.pots.length === 0 ? (
                  <p className="table-pot">{`Pot ${amountText(model.pot, model.unit)}`}</p>
                ) : (
                  <ul aria-label="Pots" className="table-pots">
                    {model.pots.map((line) => (
                      <li key={line.pot} data-pot={line.pot}>
                        {line.text}
                      </li>
                    ))}
                  </ul>
                )}
                {result !== null && (
                  <HandResult
                    result={result}
                    scrolls={
                      crowded &&
                      (result.pots?.length ?? 0) + result.winners.length + result.shown.length >= 4
                    }
                  />
                )}
                {checkPanel && <CheckPanel />}
              </div>
              <ul aria-label="Seats" className="table-seats">
                {model.seats.map((seat) =>
                  seat.isUser ? (
                    <Seat
                      key={seat.seat}
                      seat={seat}
                      unit={model.unit}
                      won={won.get(seat.seat) ?? 0}
                      stakes={table.stakes}
                      showStyle={showOpponentStyles}
                    />
                  ) : (
                    <Seat
                      key={seat.seat}
                      seat={seat}
                      unit={model.unit}
                      won={won.get(seat.seat) ?? 0}
                      stakes={table.stakes}
                      showStyle={showOpponentStyles}
                      stats={
                        open?.seat === seat.seat ? opponentStats(table, observed, seat.seat) : null
                      }
                      handlers={handlersFor(seat.seat)}
                      onCloseStats={closeStats(seat.seat)}
                      ref={open?.seat === seat.seat ? openSeat : undefined}
                    />
                  ),
                )}
              </ul>
              <BanterLayer bubbles={bubbles} seats={model.seats} />
            </div>
            {hint !== null && <HintCard status={hint.status} card={hint.card} />}
            {bar !== null && (
              <div className="action-row">
                <ActionBar model={bar} onAct={onAct} />
                <button
                  type="button"
                  className="hint-toggle"
                  aria-expanded={hint !== null}
                  aria-controls="hint-card"
                  disabled={!bar.enabled}
                  onClick={onHint}
                >
                  {hint === null ? 'Hint' : 'Hide hint'}
                </button>
              </div>
            )}
          </section>
          {!leaving && review !== null && result !== null && (
            <button
              type="button"
              className="deal-next"
              ref={dealNextRef}
              onClick={sitAndGoOver(table) ? onSeeResults : onDealNext}
            >
              {sitAndGoOver(table)
                ? 'See results'
                : userBusted(table)
                  ? 'Continue'
                  : 'Deal next hand'}
            </button>
          )}
          {!leaving && reviewBadge !== null && review === null && result !== null && (
            <button
              type="button"
              className="review-badge"
              data-worst={reviewBadge.worst}
              aria-label={reviewBadge.label}
              onClick={onOpenReview}
            >
              {reviewBadge.text}
            </button>
          )}
        </div>
        {showReview ? (
          <ReviewPanel
            handNumber={table.handNumber}
            entries={review.entries}
            onClose={onCloseReview}
            {...reviewHeader(table)}
          />
        ) : (
          <ActionLog
            entries={actionLog(table)}
            collapsed={logCollapsed}
            onCollapsedChange={onLogCollapsedChange}
          />
        )}
      </div>
      {/* Not over a held review (A-3); Continue clears it and the dialog opens (TASK-9.2). */}
      {!leaving && saveFailed !== null && (
        <SaveFailedDialog
          retrying={saveFailed.retrying}
          onRetry={saveFailed.onRetry}
          onLeave={onLeave}
        />
      )}
      {!leaving &&
        saveFailed === null &&
        table.config.gameType === 'cash' &&
        userBusted(table) &&
        review === null && (
          <BustDialog amount={buyIn(table.config.stake)} onRebuy={onRebuy} onLeave={onLeave} />
        )}
      {leavePrompt !== null && (
        <LeaveDialog onConfirm={leavePrompt.onConfirm} onCancel={leavePrompt.onCancel} />
      )}
      {settingsDialog !== null && <SettingsDialog {...settingsDialog} />}
    </>
  );
}

export type TableProps = TableSessionOptions & {
  /** Leave table (header and bust dialog), with the session's id. */
  readonly onLeave?: (sessionId: string) => void;
  readonly onHome?: () => void;
  /** Open the review by itself after a reviewed hand (REQ-050.2, default on); off shows a badge instead. */
  readonly autoOpenReview?: boolean;
  /** REQ-050.3: style labels on bot seats (default on). */
  readonly showOpponentStyles?: boolean;
  /** REQ-071.5: bot speech bubbles (default on). */
  readonly botBanter?: boolean;
  /** The action log's collapsed state, held by the caller (TASK-4.3 D-2; default expanded). */
  readonly logCollapsed?: boolean;
  readonly onLogCollapsedChange?: (collapsed: boolean) => void;
  /** The header Settings control and its overlay (TASK-12.3); absent: no Settings control (A-7). */
  readonly settingsOverlay?: SettingsOverlayOptions;
};

/** The header clock refreshes only when this is true (TASK-12.3 AC#10). */
export function clockTicking(step: NextStep, prompting: boolean, settingsOpen: boolean): boolean {
  return !settingsOpen && (prompting || step !== 'bot');
}

/** The badge's hand and its stored entries (null until graded). */
export interface BadgeState {
  readonly hand: CompletedHand;
  readonly entries: readonly StoredReviewEntry[] | null;
}

/** What Table holds for the hand it shows: `handNumber` is the hand number last rendered. */
export interface HandScoped {
  readonly handNumber: number;
  readonly review: HeldReview | null;
  readonly badge: BadgeState | null;
}

/** TASK-12.6 AC#5: the state once the table shows hand `handNumber`. Same hand: `state` itself. Another hand:
 *  nothing held, so a review or badge of an earlier hand is never kept (both are only created at the end of the
 *  hand being shown). */
export function scopeToHand(state: HandScoped, handNumber: number): HandScoped {
  return state.handNumber === handNumber ? state : { handNumber, review: null, badge: null };
}

/** The held review a badge click opens; null when there is no badge or it is not graded yet. */
export function reviewFromBadge(badge: BadgeState | null): HeldReview | null {
  return badge?.entries ? { hand: badge.hand, entries: badge.entries, open: true } : null;
}

/** REQ-103.6: what the polite live region reads while the check panel is up. */
export const CHECK_ANNOUNCEMENT = 'Correct fold';

export function Table({
  onLeave = () => undefined,
  onHome,
  onHandComplete: external,
  holdNextHand = false,
  autoOpenReview = true,
  showOpponentStyles = true,
  botBanter = true,
  logCollapsed = false,
  onLogCollapsedChange,
  settingsOverlay,
  ...options
}: TableProps): React.JSX.Element {
  const [review, setReview] = useState<HeldReview | null>(null);
  const [badge, setBadge] = useState<BadgeState | null>(null);
  // REQ-104: a lone preflop fold awaiting its grade holds the deal and shows nothing (D-2); the ref is read in
  // onHandGraded so a retried save never re-opens a closed review (A-7).
  const [foldWait, setFoldWait] = useState<CompletedHand | null>(null);
  const foldWaitRef = useRef<CompletedHand | null>(null);
  const holdForGrade = useCallback((hand: CompletedHand | null) => {
    foldWaitRef.current = hand;
    setFoldWait(hand);
  }, []);
  // Read through refs so onHandComplete stays stable and never restarts the next-hand timer.
  const externalRef = useRef(external);
  const autoOpenRef = useRef(autoOpenReview);
  // Set from table.config once useTableSession returns it, below.
  const unitRef = useRef<AmountUnit>('dollars');
  useEffect(() => {
    externalRef.current = external;
    autoOpenRef.current = autoOpenReview;
  }, [external, autoOpenReview]);
  const onHandComplete = useCallback(
    (hand: CompletedHand) => {
      externalRef.current?.(hand);
      const mode = afterHandReview(hand, autoOpenRef.current);
      if (mode === 'panel') setReview({ hand, entries: null, open: true });
      setBadge(mode === 'badge' ? { hand, entries: null } : null);
      holdForGrade(isLonePreflopFold(hand) ? hand : null);
    },
    [holdForGrade],
  );
  const onHandGraded = useCallback(
    (hand: CompletedHand, decisions: readonly HandRecordDecision[]) => {
      const entries = storedReviewEntries(hand, decisions, unitRef.current);
      setReview((r) => reviewGraded(r, hand, entries));
      setBadge((b) => (b?.hand === hand ? { ...b, entries } : b));
      const after = afterGradedLoneFold(hand, decisions);
      if (after === null || foldWaitRef.current !== hand) return;
      holdForGrade(null);
      if (after === 'panel') setReview({ hand, entries, open: true });
    },
    [holdForGrade],
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const check = useCheckPanel(settingsOpen, options.clockNow);
  // The hand number last rendered: a grade for another hand shows no panel (A-7).
  const shownHand = useRef(0);
  const showCheck = check.show;
  const onDecisionGraded = useCallback(
    (handNumber: number, index: number, entry: HandRecordDecision) => {
      if (handNumber === shownHand.current && showsCheckPanel(index, entry)) showCheck();
    },
    [showCheck],
  );
  const [prompting, setPrompting] = useState(false);
  const {
    table,
    sessionId,
    observedCounts,
    observed,
    act,
    dealNext,
    rebuy,
    leaving,
    leave,
    setSpeed,
    handSave,
    retrySave,
    elapsedMs,
  } = useTableSession({
    ...options,
    onHandComplete,
    onHandGraded,
    onDecisionGraded,
    holdNextHand: holdNextHand || review !== null || foldWait !== null,
    paused: prompting,
    frozen: settingsOpen,
    onLeft: () => onLeave(sessionId),
  });
  const bubbles = useBanter(table, banterWords, options.resume !== undefined, botBanter);
  const unit = amountUnit(table.config);
  useEffect(() => {
    unitRef.current = unit;
  }, [unit]);
  useEffect(() => {
    shownHand.current = table.handNumber;
  }, [table.handNumber]);

  const [hint, setHint] = useState(NO_HINT);
  const { createAdviceWorker = createProductionWorker } = options;
  const onHint = useCallback(() => {
    const decision = table.hand;
    if (decision === null) return;
    const toggled = toggleHint(hint, decision);
    setHint(toggled.state);
    if (!toggled.request) return;
    const view = playerView(decision, table.config.userSeat);
    // Never throws synchronously: a failure creating the worker rejects like any advice failure (A-6).
    Promise.resolve()
      .then(() => requestHint(sharedAdviceClient(createAdviceWorker), table, observedCounts()))
      .then(
        (rec) => setHint((s) => hintArrived(s, decision, hintCard(rec, view, table))),
        (error: unknown) => {
          console.error('Hint could not be worked out', error);
          setHint((s) => hintFailed(s, decision));
        },
      );
  }, [hint, table, observedCounts, createAdviceWorker]);
  const onAct = useCallback(
    (action: Action) => {
      const hinted = hintedAt(hint, table.hand);
      setHint(NO_HINT);
      act(action, hinted);
    },
    [act, hint, table.hand],
  );
  const bar = userActionBar(table);
  const status = shownHint(hint, table.hand, bar?.enabled === true);

  const dealNextButton = useRef<HTMLButtonElement>(null);
  // Deal next hand (Continue on a bust) is already on screen while the review is held, so focus can move
  // before Close unmounts.
  const closeReview = useCallback(() => {
    setReview((r) => r && { ...r, open: false });
    dealNextButton.current?.focus();
  }, []);
  // The review stays held, so the timed end never starts; App ends the session (TASK-5.8 A-1).
  const seeResults = (): void => onLeave(sessionId);
  const onDealNext = useCallback(() => {
    setReview(null);
    setBadge(null);
    holdForGrade(null);
    dealNext();
  }, [dealNext, holdForGrade]);
  // Neither the badge (A-6) nor a held review outlives its hand: both are dropped while rendering the next hand
  // number, so a badge click racing the deal can't hold the next hand (TASK-12.6 AC#5).
  const [shownHandNumber, setShownHandNumber] = useState(table.handNumber);
  if (shownHandNumber !== table.handNumber) {
    const next = scopeToHand({ handNumber: shownHandNumber, review, badge }, table.handNumber);
    setShownHandNumber(next.handNumber);
    setBadge(next.badge);
    setReview(next.review);
    setFoldWait(null);
  }
  const openReview = useCallback(() => {
    const r = reviewFromBadge(badge);
    if (r === null) return;
    setReview(r);
    setBadge(null);
  }, [badge]);

  const leaveButton = useRef<HTMLButtonElement>(null);
  // A-1, A-7: a hand in progress (as last rendered) asks first; between hands Leave table leaves at once.
  const onLeaveClick = (): void => {
    if (leaving) return;
    if (handInProgress(table)) setPrompting(true);
    else onLeave(sessionId);
  };
  const leavePrompt = prompting
    ? {
        onConfirm: () => {
          setPrompting(false);
          leave();
        },
        onCancel: () => {
          setPrompting(false);
          // WebKit does not focus a clicked button, so focus is set here (A-3).
          leaveButton.current?.focus();
        },
      }
    : null;

  const settingsButton = useRef<HTMLButtonElement>(null);
  const openSettings =
    settingsOverlay &&
    (() => {
      settingsOverlay.onOpen();
      setSettingsOpen(true);
    });
  const settingsDialog =
    settingsOverlay && settingsOpen
      ? {
          settings: settingsOverlay.settings,
          saveFailed: settingsOverlay.saveFailed,
          onSettingsChange: settingsOverlay.onSettingsChange,
          storageWarning: settingsOverlay.storageWarning,
          onResetAll: settingsOverlay.onResetAll,
          onClose: () => {
            setSettingsOpen(false);
            // WebKit does not focus a clicked button, so focus is set here (as for Leave table).
            settingsButton.current?.focus();
          },
        }
      : null;

  return (
    <>
      <TableView
        table={table}
        onAct={onAct}
        onLeave={onLeaveClick}
        onHome={onHome}
        onSettings={openSettings}
        settingsRef={settingsButton}
        settingsDialog={settingsDialog}
        onSpeedChange={setSpeed}
        review={review}
        onDealNext={onDealNext}
        onSeeResults={seeResults}
        onCloseReview={closeReview}
        dealNextRef={dealNextButton}
        onRebuy={rebuy}
        hint={status === 'none' ? null : { status, card: hint.card }}
        onHint={onHint}
        reviewBadge={badge?.entries ? summaryBadge(badge.entries.map((e) => e.grade)) : null}
        onOpenReview={openReview}
        leavePrompt={leavePrompt}
        saveFailed={
          handSave === 'saved' ? null : { retrying: handSave === 'retrying', onRetry: retrySave }
        }
        leaving={leaving}
        leaveRef={leaveButton}
        showOpponentStyles={showOpponentStyles}
        observed={observed}
        logCollapsed={logCollapsed}
        onLogCollapsedChange={onLogCollapsedChange}
        bubbles={bubbles}
        clock={
          <SessionClock
            elapsedMs={elapsedMs}
            hands={handsCompleted(table)}
            ticking={clockTicking(nextStep(table), prompting, settingsOpen)}
          />
        }
        checkPanel={check.visible}
      />
      {/* TASK-15.4 A-1: always mounted (the panel is aria-hidden); only its text changes. */}
      <div className="visually-hidden check-announcement" aria-live="polite">
        {check.visible ? CHECK_ANNOUNCEMENT : ''}
      </div>
    </>
  );
}
