import {
  GRADE_LABELS,
  GRADE_RULE_IDS,
  gradeView,
  type ActionType,
  type Grade,
  type GradeResult,
  type GradeRuleId,
} from '../advice/grade';
import { POSTFLOP_RULE_IDS, type PostflopRuleId } from '../advice/postflop';
import type { OpponentBasis } from '../advice/ranges';
import { userAdviceOptions, type Recommendation } from '../advice/recommend';
import type { Card } from '../engine/cards';
import { isReplayCode, type ReplayCode } from '../engine/deck';
import type { Action, ActionRecord, HandResult, SeatNumber, Stakes } from '../engine/hand';
import type { EarlierShowdown } from '../engine/player-view';
import type { PausedSession, SessionRecord } from './session-record';
import {
  BOT_STYLES,
  LINE_UPS,
  handStakes,
  isSeatName,
  tableLevel,
  type BotStyle,
  type CompletedHand,
  type GameType,
  type LineUpName,
  type SessionConfig,
  type Stake,
  type UserDecision,
} from './session';

export interface HandRecordSeat {
  readonly seat: SeatNumber;
  readonly kind: 'user' | 'bot';
  /** Per-session bot id; null iff kind === 'user'. */
  readonly botId: number | null;
  readonly name: string;
  /** null iff kind === 'user'. */
  readonly style: BotStyle | null;
  readonly startingStack: number;
}

export interface HandRecordGrade {
  readonly grade: Grade;
  readonly ruleId: GradeRuleId;
  /** As GradeResult.marginPts. */
  readonly marginPts: number | null;
}

/** One user decision with the advice and grade a hint gave at that moment (REQ-052.2). */
export interface HandRecordDecision {
  readonly street: 'preflop' | 'flop' | 'turn' | 'river';
  /** The user's action. */
  readonly action: Action;
  /** The recommendation's move. */
  readonly recommended: Action;
  readonly alternative: ActionType | null;
  /** null preflop. */
  readonly ruleId: PostflopRuleId | null;
  readonly basis: 'chart' | 'equity';
  /** null iff basis is 'chart'. */
  readonly equityPct: number | null;
  /** null iff basis is 'chart'. */
  readonly requiredEquityPct: number | null;
  /** [] for 'chart'. */
  readonly opponentBasis: readonly OpponentBasis[];
  readonly explanation: string;
  readonly grade: HandRecordGrade;
  /** True iff the hint was opened at this decision before acting (TASK-8.2). */
  readonly hinted: boolean;
}

/** One completed hand as stored in IndexedDB (REQ-052.2). Satisfies StatHand. */
export interface HandRecord {
  /** 32 lowercase hex characters. */
  readonly sessionId: string;
  /** 1-based, as TableState.handNumber. */
  readonly handNumber: number;
  /** ISO-8601 UTC, e.g. '2026-11-17T14:32:05.000Z'. */
  readonly completedAt: string;
  readonly replayCode: ReplayCode;
  readonly gameType: GameType;
  /** The cash stake, or the limits of the sit-and-go level this hand was dealt at. */
  readonly stake: Stake;
  /** null for cash; the sit-and-go level. */
  readonly level: number | null;
  /** Blinds and bets actually played. */
  readonly stakes: Stakes;
  readonly lineUp: LineUpName;
  readonly button: SeatNumber;
  readonly userSeat: SeatNumber;
  /** Dealt-in seats, ascending seat order. */
  readonly seats: readonly HandRecordSeat[];
  readonly userHoleCards: readonly [Card, Card];
  /** Blinds first, then every action in order. */
  readonly actions: readonly ActionRecord[];
  /** One per user decision, in order. */
  readonly decisions: readonly HandRecordDecision[];
  /** Present (true) only on a hand the user left mid-hand: the user's last non-blind action is a fold that is
   *  not a decision (REQ-004.8). Absent otherwise. */
  readonly forcedFold?: true;
  /** Present (true) only on a hand stored before decisions were recorded (TASK-13.6); its `decisions` is []. */
  readonly unreviewable?: true;
  readonly board: readonly Card[];
  /** null for a fold-out. */
  readonly shown: EarlierShowdown | null;
  readonly result: HandResult;
}

