import { replayCodeFromWords, shuffledDeck, type ReplayCode } from '../engine/deck';
import {
  applyAction,
  createHand,
  nextButton,
  type Action,
  type ActionRecord,
  type ApplyResult,
  type GameType as HandGameType,
  type HandConfig,
  type HandState,
  type SeatConfig,
  type SeatNumber,
  type Stakes,
} from '../engine/hand';
import {
  checkDeal,
  checkStep,
  describeAction,
  INVARIANTS,
  MAX_BETS_PER_STREET,
  type ActionStep,
  type Violation,
} from '../engine/invariants';
import { SIT_AND_GO_STARTING_CHIPS, sitAndGoLevel, sitAndGoStakes } from '../engine/sit-and-go';
import {
  forgetSeats,
  playerView,
  rememberShowdown,
  showdownOf,
  type EarlierShowdown,
  type PlayerView,
  type SeatPolicy,
} from '../engine/player-view';
import {
  nextReplacementName,
  seatLineUp,
  seatStyleList,
  type LineUpPreset,
  type LineUpSeat,
} from '../bots/lineup';
import type { StyleName } from '../bots/style';
import { betRecord, type BetRecord, type DecisionSink, type DecisionTrace } from './bet-record';
import { seatStylesPolicyFactory, seededTagPolicy } from './policy';

export { MAX_BETS_PER_STREET };
export const PLAYTEST_STAKES: Stakes = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
export const CASH_BUY_IN = 160; // 20 × bigBet (REQ-007.1)
/** runPlaytest keeps at most this many earlier showdowns per table (oldest dropped first). */
export const EARLIER_SHOWDOWN_LIMIT = 1000;
/** The playtest's user seat (seatLineUp(preset, size, 1)). */
export const PLAYTEST_USER_SEAT: SeatNumber = 1;

export type GameType = 'cash' | 'sng';
export interface GameRules {
  readonly stakes: Stakes;
  readonly startingStack: number;
  /** A seat that ends a hand on 0 starts the next at startingStack (cash), or sits out (sng). */
  readonly rebuy: boolean;
  /** Replay-code word 2. */
  readonly codeWord: number;
  /** Passed to createHand. */
  readonly gameType: HandGameType;
  /** Passed to createHand: null in cash, the sit-and-go level otherwise. */
  readonly level: number | null;
}
export const GAMES: Readonly<Record<GameType, GameRules>> = {
  cash: {
    stakes: PLAYTEST_STAKES,
    startingStack: CASH_BUY_IN,
    rebuy: true,
    codeWord: 0,
    gameType: 'cash',
    level: null,
  },
  sng: {
    stakes: sitAndGoStakes(1),
    startingStack: SIT_AND_GO_STARTING_CHIPS,
    rebuy: false,
    codeWord: 1,
    gameType: 'sit-and-go',
    level: 1,
  },
};

export interface PlaytestOptions {
  readonly hands: number;
  readonly seed: number;
  readonly size: number;
  /** Default 'cash'. */
  readonly game?: GameType;
  /** Seat 1 plays the user (TAG), seats 2..size the preset's styles (seatStylesPolicyFactory); in cash a bot
   *  that busts is replaced by a new bot of the same style (REQ-007.5). An explicit seams.makePolicy wins.
   *  Default: defaultPolicyFactory. */
  readonly lineUp?: LineUpPreset;
  /** The styles of seats 2..size (seatStyleList), seated and replaced as lineUp's are. Not with lineUp. */
  readonly seatStyles?: readonly StyleName[];
  /** Passed to every hand as HandSetup.userPolicy. Default: none. */
  readonly userPolicy?: PolicyFactory;
}
/** One hand's table. */
export interface HandSetup {
  /** Default 'cash'. */
  readonly game?: GameType;
  /** The sit-and-go level this hand is dealt at (REQ-008.2). Default 1; cash ignores it. */
  readonly level?: number;
  /** One per seat 1..size; 0 = not dealt in. Default: every seat at GAMES[game].startingStack. */
  readonly stacks?: readonly number[];
  /** Previous hand's final {seat, stack} for each seat dealt into it, on the same table; enables the AC#9
   *  cross-hand check. */
  readonly previous?: readonly SeatConfig[];
  /** Earlier hands at this table that reached showdown, oldest first; passed to every view as given (runPlaytest
   *  passes a deep-frozen list without replaced players' hands). Default []. */
  readonly earlierShowdowns?: readonly EarlierShowdown[];
  /** Seat 1's policy, replacing the one makePolicy, the line-up or the default gives it. Other seats are
   *  unchanged. Default: none. */
  readonly userPolicy?: PolicyFactory;
}
/** Makes the policy for one seat of one hand. Default: defaultPolicyFactory(seats dealt in). A bot policy passes
 *  each traced decision to `sink` when given (playtest bet records only). */
