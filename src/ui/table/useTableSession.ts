import { useCallback, useEffect, useRef, useState } from 'react';
import { newReplayCode, type ReplayCode } from '../../engine/deck';
import type { Action } from '../../engine/hand';
import {
  applyBotDecision,
  applyUserAction,
  botActionDelayMs,
  botTurn,
  completedHand,
  countObserved,
  dealHand,
  foldUserToLeave,
  MAX_SESSION_COUNT,
  nextHand,
  nextHandDelay,
  nextStep,
  rebuy as rebuyTable,
  seatSession,
  sitAndGoEndDelay,
  sitAndGoOver,
  userBusted,
  userObservedSnapshot,
  withSpeed,
  type BotTurn,
  type CompletedHand,
  type ObservedCounts,
  type SessionConfig,
  type Speed,
  type TableState,
  type UserDecision,
} from '../../table/session';
import { scheduleBotAction } from '../../table/bot-pace';
import { holdWait, resumeDelay, type HeldWait, type RunningWait } from '../../table/frozen-wait';
import {
  gradedDecisions,
  NO_GRADES,
  requestNewGrades,
  retryFailedGrades,
  type DecisionGrades,
} from '../../table/decision-grades';
import { decisionEntry, type HandRecordDecision, type HandStore } from '../../table/hand-record';
import { handWrite, sessionRecord } from '../../table/session-record';
import { sharedHandStore } from '../../storage/hand-store';
import { useSessionClock } from './useSessionClock';
import {
  sharedAdviceClient,
  createAdviceWorker as createProductionWorker,
  type WorkerLike,
} from '../advice/advice-client';

export interface TableSessionOptions {
  readonly config?: Partial<SessionConfig>;
  readonly newCode?: () => ReplayCode;
  readonly onHandComplete?: (hand: CompletedHand) => void;
  /** Called once per completed hand with its graded entries, after every grade of the hand has resolved and
   *  before its record is added (TASK-9.3). */
  readonly onHandGraded?: (hand: CompletedHand, decisions: readonly HandRecordDecision[]) => void;
  /** Called once per user decision when its grade (requested as the decision is made) resolves, with the hand's
   *  number, the decision's 0-based index in the hand and its stored entry; never for a retried grade (TASK-15.1). */
  readonly onDecisionGraded?: (
    handNumber: number,
    index: number,
    decision: HandRecordDecision,
  ) => void;
  /** While true no next hand is dealt; turning it off starts a fresh delay (E09 seam, A-3). */
  readonly holdNextHand?: boolean;
  /**
   * Used only if no app-wide advice client exists yet, to create its worker; ignored once one exists
   * (main.tsx and the e2e harnesses create it at load). Default: the production worker.
   */
  readonly createAdviceWorker?: () => WorkerLike;
  /** Where each completed hand's record is written. Default: the app-wide IndexedDB store. */
  readonly handStore?: HandStore;
  /** A stored session to continue instead of seating `config`: no start record is written (A-6). */
  readonly resume?: ResumedSession;
  /** While true no deal or bot step is scheduled, and a bot reply in flight is dropped (TASK-10.2 A-2). */
  readonly paused?: boolean;
  /** TASK-12.3: while true, everything `paused` does, plus the done-step wait (next hand or sit-and-go end) is
   *  suspended keeping its remaining time, and the session clock stops. */
  readonly frozen?: boolean;
  /** Called once: after leave() once the hand is done and its write has settled, or 1.5 s after a hand that
   *  ended the sit-and-go and once its write has succeeded (TASK-5.7 A-5, TASK-13.3 Q-3). */
  readonly onLeft?: () => void;
  /** The monotonic time source of the session clock (TASK-4.9 A-8). Default: performance.now(). */
  readonly clockNow?: () => number;
}

/** A restored table ready to deal, with the stored session's id and start time (D-4). */
export interface ResumedSession {
  readonly table: TableState;
  readonly sessionId: string;
  readonly startedAt: Date;
  /** Restored observed counts (restoreObserved); {} when absent. */
  readonly observed?: ObservedCounts;
  /** The stored playing time to continue from (TASK-4.9); 0 when absent. */
  readonly playingMs?: number;
}