export interface HandRecordMeta {
  readonly sessionId: string;
  readonly handNumber: number;
  readonly config: SessionConfig;
  readonly completedAt: Date;
}

/** Add-only store of hand records: no update, put or delete (REQ-052.5/.6), plus one session record per
 *  session that is replaced as the session goes on (REQ-052.3). */
export interface HandStore {
  /** Adds a new record and, if given, puts `session`, in one transaction; resolves when it is complete
   *  (durable). Rejects with the IndexedDB error (name 'ConstraintError') if (sessionId, handNumber) already
   *  exists; then neither the stored record nor the stored session changes. */
  add(record: HandRecord, session?: SessionRecord): Promise<void>;
  /** Creates or replaces the session's record; resolves when the transaction is complete (durable). */
  putSession(session: SessionRecord): Promise<void>;
  /** The validated session record, or null if absent. Rejects with parseSessionRecord's RangeError if the
   *  stored value is invalid. */
  getSession(sessionId: string): Promise<SessionRecord | null>;
  /** The paused session (findPausedSession over every stored session value). Rejects only if the database
   *  cannot be read. */
  pausedSession(): Promise<PausedSession>;
  /** The validated record, or null if absent. Rejects with parseHandRecord's RangeError if the stored value is invalid. */
  get(sessionId: string, handNumber: number): Promise<HandRecord | null>;
  count(): Promise<number>;
}

const SESSION_ID = /^[0-9a-f]{32}$/;
/** The user's non-blind actions, in order. */
export function userMade(actions: readonly ActionRecord[], userSeat: unknown): ActionRecord[] {
  return actions.filter(
    (a) => a.seat === userSeat && a.type !== 'small-blind' && a.type !== 'big-blind',
  );
}

const USER_ACTION_TYPES: readonly string[] = ['fold', 'check', 'call', 'bet', 'raise'];
const GRADES: readonly string[] = Object.keys(GRADE_LABELS);
const GAME_TYPES: readonly string[] = ['cash', 'sit-and-go'];
const STREETS: readonly string[] = ['preflop', 'flop', 'turn', 'river'];
const ACTION_TYPES: readonly string[] = [
  'small-blind',
  'big-blind',
  'fold',
  'check',
  'call',
  'bet',
  'raise',
];

function invalid(field: string): RangeError {
  return new RangeError(`Invalid hand record: ${field}`);
}

/** A safe integer in min..max (no coercion). */
export function isWhole(
  value: unknown,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}

/** The stored entry for one graded decision (a worker `grade` reply or gradeView), as plain data sharing
 *  nothing with `result` or `decision`. */
export function decisionEntry(
  result: GradeResult<Recommendation>,
  { action, hinted }: Pick<UserDecision, 'action' | 'hinted'>,
): HandRecordDecision {
  const advice = result.recommendation;
  const common = {
    action: { ...action },
    recommended: { ...advice.move },
    alternative: advice.alternative,
    explanation: advice.explanation,
    grade: { grade: result.grade, ruleId: result.ruleId, marginPts: result.marginPts },
    hinted: hinted === true,
  };
  return advice.basis === 'chart'
    ? {
        street: 'preflop',
        ...common,
        ruleId: null,
        basis: 'chart',
        equityPct: null,
        requiredEquityPct: null,
        opponentBasis: [],
      }
    : {
        street: advice.street,
        ...common,
        ruleId: advice.ruleId,
        basis: 'equity',
        equityPct: advice.equityPct,
        requiredEquityPct: advice.requiredEquityPct,
        opponentBasis: advice.opponentBasis.map((b) => ({ ...b })),
      };
}