export type PolicyFactory = (code: ReplayCode, seat: SeatNumber, sink?: DecisionSink) => SeatPolicy;
/** Called after every applied player action with the exact view the policy decided on; returns the violations it
 *  found ([] when clean). playHand always passes the view. */
export type ActionHook = (step: ActionStep, view?: PlayerView) => readonly Violation[];

/** One hook that runs `hooks` in order and returns all their violations, e.g. composeChecks(checkStep, styleCheck). */
export function composeChecks(...hooks: readonly ActionHook[]): ActionHook {
  return (step, view) => hooks.flatMap((hook) => hook(step, view));
}
export interface PlaytestEngine {
  readonly createHand: (config: HandConfig) => HandState;
  readonly applyAction: (state: HandState, action: Action) => ApplyResult;
}
/** Test seams; the CLI entry passes none. */
export interface PlaytestSeams {
  /** Default: defaultPolicyFactory(seats dealt in) (TAG in every seat). */
  readonly makePolicy?: PolicyFactory;
  /** Default: checkStep. A custom hook replaces it (compose with checkStep to keep the built-in checks). */
  readonly onAction?: ActionHook;
  /** Default: the real engine. */
  readonly engine?: PlaytestEngine;
  /** Called once per accepted bot bet or raise, or traced bluff of another action, in action order. Default: no
   *  records are built. */
  readonly onBet?: (record: BetRecord) => void;
}
export interface HandViolation {
  /** 1-based among player actions (blinds excluded). */
  readonly actionNumber: number;
  /** The proposed action. */
  readonly action: Action;
  /** Non-empty. */
  readonly violations: readonly Violation[];
}
/** Everything needed to replay a hand (REQ-013.3). Plain data. */
export interface HandRecord {
  readonly replayCode: ReplayCode;
  readonly stakes: Stakes;
  /** Dealt-in seats with their starting stacks, ascending. */
  readonly seats: readonly SeatConfig[];
  readonly button: SeatNumber;
  /** Every applied player action in order; blinds excluded. */
  readonly actions: readonly Action[];
  readonly game: GameType;
  /** Table size, counting seats not dealt in. */
  readonly size: number;
  /** sng only: the sit-and-go level the hand was dealt at. */
  readonly level?: number;
}
export interface PlayedHand {
  /** 1-based in the run. */
  readonly number: number;
  readonly record: HandRecord;
  /** Last state (complete unless abandoned); includes the violating action if the engine accepted it. */
  readonly final: HandState;
  readonly violations: number;
  /** The action that stopped the hand, or null. */
  readonly violation: HandViolation | null;
  /** Problems found at the deal (A-6); [] when clean. Non-empty ⇒ no actions were played. */
  readonly dealViolations: readonly Violation[];
  /** --lineup runs only: seats 1..size at this hand's deal (seat 1 the user). */
  readonly lineUp?: readonly LineUpSeat[];
  /** --lineup runs only: bot seats whose bot is new at this hand (replaced after the previous hand), ascending. */
  readonly replaced?: readonly SeatNumber[];
}
/** A hand that stopped at a violation. */
export type ViolatingHand = PlayedHand & { readonly violation: HandViolation };
export interface PlaytestSummary {
  readonly handsPlayed: number;
  readonly foldOuts: number;
  readonly showdowns: number;
  readonly playerActions: number;
  readonly cappedStreets: number;
  readonly largestPot: number;
  readonly firstReplayCode: ReplayCode;
  readonly lastReplayCode: ReplayCode;
  readonly violations: number;
  /** Hands violating each id: every INVARIANTS id, then custom ids in first-seen order. */
  readonly violationCounts: Readonly<Record<string, number>>;
  /** The earliest hand with violations. */
  readonly firstViolation: PlayedHand | null;
}

const allTag: PolicyFactory = (code, _seat, sink) => seededTagPolicy(code, sink);