/** The done hand's write inputs, kept so a retry writes exactly what the first attempt would have (A-4). */
interface HandToWrite {
  readonly table: TableState;
  readonly done: CompletedHand;
  readonly completedAt: Date;
  /** The session's playing time when the hand finished (TASK-4.9 A-5). */
  readonly playingMs: number;
  readonly counts: ObservedCounts;
  readonly store: HandStore;
}

/** 'saved' normally; 'failed' once the done hand's write rejected; 'retrying' while retrySave's write runs. */
export type HandSave = 'saved' | 'failed' | 'retrying';

/** A new session id: 32 lowercase hex characters from 16 CSPRNG bytes (A-8). */
function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The deal after a done hand (auto-deal and Deal next hand): `t` unchanged unless the hand is done and the
 *  user is not busted (A-3) and the sit-and-go is not over (TASK-5.2 D-2). */
export function dealAfterDone(t: TableState, code: ReplayCode): TableState {
  return nextStep(t) === 'done' && !userBusted(t) && !sitAndGoOver(t)
    ? dealHand(nextHand(t), code)
    : t;
}

/** Rebuy then deal (A-2): `t` unchanged unless the user is busted, after the bust hand or on a restored bust,
 *  and below the rebuy limit (TASK-3.21 A-2). */
export function rebuyAndDeal(t: TableState, code: ReplayCode): TableState {
  return userBusted(t) && t.rebuys < MAX_SESSION_COUNT
    ? dealHand(rebuyTable(t.hand === null ? t : nextHand(t)), code)
    : t;
}

const noop = (): void => undefined;
const isConstraintError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'ConstraintError';
let pending: Promise<void> = Promise.resolve();

/** Adds `write` to the chain tableWritesSettled waits for; its rejection is swallowed there. */
function track(write: Promise<unknown>): void {
  pending = Promise.all([pending, write.then(noop, noop)]).then(noop);
}

/** Resolves once every start-record put and hand write issued so far by any table has settled. Never
 *  rejects (failures are already logged). Home awaits it before reading the paused session (A-2). */
export function tableWritesSettled(): Promise<void> {
  return pending;
}

/**
 * Asks the app-wide advice worker for a bot decision. Never throws synchronously: a failure creating the
 * worker or client rejects the promise, like any other advice failure.
 */
export function requestBotDecision(create: () => WorkerLike, turn: BotTurn): Promise<Action> {
  return Promise.resolve().then(() =>
    sharedAdviceClient(create).decideBot(turn.view, turn.style, turn.seed),
  );
}

/**
 * Asks the app-wide advice worker to grade the user's decision with its observed-stats snapshot and returns
 * the stored entry. Never throws synchronously: a failure creating the worker or client rejects the promise.
 */
export function requestDecisionGrade(
  create: () => WorkerLike,
  decision: UserDecision,
): Promise<HandRecordDecision> {
  return Promise.resolve()
    .then(() =>
      sharedAdviceClient(create).grade(decision.view, decision.action.type, decision.observed),
    )
    .then((result) => decisionEntry(result, decision));
}