/** The advice and grade of the hint path (same options as the advice worker) for one decision, as plain data
 *  sharing nothing with `decision`. Errors from the advice code propagate (RangeError). */
export function decisionRecord(decision: UserDecision): HandRecordDecision {
  const { view, action, observed } = decision;
  return decisionEntry(gradeView(view, action.type, userAdviceOptions(observed)), decision);
}

/** Plain-data record; copies arrays/objects so the record shares nothing with live state. `decisions`, when
 *  given, are the hand's already graded entries (one per user decision, copied, no grading); without it each
 *  decision is graded here (tests only). RangeError('Invalid hand record: <field>') on a bad sessionId,
 *  handNumber, invalid Date or a `decisions` count that differs from the hand's decisions. */
export function handRecord(
  hand: CompletedHand,
  meta: HandRecordMeta,
  decisions?: readonly HandRecordDecision[],
): HandRecord {
  const { sessionId, handNumber, config, completedAt } = meta;
  if (!SESSION_ID.test(sessionId)) throw invalid('sessionId');
  if (!isWhole(handNumber, 1)) throw invalid('handNumber');
  if (Number.isNaN(completedAt.getTime())) throw invalid('completedAt');
  if (decisions !== undefined && decisions.length !== hand.userDecisions.length) {
    throw invalid('decisions');
  }
  const stake = handStakes(config, handNumber);
  const made = userMade(hand.actions, hand.userSeat);
  const forcedFold = made.length === hand.userDecisions.length + 1 && made.at(-1)?.type === 'fold';
  return {
    sessionId,
    handNumber,
    completedAt: completedAt.toISOString(),
    replayCode: hand.replayCode,
    gameType: config.gameType,
    stake: { smallBet: stake.smallBet, bigBet: stake.bigBet },
    level: tableLevel(config, handNumber),
    stakes: { ...hand.stakes },
    lineUp: config.lineUp,
    button: hand.button,
    userSeat: hand.userSeat,
    seats: [...hand.seats]
      .sort((a, b) => a.seat - b.seat)
      .map(({ seat, kind, botId, name, style, startingStack }) => ({
        seat,
        kind,
        botId,
        name,
        style,
        startingStack,
      })),
    userHoleCards: [hand.userHoleCards[0], hand.userHoleCards[1]],
    actions: structuredClone(hand.actions),
    decisions:
      decisions === undefined ? hand.userDecisions.map(decisionRecord) : structuredClone(decisions),
    ...(forcedFold && { forcedFold: true }),
    board: [...hand.board],
    shown: structuredClone(hand.shown),
    result: structuredClone(hand.result),
  };
}

type Fields = Readonly<Record<string, unknown>>;

/** A-5 bounds. */
const MAX_ACTIONS = 400;
const MAX_SEAT_ENTRIES = 10;

function object(value: unknown, field: string): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid(field);
  return value as Fields;
}

/** A dense array of min..max entries; a hole is invalid as `<field>[i]`. */
function array(value: unknown, field: string, min = 0, max = Infinity): readonly unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw invalid(field);
  for (let i = 0; i < value.length; i++) {
    if (!(i in value)) throw invalid(`${field}[${i}]`);
  }
  return value;
}

function whole(value: unknown, field: string, min: number, max?: number): void {
  if (!isWhole(value, min, max)) throw invalid(field);
}

function oneOf(value: unknown, options: readonly unknown[], field: string): void {
  if (!options.includes(value)) throw invalid(field);
}

function cards(value: unknown, field: string, min: number, max: number): readonly Card[] {
  const list = array(value, field, min, max);
  list.forEach((card, i) => whole(card, `${field}[${i}]`, 0, 51));
  return list as readonly Card[];
}

/** A whole seat 1..10 that is one of the record's seats. */
function seatIn(value: unknown, seats: ReadonlySet<unknown>, field: string): void {
  whole(value, field, 1, 10);
  if (!seats.has(value)) throw invalid(field);
}