/** seededTagPolicy(code) (TAG with the worker's per-decision seed) in every seat, at every size. */
export const defaultPolicyFactory: (size: number) => PolicyFactory = () => allTag;

/** Hand k's code: replayCodeFromWords([floor(seed / 2^32), seed mod 2^32, GAMES[game].codeWord, k]).
 *  Throws RangeError on bad input. */
export function handReplayCode(
  seed: number,
  handNumber: number,
  game: GameType = 'cash',
): ReplayCode {
  if (!Number.isInteger(handNumber) || handNumber < 1) {
    throw new RangeError('Hand number must be a whole number of at least 1');
  }
  return replayCodeFromWords([
    Math.floor(seed / 2 ** 32),
    seed >>> 0,
    GAMES[game].codeWord,
    handNumber,
  ]);
}

/** A player action's record (never a blind) back to the Action that produced it. */
export function toAction({ seat, type, amount }: ActionRecord): Action {
  if (type === 'fold' || type === 'check') return { seat, type };
  return { seat, type: type as 'call' | 'bet' | 'raise', amount };
}

const realEngine: PlaytestEngine = { createHand, applyAction };

/** Deals and plays one hand from `code` at `setup` (default: cash, every seat at the buy-in). Checks the deal
 *  first and plays no action if it has a violation; otherwise stops at the first action with a violation (an
 *  engine rejection always is one). Throws RangeError if `setup.stacks` isn't one stack per seat. */
export function playHand(
  code: ReplayCode,
  size: number,
  button: SeatNumber,
  number = 1,
  seams: PlaytestSeams = {},
  setup: HandSetup = {},
): PlayedHand {
  const { game = 'cash', level = 1, previous, earlierShowdowns = [], userPolicy } = setup;
  const rules =
    game === 'sng' ? { ...GAMES.sng, level, stakes: sitAndGoStakes(level) } : GAMES[game];
  const stacks = setup.stacks ?? Array.from({ length: size }, () => rules.startingStack);
  if (stacks.length !== size) throw new RangeError('Stacks must list one stack per seat');
  const seats = stacks.flatMap((stack, i) => (stack > 0 ? [{ seat: i + 1, stack }] : []));
  const {
    makePolicy = defaultPolicyFactory(seats.length),
    onAction = checkStep,
    engine = realEngine,
    onBet,
  } = seams;
  // The decision the current policy call traced, if its seat records them.
  let last: DecisionTrace | null;
  const sink: DecisionSink | undefined =
    onBet === undefined
      ? undefined
      : (trace) => {
          last = trace;
        };
  let state = engine.createHand({
    stakes: rules.stakes,
    seats,
    button,
    deck: shuffledDeck(code),
    gameType: rules.gameType,
    level: rules.level,
  });
  const dealViolations = checkDeal(state, previous, rules.rebuy ? rules.startingStack : null);
  const policies = new Map(
    seats.map(({ seat }) => [
      seat,
      seat === PLAYTEST_USER_SEAT && userPolicy !== undefined
        ? userPolicy(code, seat)
        : makePolicy(code, seat, sink),
    ]),
  );
  let violation: HandViolation | null = null;
  let actionNumber = 0;
  while (dealViolations.length === 0 && state.toAct !== null) {
    const policy = policies.get(state.toAct) as SeatPolicy;
    const view = playerView(state, state.toAct, earlierShowdowns);
    last = null;
    const action = policy(view);
    const result = engine.applyAction(state, action);
    actionNumber++;
    const traced = last as DecisionTrace | null;
    if (
      onBet !== undefined &&
      result.ok &&
      traced?.decision.action === action &&
      (action.type === 'bet' || action.type === 'raise' || traced.decision.bluff !== null)
    ) {
      onBet(betRecord(number, actionNumber, traced));
    }
    let found = onAction({ before: state, action, result }, view);
    if (found.length > 0 || !result.ok) {
      if (found.length === 0 && !result.ok) {
        found = [
          {
            invariant: 'legal-action',
            message: `engine rejected ${describeAction(action)} (${result.error.code})`,
          },
        ];
      }
      violation = { actionNumber, action, violations: found };
      if (result.ok) state = result.state;
      break;
    }
    state = result.state;
  }
  const actions = state.actions
    .filter((a) => a.type !== 'small-blind' && a.type !== 'big-blind')
    .map(toAction);
  return {
    number,
    record: {
      replayCode: code,
      stakes: rules.stakes,
      seats,
      button,
      actions,
      game,
      size,
      ...(game === 'sng' ? { level } : {}),
    },
    final: state,
    violations: dealViolations.length + (violation?.violations.length ?? 0),
    violation,
    dealViolations,
  };
}