/**
 * Holds the session and runs the deal step one macrotask later. Each bot action shows
 * botActionDelayMs(speed) after its step is scheduled (0 at Rapid, REQ-011.1; a fresh 800–2900 ms at
 * Realistic, REQ-011.2), with the decision computed during the wait (scheduleBotAction); 0 while leaving.
 * Nothing runs on the user's turn.
 * Bot decisions are computed by the app-wide advice worker; replies after unmount or for an old turn are dropped.
 * At mount the session's start record is put in the hand store, unless the session is resumed. After a hand
 * its record and the session's next-hand state are written together, and the next one is dealt NEXT_HAND_DELAY_MS later
 * (unless held) or once that write completes, whichever is later; a failed write deals nothing more and sets
 * handSave to 'failed' until retrySave() succeeds (TASK-13.3).
 * Each completed hand is also added to the session's observed counts (TASK-8.1), which are written with its
 * session record and start from the resumed session's counts, else empty (TASK-8.6); each user action stores
 * the snapshot built from them.
 * Each user decision is graded by the advice worker as soon as it is made (TASK-9.3 A-1); the hand's record is
 * written from those entries once they have all resolved, and a failed grade fails the write (A-3).
 * leave() folds the user's hand at once (TASK-10.2), deals nothing more and calls onLeft once the hand is
 * done and its write has settled.
 * A hand that ends the sit-and-go deals nothing more: onLeft is called once sitAndGoEndDelay has passed (unless
 * held) and the hand's write has succeeded, whichever is later (TASK-5.7, TASK-13.3 Q-3).
 * setSpeed() changes table.config.speed (TASK-3.15): a pending bot wait restarts at the new speed (A-1), and
 * the next hand write stores it (A-2).
 */