function seatAmount(value: unknown, field: string, seats: ReadonlySet<unknown>): void {
  const entry = object(value, field);
  seatIn(entry.seat, seats, `${field}.seat`);
  whole(entry.amount, `${field}.amount`, 0);
}

/** Each seat's one pair of hole cards: a pair is two different cards, and a seat shows the same pair (as a
 *  set) every time it appears. */
class HoleCards {
  readonly pairs = new Map<unknown, readonly Card[]>();

  add(seat: unknown, value: unknown, field: string): void {
    const pair = cards(value, field, 2, 2);
    if (pair[0] === pair[1]) throw invalid(field);
    const known = this.pairs.get(seat);
    if (known !== undefined && !pair.every((card) => known.includes(card))) throw invalid(field);
    this.pairs.set(seat, pair);
  }
}

/** The seat numbers; checks every seat entry. */
function checkSeats(value: unknown, userSeat: unknown): ReadonlySet<unknown> {
  const seen = new Set<unknown>();
  let users = 0;
  array(value, 'seats', 2, 10).forEach((item, i) => {
    const field = `seats[${i}]`;
    const seat = object(item, field);
    whole(seat.seat, `${field}.seat`, 1, 10);
    if (seen.has(seat.seat)) throw invalid(`${field}.seat`);
    seen.add(seat.seat);
    oneOf(seat.kind, ['user', 'bot'], `${field}.kind`);
    const isUser = seat.kind === 'user';
    if (isUser ? seat.botId !== null : !isWhole(seat.botId, 1)) throw invalid(`${field}.botId`);
    if (!isSeatName(seat.name)) throw invalid(`${field}.name`);
    if (isUser ? seat.style !== null : !BOT_STYLES.includes(seat.style as BotStyle)) {
      throw invalid(`${field}.style`);
    }
    whole(seat.startingStack, `${field}.startingStack`, 0);
    if (isUser) {
      users += 1;
      if (seat.seat !== userSeat) throw invalid(`${field}.seat`);
    }
  });
  if (users !== 1) throw invalid('seats');
  return seen;
}

function checkResult(value: unknown, seats: ReadonlySet<unknown>, holeCards: HoleCards): void {
  const result = object(value, 'result');
  oneOf(result.endedBy, ['fold', 'showdown'], 'result.endedBy');
  array(result.showdown, 'result.showdown', 0, MAX_SEAT_ENTRIES).forEach((item, i) => {
    const field = `result.showdown[${i}]`;
    const shown = object(item, field);
    seatIn(shown.seat, seats, `${field}.seat`);
    holeCards.add(shown.seat, shown.holeCards, `${field}.holeCards`);
    whole(shown.rank, `${field}.rank`, 0);
  });
  array(result.awards, 'result.awards', 0, MAX_SEAT_ENTRIES).forEach((item, i) => {
    const field = `result.awards[${i}]`;
    const award = object(item, field);
    whole(award.pot, `${field}.pot`, 0);
    whole(award.amount, `${field}.amount`, 0);
    array(award.winners, `${field}.winners`, 0, MAX_SEAT_ENTRIES).forEach((winner, w) =>
      seatAmount(winner, `${field}.winners[${w}]`, seats),
    );
  });
  if (result.returned !== undefined) seatAmount(result.returned, 'result.returned', seats);
}

function text(value: unknown, field: string, max: number): void {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw invalid(field);
}

function percent(value: unknown, field: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
    throw invalid(field);
  }
}

/** An Action of the user: fold/check, or call/bet/raise with a whole amount. */
function userAction(value: unknown, userSeat: unknown, field: string): Fields {
  const action = object(value, field);
  if (action.seat !== userSeat) throw invalid(`${field}.seat`);
  oneOf(action.type, USER_ACTION_TYPES, `${field}.type`);
  if (action.type !== 'fold' && action.type !== 'check') whole(action.amount, `${field}.amount`, 0);
  return action;
}