/** Streets of `state` whose bet count (the big blind counting as 1 preflop) reached the cap. */
function cappedStreets(state: HandState): number {
  const counts = new Map<string, number>();
  for (const a of state.actions) {
    if (a.type === 'big-blind' || a.type === 'bet' || a.type === 'raise') {
      counts.set(a.street, (counts.get(a.street) ?? 0) + 1);
    }
  }
  return [...counts.values()].filter((count) => count >= MAX_BETS_PER_STREET).length;
}

/** Totals over `hands` (consumed one at a time, never retained). Throws RangeError if empty. */
export function summarize(hands: Iterable<PlayedHand>): PlaytestSummary {
  let handsPlayed = 0;
  let foldOuts = 0;
  let showdowns = 0;
  let playerActions = 0;
  let capped = 0;
  let largestPot = 0;
  let violations = 0;
  const violationCounts: Record<string, number> = {};
  for (const id of INVARIANTS) violationCounts[id] = 0;
  let firstViolation: PlayedHand | null = null;
  let firstReplayCode: ReplayCode | undefined;
  let lastReplayCode: ReplayCode | undefined;
  for (const hand of hands) {
    const { final, record } = hand;
    handsPlayed++;
    if (final.result?.endedBy === 'fold') foldOuts++;
    if (final.result?.endedBy === 'showdown') showdowns++;
    playerActions += record.actions.length;
    capped += cappedStreets(final);
    // D-5: all chips put in the middle, including the uncalled bet returned to its bettor.
    const pot =
      (final.result?.awards ?? []).reduce((sum, award) => sum + award.amount, 0) +
      (final.result?.returned?.amount ?? 0);
    largestPot = Math.max(largestPot, pot);
    violations += hand.violations;
    if (hand.violations > 0) {
      firstViolation ??= hand;
      const found = [...hand.dealViolations, ...(hand.violation?.violations ?? [])];
      for (const id of new Set(found.map((v) => v.invariant))) {
        violationCounts[id] = (violationCounts[id] ?? 0) + 1;
      }
    }
    firstReplayCode ??= record.replayCode;
    lastReplayCode = record.replayCode;
  }
  if (firstReplayCode === undefined || lastReplayCode === undefined) {
    throw new RangeError('No hands to summarise');
  }
  return {
    handsPlayed,
    foldOuts,
    showdowns,
    playerActions,
    cappedStreets: capped,
    largestPot,
    firstReplayCode,
    lastReplayCode,
    violations,
    violationCounts,
    firstViolation,
  };
}

/** Plays options.hands hands; calls onHand after each (not retained, so memory is O(1) in hands).
 *  Stacks carry over between hands (D-8): in cash a seat that ends on 0 rebuys (with a line-up, a bot that ends
 *  on 0 is replaced by a new bot of the same style); in sng it sits out, and a new sit-and-go starts when one seat
 *  has every chip. A table starts with every seat at the starting stack, the button at seat 1 and the preset's
 *  seats, also after a hand with a violation (A-2, A-3). Each hand's views get the table's earlier showdowns
 *  (the last EARLIER_SHOWDOWN_LIMIT, deep-frozen), which restart with the table; a replaced bot's seat loses the
 *  previous player's shown hands. */