export function useTableSession({
  config,
  newCode = newReplayCode,
  onHandComplete,
  onHandGraded,
  onDecisionGraded,
  holdNextHand = false,
  createAdviceWorker = createProductionWorker,
  handStore,
  resume,
  paused = false,
  frozen = false,
  onLeft,
  clockNow,
}: TableSessionOptions): {
  table: TableState;
  /** The stored session's id (32 lowercase hex). */
  sessionId: string;
  /** The session's observed counts so far (read in event handlers, e.g. the hint request). */
  observedCounts: () => ObservedCounts;
  /** The same counts as render state, set once a finished hand is counted (TASK-3.14 D-2). */
  observed: ObservedCounts;
  act: (action: Action, hinted?: boolean) => void;
  dealNext: () => void;
  rebuy: () => void;
  /** True from leave() on. */
  leaving: boolean;
  /** Folds the user's hand (foldUserToLeave) and ends the session after it; a no-op if already leaving. */
  leave: () => void;
  /** Plays the session at `speed` from the next bot action on; a no-op while leaving. */
  setSpeed: (speed: Speed) => void;
  handSave: HandSave;
  /** Repeats the failed write (A-4) after asking again for failed grades (A-3); a no-op unless 'failed' and
   *  not leaving. */
  retrySave: () => void;
  /** The session's playing time so far, in whole ms (TASK-4.9). */
  elapsedMs: () => number;
} {
  const [table, setTable] = useState(() => resume?.table ?? seatSession(config));
  const reported = useRef<number | null>(null);
  // Read in callbacks and updaters; `shownObserved` is its copy for rendering (TASK-3.14 D-2).
  const [shownObserved, setShownObserved] = useState<ObservedCounts>(resume?.observed ?? {});
  const observed = useRef(shownObserved);
  const [sessionId] = useState(() => resume?.sessionId ?? newSessionId());
  const [startedAt] = useState(() => resume?.startedAt ?? new Date());
  const elapsedMs = useSessionClock(resume?.playingMs ?? 0, clockNow, frozen);
  // TASK-12.3 D-3: the done-step wait now scheduled, and the remainder kept while frozen.
  const runningWait = useRef<RunningWait | null>(null);
  const heldWait = useRef<HeldWait | null>(null);
  // The start record (A-3): written once per mount from the seated table; each hand's write waits for it.
  // A failure is logged and does not stop dealing, as every hand's write puts the full session record.
  // A resumed session is already stored ready for this hand, so nothing is written (A-6).
  const [initialTable] = useState(table);
  const started = useRef<Promise<void> | null>(resume === undefined ? null : Promise.resolve());
  useEffect(() => {
    if (started.current !== null) return;
    started.current = (handStore ?? sharedHandStore())
      .putSession(
        sessionRecord(initialTable, { sessionId, startedAt, updatedAt: startedAt, playingMs: 0 }),
      )
      .catch((error: unknown) => {
        console.error('Session could not be saved', error);
      });
    track(started.current);
  }, [handStore, initialTable, sessionId, startedAt]);
  // Read through a ref so a new callback each render never restarts the next-hand timer (D-5).
  const callback = useRef(onHandComplete);
  const gradedCallback = useRef(onHandGraded);
  const decisionGradedRef = useRef(onDecisionGraded);
  const leftCallback = useRef(onLeft);
  const waitNow = useRef(clockNow);
  useEffect(() => {
    waitNow.current = clockNow;
    callback.current = onHandComplete;
    gradedCallback.current = onHandGraded;
    decisionGradedRef.current = onDecisionGraded;
    leftCallback.current = onLeft;
  });
  const [leaving, setLeaving] = useState(false);
  // Read in callbacks; set with `leaving` in leave().
  const leavingRef = useRef(false);
  const left = useRef(false);
  const write = useRef<Promise<void>>(Promise.resolve());
  const grades = useRef<DecisionGrades>(NO_GRADES);
  const [handSave, setHandSave] = useState<HandSave>('saved');
  const lastHand = useRef<HandToWrite | null>(null);
  // Set synchronously by retrySave, so a second Retry before the re-render starts no write (TASK-13.14 D-1).
  const retryInFlight = useRef(false);
  // One attempt at the done hand's write, first or retried: logs a failure and shows it unless leaving. A retry
  // that finds the hand already stored (ConstraintError) counts as saved: the session was stored with it.
  const writeHand = useCallback(
    (hand: HandToWrite, retry = false): Promise<void> => {
      const attempt = gradedDecisions(grades.current, hand.table).then((decisions) => {
        gradedCallback.current?.(hand.done, decisions);
        const { record, session } = handWrite(
          hand.table,
          {
            sessionId,
            startedAt,
            completedAt: hand.completedAt,
            playingMs: hand.playingMs,
          },
          decisions,
          hand.counts,
        );
        return (started.current ?? Promise.resolve()).then(() =>
          hand.store.add(record, session).catch((error: unknown) => {
            if (retry && isConstraintError(error)) return;
            throw error;
          }),
        );
      });
      attempt.then(
        () => {
          retryInFlight.current = false;
          setHandSave('saved');
        },
        (error: unknown) => {
          retryInFlight.current = false;
          console.error('Hand record could not be saved', error);
          if (!leavingRef.current) setHandSave('failed');
        },
      );
      track(attempt);
      return attempt;
    },
    [sessionId, startedAt],
  );
  useEffect(() => {
    grades.current = requestNewGrades(
      grades.current,
      table,
      (d) => requestDecisionGrade(createAdviceWorker, d),
      (i, e) => decisionGradedRef.current?.(table.handNumber, i, e),
    );
    const step = nextStep(table);
    if ((paused || frozen) && (step === 'deal' || step === 'bot')) return undefined;
    if (step === 'deal') {
      const timer = setTimeout(() => {
        // Drawn outside the updater so a doubled updater call cannot draw twice.
        const code = newCode();
        setTable((t) => dealHand(t, code));
      }, 0);
      return () => clearTimeout(timer);
    }
    if (step === 'bot') {
      const turnTable = table;
      let turn: BotTurn | null = null;
      // The cancel function is the cleanup: a reply after unmount or for an old step is dropped.
      return scheduleBotAction({
        // Leaving: bots finish the hand at once (D-4).
        delayMs: leaving ? 0 : botActionDelayMs(table.config.speed),
        decide: () => {
          turn = botTurn(turnTable);
          return requestBotDecision(createAdviceWorker, turn);
        },
        apply: (action) => setTable((t) => applyBotDecision(t, turn as BotTurn, action)),
        fail: (error) =>
          setTable(() => {
            throw error;
          }),
      });
    }
    if (step === 'done' && table.handNumber !== reported.current) {
      reported.current = table.handNumber;
      const done = completedHand(table);
      if (done !== null) {
        // Counted now so the stored record and the next hint use the same counts (TASK-8.6 A-6).
        const counts = countObserved(observed.current, done);
        observed.current = counts;
        queueMicrotask(() => setShownObserved(counts));
        lastHand.current = {
          table,
          done,
          completedAt: new Date(),
          playingMs: elapsedMs(),
          counts,
          store: handStore ?? sharedHandStore(),
        };
        write.current = writeHand(lastHand.current);
        callback.current?.(done);
      }
    }
    let cancelled = false;
    const notify = (): void => {
      if (cancelled || left.current) return;
      left.current = true;
      leftCallback.current?.();
    };
    if (leaving && step === 'done') {
      write.current.then(notify, notify);
      return () => {
        cancelled = true;
      };
    }
    // No timed end or deal while the last hand is unsaved (TASK-13.3 D-1).
    if (handSave !== 'saved') return undefined;
    const now = (): number => waitNow.current?.() ?? performance.now();
    if (frozen) {
      const running = runningWait.current;
      if (running !== null && running.handNumber === table.handNumber) {
        heldWait.current = holdWait(running, now());
        runningWait.current = null;
      }
      return undefined;
    }
    const end = sitAndGoEndDelay(table, holdNextHand || leaving);
    const full = end ?? nextHandDelay(table, holdNextHand || leaving);
    if (full === null) {
      runningWait.current = null;
      return undefined;
    }
    const delay = resumeDelay(heldWait.current, table.handNumber, full);
    heldWait.current = null;
    runningWait.current = { handNumber: table.handNumber, startedAt: now(), delayMs: delay };
    const timer = setTimeout(() => {
      if (end !== null) {
        write.current.then(notify, () => undefined);
        return;
      }
      write.current.then(
        () => {
          if (cancelled) return;
          const code = newCode();
          setTable((t) => dealAfterDone(t, code));
        },
        () => undefined,
      );
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    table,
    newCode,
    holdNextHand,
    createAdviceWorker,
    handStore,
    sessionId,
    startedAt,
    paused,
    frozen,
    leaving,
    handSave,
    writeHand,
    elapsedMs,
  ]);

  const act = useCallback((action: Action, hinted?: boolean) => {
    setTable((t) =>
      nextStep(t) === 'user'
        ? applyUserAction(t, action, userObservedSnapshot(t, observed.current), hinted === true)
        : t,
    );
  }, []);
  const observedCounts = useCallback(() => observed.current, []);

  /** Deals the next hand once its record is written, by the auto-deal's code path; a no-op unless the hand
   *  is done, on a bust (A-3), and never after a failed write. */
  const dealNext = useCallback(() => {
    if (leavingRef.current) return;
    write.current.then(
      () => {
        const code = newCode();
        setTable((t) => dealAfterDone(t, code));
      },
      () => undefined,
    );
  }, [newCode]);

  /** Rebuys and deals the next hand once the bust hand's record is written (A-2); a no-op unless the user is
   *  busted, and never after a failed write. */
  const rebuy = useCallback(() => {
    if (leavingRef.current) return;
    write.current.then(
      () => {
        const code = newCode();
        setTable((t) => rebuyAndDeal(t, code));
      },
      () => undefined,
    );
  }, [newCode]);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    setTable((t) => foldUserToLeave(t));
  }, []);

  const setSpeed = useCallback((speed: Speed) => {
    if (leavingRef.current) return;
    setTable((t) => withSpeed(t, speed));
  }, []);

  const retrySave = useCallback(() => {
    const hand = lastHand.current;
    if (retryInFlight.current || handSave !== 'failed' || leavingRef.current || hand === null)
      return;
    retryInFlight.current = true;
    setHandSave('retrying');
    grades.current = retryFailedGrades(grades.current, hand.table, (d) =>
      requestDecisionGrade(createAdviceWorker, d),
    );
    write.current = writeHand(hand, true);
  }, [handSave, createAdviceWorker, writeHand]);

  return {
    table,
    sessionId,
    observedCounts,
    observed: shownObserved,
    act,
    dealNext,
    rebuy,
    leaving,
    leave,
    setSpeed,
    handSave,
    retrySave,
    elapsedMs,
  };
}