function checkDecision(
  item: unknown,
  field: string,
  userSeat: unknown,
  seats: ReadonlySet<unknown>,
): void {
  const decision = object(item, field);
  oneOf(decision.street, STREETS, `${field}.street`);
  userAction(decision.action, userSeat, `${field}.action`);
  userAction(decision.recommended, userSeat, `${field}.recommended`);
  if (decision.alternative !== null) {
    oneOf(decision.alternative, USER_ACTION_TYPES, `${field}.alternative`);
  }
  oneOf(decision.basis, ['chart', 'equity'], `${field}.basis`);
  if (decision.basis === 'chart') {
    for (const key of ['ruleId', 'equityPct', 'requiredEquityPct']) {
      if (decision[key] !== null) throw invalid(`${field}.${key}`);
    }
    array(decision.opponentBasis, `${field}.opponentBasis`, 0, 0);
  } else {
    oneOf(decision.ruleId, POSTFLOP_RULE_IDS, `${field}.ruleId`);
    percent(decision.equityPct, `${field}.equityPct`);
    percent(decision.requiredEquityPct, `${field}.requiredEquityPct`);
    array(decision.opponentBasis, `${field}.opponentBasis`, 0, 9).forEach((entry, j) => {
      const at = `${field}.opponentBasis[${j}]`;
      const basis = object(entry, at);
      seatIn(basis.seat, seats, `${at}.seat`);
      if (basis.observedHands !== null) whole(basis.observedHands, `${at}.observedHands`, 0);
      text(basis.text, `${at}.text`, 200);
    });
  }
  text(decision.explanation, `${field}.explanation`, 2000);
  const grade = object(decision.grade, `${field}.grade`);
  oneOf(grade.grade, GRADES, `${field}.grade.grade`);
  oneOf(grade.ruleId, GRADE_RULE_IDS, `${field}.grade.ruleId`);
  const margin = grade.marginPts;
  if (margin !== null && (typeof margin !== 'number' || !Number.isFinite(margin))) {
    throw invalid(`${field}.grade.marginPts`);
  }
  if (typeof decision.hinted !== 'boolean') throw invalid(`${field}.hinted`);
}

/** Checks every decision entry, then that entry i is the user's i-th non-blind action (A-3). With
 *  `forcedFold` the made actions are the decisions plus one final fold (D-2). `actions` must already be valid. */
function checkDecisions(
  value: unknown,
  actions: readonly ActionRecord[],
  userSeat: unknown,
  seats: ReadonlySet<unknown>,
  forcedFold: boolean,
): void {
  const decisions = array(value, 'decisions', 0, MAX_ACTIONS);
  decisions.forEach((item, i) => checkDecision(item, `decisions[${i}]`, userSeat, seats));
  const made = userMade(actions, userSeat);
  if (made.length !== decisions.length + (forcedFold ? 1 : 0)) throw invalid('decisions');
  if (forcedFold && made.at(-1)?.type !== 'fold') throw invalid('forcedFold');
  decisions.forEach((item, i) => {
    const record = made[i] as ActionRecord;
    const decision = item as HandRecordDecision;
    if (decision.street !== record.street) throw invalid(`decisions[${i}].street`);
    const { type, amount = 0 } = decision.action as { type: string; amount?: number };
    if (type !== record.type || amount !== record.amount) throw invalid(`decisions[${i}].action`);
  });
}

/** Validates an untrusted stored value; returns it typed (not copied). Extra properties are ignored.
 *  Besides each field's shape it checks the fields against each other: every seat named is a dealt-in seat,
 *  each seat shows one pair (the user's is userHoleCards), no card appears twice, the level matches the
 *  game type, and the decisions are the user's non-blind actions in order (plus a final fold iff forcedFold),
 *  or [] when `unreviewable` is true (TASK-13.6). RangeError('Invalid hand record: <field>') naming the first
 *  failing field. */