export function runPlaytest(
  options: PlaytestOptions,
  onHand?: (hand: PlayedHand) => void,
  seams: PlaytestSeams = {},
): PlaytestSummary {
  const { hands, seed, size, game = 'cash', lineUp, seatStyles, userPolicy } = options;
  const rules = GAMES[game];
  if (seatStyles !== undefined && (lineUp !== undefined || seatStyles.length !== size - 1)) {
    throw new RangeError('seatStyles needs size - 1 styles and no lineUp');
  }
  const preset =
    lineUp !== undefined
      ? seatLineUp(lineUp, size, 1)
      : seatStyles !== undefined
        ? seatStyleList(seatStyles)
        : undefined;
  function* play(): Generator<PlayedHand> {
    let setup: HandSetup = { game };
    // Hand number within the current sit-and-go: 1 at a fresh table (start, after a finish or a violation).
    let sngHand = 0;
    let button = 1;
    let seats = preset;
    let position = 0;
    let replaced: SeatNumber[] = [];
    let showdowns: readonly EarlierShowdown[] = [];
    for (let k = 1; k <= hands; k++) {
      const handSeams =
        seats === undefined || seams.makePolicy !== undefined
          ? seams
          : { ...seams, makePolicy: seatStylesPolicyFactory(seats) };
      sngHand = setup.stacks === undefined ? 1 : sngHand + 1;
      const played = playHand(handReplayCode(seed, k, game), size, button, k, handSeams, {
        ...setup,
        level: sitAndGoLevel(sngHand),
        userPolicy,
      });
      const hand = seats === undefined ? played : { ...played, lineUp: seats, replaced };
      onHand?.(hand);
      yield hand;
      setup = { game };
      button = 1;
      replaced = [];
      const { final } = hand;
      if (hand.violations > 0 || final.result === null) {
        seats = preset;
        position = 0;
        showdowns = [];
        continue;
      }
      const stackOf = (seat: SeatNumber) => final.players.find((p) => p.seat === seat)?.stack ?? 0;
      if (seats !== undefined && rules.rebuy) {
        for (const { seat, kind, style } of seats) {
          if (kind !== 'bot' || stackOf(seat) !== 0) continue;
          const names = seats.flatMap((s) => (s.name === null ? [] : [s.name]));
          const { name, next } = nextReplacementName(position, names);
          position = next;
          seats = seats.map((s) => (s.seat === seat ? { seat, kind: 'bot', style, name } : s));
          replaced.push(seat);
        }
      }
      const stacks = Array.from({ length: size }, (_, i) => {
        const stack = stackOf(i + 1);
        return stack === 0 && rules.rebuy ? rules.startingStack : stack;
      });
      if (stacks.filter((stack) => stack > 0).length < 2) {
        showdowns = [];
        continue;
      }
      const entry = showdownOf(final);
      if (entry !== null) showdowns = rememberShowdown(showdowns, entry, EARLIER_SHOWDOWN_LIMIT);
      // A replaced seat holds a new player: the old player's shown hands (this hand's too) are not theirs.
      showdowns = forgetSeats(showdowns, replaced);
      const next = stacks.map((stack, i) => ({ seat: i + 1, stack }));
      button = nextButton(next, final.button);
      setup = {
        game,
        stacks,
        previous: final.players.map(({ seat, stack }) => ({ seat, stack })),
        earlierShowdowns: showdowns,
      };
    }
  }
  return summarize(play());
}

/** Re-deals record.replayCode and applies record.actions through applyAction.
 *  Throws Error('Replay diverged at action <i>') if action i is rejected. */
export function replayHand(record: HandRecord): HandState {
  let state = createHand({
    stakes: record.stakes,
    seats: record.seats,
    button: record.button,
    deck: shuffledDeck(record.replayCode),
    gameType: GAMES[record.game].gameType,
    level: record.level ?? GAMES[record.game].level,
  });
  record.actions.forEach((action, i) => {
    const applied = applyAction(state, action);
    if (!applied.ok) throw new Error(`Replay diverged at action ${i}`);
    state = applied.state;
  });
  return state;
}

/** One stack per seat 1..size: each dealt-in seat's starting stack, 0 for the others. */
export function recordStacks({ seats, size }: HandRecord): number[] {
  return Array.from({ length: size }, (_, i) => seats.find((s) => s.seat === i + 1)?.stack ?? 0);
}

/** Re-deals record.replayCode at the record's table (size, button, game, recordStacks) and plays it with the
 *  bots deciding again: seatStylesPolicyFactory(lineUp) when lineUp is given, else defaultPolicyFactory.
 *  Seat 1 plays userPolicy. Passes no earlier showdowns (A-1). Returns playHand's PlayedHand (number 1). */
export function replayWithBots(
  record: HandRecord,
  lineUp: readonly LineUpSeat[] | undefined,
  userPolicy: SeatPolicy,
): PlayedHand {
  const makePolicy = lineUp === undefined ? undefined : seatStylesPolicyFactory(lineUp);
  return playHand(
    record.replayCode,
    record.size,
    record.button,
    1,
    { makePolicy },
    {
      game: record.game,
      level: record.level,
      stacks: recordStacks(record),
      userPolicy: () => userPolicy,
    },
  );
}