export function parseHandRecord(value: unknown): HandRecord {
  const record = object(value, 'record');
  if (typeof record.sessionId !== 'string' || !SESSION_ID.test(record.sessionId)) {
    throw invalid('sessionId');
  }
  whole(record.handNumber, 'handNumber', 1);
  const { completedAt } = record;
  if (
    typeof completedAt !== 'string' ||
    Number.isNaN(Date.parse(completedAt)) ||
    new Date(completedAt).toISOString() !== completedAt
  ) {
    throw invalid('completedAt');
  }
  if (!isReplayCode(record.replayCode)) throw invalid('replayCode');
  oneOf(record.gameType, GAME_TYPES, 'gameType');
  const stake = object(record.stake, 'stake');
  whole(stake.smallBet, 'stake.smallBet', 1);
  whole(stake.bigBet, 'stake.bigBet', 1);
  if (record.gameType === 'cash' ? record.level !== null : !isWhole(record.level, 1)) {
    throw invalid('level');
  }
  const stakes = object(record.stakes, 'stakes');
  for (const key of ['smallBlind', 'bigBlind', 'smallBet', 'bigBet']) {
    whole(stakes[key], `stakes.${key}`, 0);
  }
  oneOf(record.lineUp, LINE_UPS, 'lineUp');
  whole(record.button, 'button', 1, 10);
  whole(record.userSeat, 'userSeat', 1, 10);
  const seats = checkSeats(record.seats, record.userSeat);
  if (!seats.has(record.button)) throw invalid('button');
  const holeCards = new HoleCards();
  holeCards.add(record.userSeat, record.userHoleCards, 'userHoleCards');
  array(record.actions, 'actions', 0, MAX_ACTIONS).forEach((item, i) => {
    const field = `actions[${i}]`;
    const action = object(item, field);
    oneOf(action.street, STREETS, `${field}.street`);
    seatIn(action.seat, seats, `${field}.seat`);
    oneOf(action.type, ACTION_TYPES, `${field}.type`);
    whole(action.amount, `${field}.amount`, 0);
    whole(action.added, `${field}.added`, 0);
  });
  if (record.forcedFold !== undefined && record.forcedFold !== true) throw invalid('forcedFold');
  if (record.unreviewable !== undefined && record.unreviewable !== true) {
    throw invalid('unreviewable');
  }
  if (record.unreviewable === true) {
    array(record.decisions, 'decisions', 0, 0);
    const made = userMade(record.actions as readonly ActionRecord[], record.userSeat);
    if (record.forcedFold === true && made.at(-1)?.type !== 'fold') throw invalid('forcedFold');
  } else {
    checkDecisions(
      record.decisions,
      record.actions as readonly ActionRecord[],
      record.userSeat,
      seats,
      record.forcedFold === true,
    );
  }
  const board = cards(record.board, 'board', 0, 5);
  if (record.shown !== null) {
    const shown = object(record.shown, 'shown');
    array(shown.shown, 'shown.shown', 0, MAX_SEAT_ENTRIES).forEach((item, i) => {
      const field = `shown.shown[${i}]`;
      const hand = object(item, field);
      seatIn(hand.seat, seats, `${field}.seat`);
      holeCards.add(hand.seat, hand.holeCards, `${field}.holeCards`);
    });
  }
  checkResult(record.result, seats, holeCards);
  const dealt = [...board, ...[...holeCards.pairs.values()].flat()];
  if (new Set(dealt).size !== dealt.length) throw invalid('cards');
  return value as HandRecord;
}

/** A stored hand from before decisions were recorded (TASK-3.12) as an unreviewable record: `value` plus
 *  `decisions: []` and `unreviewable: true` (TASK-13.6 D-2). Null when `value` is not an object, already has
 *  `decisions`, or is invalid in any other way. */
export function legacyHandRecord(value: unknown): HandRecord | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  if (Object.hasOwn(value, 'decisions')) return null;
  try {
    return parseHandRecord({ ...value, decisions: [], unreviewable: true });
  } catch {
    return null;
  }
}
