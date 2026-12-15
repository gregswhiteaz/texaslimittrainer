import { cardRank, cardSuit, RANK_CHARS, type Card } from '../engine/cards';
import type { SeatNumber } from '../engine/hand';
import {
  evaluate,
  HAND_CATEGORIES,
  handCategory,
  type HandCategory,
} from '../engine/hand-evaluator';
import type { PlayerView } from '../engine/player-view';
import type { HoleCards } from './equity';
import { basisText, OBSERVED_MIN_HANDS } from './explanations';
import { comboCount, HAND_CLASSES, handClassOf, type HandClass } from './hand-class';
import { positionOf, referenceSizeOf } from './preflop';
import type { Position, ReferenceSize } from './preflop-chart';
// The JSON imports stay last, like the chart's.
import handOrder from './ranges/hand-order.json' with { type: 'json' };
import fullRing from './ranges/full-ring.json' with { type: 'json' };
import headsUp from './ranges/heads-up.json' with { type: 'json' };
import sixMax from './ranges/six-max.json' with { type: 'json' };

export type PreflopLine =
  'check' | 'limp' | 'open-raise' | 'call-raise' | 'three-bet' | 'call-three-bet' | 'four-bet';
export const PREFLOP_LINES: readonly PreflopLine[] = [
  'check',
  'limp',
  'open-raise',
  'call-raise',
  'three-bet',
  'call-three-bet',
  'four-bet',
];

interface RangeId {
  readonly position: Position;
  readonly line: PreflopLine;
}

const SIZE_POSITIONS: Readonly<Record<ReferenceSize, readonly Position[]>> = {
  'heads-up': ['BTN', 'BB'],
  '6-max': ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  'full-ring': ['UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
};

/** `check` is the big blind's only; `limp` is everyone's but the big blind's; the other lines apply everywhere. */
function applicableLines(positions: readonly Position[]): readonly RangeId[] {
  return PREFLOP_LINES.flatMap((line) =>
    positions
      .filter((p) => (line === 'check' ? p === 'BB' : line !== 'limp' || p !== 'BB'))
      .map((position) => ({ position, line })),
  );
}

/** Lines each position can take at each reference size: heads-up 12, 6-max 36, full-ring 54 pairs. */
export const APPLICABLE_LINES: Readonly<Record<ReferenceSize, readonly RangeId[]>> = {
  'heads-up': applicableLines(SIZE_POSITIONS['heads-up']),
  '6-max': applicableLines(SIZE_POSITIONS['6-max']),
  'full-ring': applicableLines(SIZE_POSITIONS['full-ring']),
};

export type StrengthClass = 'strong' | 'pair' | 'draw' | 'air';
export type NarrowingAction = 'bet' | 'check' | 'call' | 'raise';
/** Classes each action keeps; a `bet` given P also keeps the balanced bluff share (narrowRange). */
export const KEEP: Readonly<Record<NarrowingAction, readonly StrengthClass[]>> = {
  bet: ['strong', 'pair', 'draw'],
  check: ['pair', 'draw', 'air'],
  call: ['pair', 'draw'],
  raise: ['strong', 'draw'],
};

export interface DefaultRange {
  readonly position: Position;
  readonly line: PreflopLine;
  readonly justification: string;
  /** Parsed from `hands`. */
  readonly classes: ReadonlySet<HandClass>;
}

export interface DefaultRanges {
  readonly referenceSize: ReferenceSize;
  readonly justification: string;
  /** In APPLICABLE_LINES order. */
  readonly ranges: readonly DefaultRange[];
}

export class RangeValidationError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super('Invalid default ranges:\n- ' + problems.join('\n- '));
    this.name = 'RangeValidationError';
    this.problems = problems;
  }
}

const FORMAT = 'tlh-default-ranges';
const FILE_WORDS = 50;
const RANGE_WORDS = 15;
const ECHO_CHARS = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function wordCount(text: unknown): number {
  return typeof text === 'string' ? (text.match(/\p{L}+/gu) ?? []).length : 0;
}

/** Untrusted text for an error message: the first ECHO_CHARS characters, then '...' if cut. */
function echo(text: string): string {
  return text.length <= ECHO_CHARS ? text : `${text.slice(0, ECHO_CHARS)}...`;
}

const isReferenceSize = (value: unknown): value is ReferenceSize =>
  typeof value === 'string' && Object.hasOwn(APPLICABLE_LINES, value);

const rangeKey = (position: unknown, line: unknown) => `${String(position)} ${String(line)}`;

const R = '[2-9TJQKA]';
const PAIR = new RegExp(`^(${R})\\1(\\+)?$`);
const PAIR_SPAN = new RegExp(`^(${R})\\1-(${R})\\2$`);
const UNPAIRED = new RegExp(`^(${R})(${R})([so])(\\+)?$`);
const UNPAIRED_SPAN = new RegExp(`^(${R})(${R})([so])-\\1(${R})\\3$`);

const rankOf = (char: string | undefined) => RANK_CHARS.indexOf(char ?? '');
const pairClass = (rank: number) => RANK_CHARS.charAt(rank).repeat(2);
const unpairedClass = (high: number, low: number, suited: string) =>
  RANK_CHARS.charAt(high) + RANK_CHARS.charAt(low) + suited;

function span(from: number, to: number): number[] {
  const [low, high] = from <= to ? [from, to] : [to, from];
  return Array.from({ length: high - low + 1 }, (_, i) => low + i);
}

/** The classes one token names, or null if the token is not valid notation. */
function tokenClasses(token: string): HandClass[] | null {
  let m = PAIR.exec(token);
  if (m !== null) {
    const rank = rankOf(m[1]);
    return m[2] === '+' ? span(rank, 12).map(pairClass) : [pairClass(rank)];
  }
  m = PAIR_SPAN.exec(token);
  if (m !== null) return span(rankOf(m[1]), rankOf(m[2])).map(pairClass);
  m = UNPAIRED.exec(token);
  if (m !== null) {
    const [high, low, suited] = [rankOf(m[1]), rankOf(m[2]), m[3] as string];
    if (low >= high) return null;
    const lows = m[4] === '+' ? span(low, high - 1) : [low];
    return lows.map((l) => unpairedClass(high, l, suited));
  }
  m = UNPAIRED_SPAN.exec(token);
  if (m !== null) {
    const [high, a, b, suited] = [rankOf(m[1]), rankOf(m[2]), rankOf(m[4]), m[3] as string];
    if (a >= high || b >= high) return null;
    return span(a, b).map((l) => unpairedClass(high, l, suited));
  }
  return null;
}

/** Whitespace-separated hand-class notation. Throws RangeError(`Invalid range token "<echo>"`). */
export function parseHandRange(text: string): ReadonlySet<HandClass> {
  const tokens = text.split(/\s+/).filter((t) => t !== '');
  if (tokens.length === 0) throw new RangeError(`Invalid range token "${echo(text)}"`);
  const classes = new Set<HandClass>();
  for (const token of tokens) {
    const found = tokenClasses(token);
    if (found === null) throw new RangeError(`Invalid range token "${echo(token)}"`);
    for (const hc of found) classes.add(hc);
  }
  return classes;
}

/** Validates and compiles authored JSON. Throws RangeValidationError listing every problem. */
export function parseDefaultRanges(raw: unknown): DefaultRanges {
  if (!isRecord(raw) || raw.format !== FORMAT || raw.version !== 1) {
    throw new RangeValidationError([`Range file: expected format "${FORMAT}" version 1`]);
  }
  if (!isReferenceSize(raw.referenceSize)) {
    throw new RangeValidationError([
      `Range file: unknown reference size "${echo(String(raw.referenceSize))}"`,
    ]);
  }
  const referenceSize: ReferenceSize = raw.referenceSize;
  const label = `${referenceSize} ranges`;
  const applicable = APPLICABLE_LINES[referenceSize];
  const problems: string[] = [];
  if (wordCount(raw.justification) < FILE_WORDS) {
    problems.push(`${label}: missing plain-English justification (at least ${FILE_WORDS} words)`);
  }
  const found = new Map<string, DefaultRange>();
  for (const entry of Array.isArray(raw.ranges) ? (raw.ranges as unknown[]) : []) {
    const data = isRecord(entry) ? entry : {};
    const key = rangeKey(data.position, data.line);
    const id = applicable.find((r) => rangeKey(r.position, r.line) === key);
    if (id === undefined) {
      problems.push(`${label}: range ${echo(key)} does not apply at ${referenceSize}`);
      continue;
    }
    if (found.has(key)) {
      problems.push(`${label}: duplicate range ${key}`);
      continue;
    }
    if (wordCount(data.justification) < RANGE_WORDS) {
      problems.push(
        `${label}: ${key} is missing its plain-English justification (at least ${RANGE_WORDS} words)`,
      );
    }
    let classes: ReadonlySet<HandClass> = new Set();
    if (typeof data.hands !== 'string' || data.hands.trim() === '') {
      problems.push(`${label}: ${key} has no hands`);
    } else {
      try {
        classes = parseHandRange(data.hands);
      } catch (error) {
        problems.push(`${label}: ${key} has invalid hands: ${(error as Error).message}`);
      }
    }
    found.set(key, { ...id, justification: String(data.justification), classes });
  }
  for (const id of applicable) {
    const key = rangeKey(id.position, id.line);
    if (!found.has(key)) problems.push(`${label}: missing range ${key}`);
  }
  if (problems.length > 0) throw new RangeValidationError(problems);
  return {
    referenceSize,
    justification: raw.justification as string,
    ranges: applicable.map((r) => found.get(rangeKey(r.position, r.line)) as DefaultRange),
  };
}

/** The shipped default ranges, validated at import. */
export const HEADS_UP_RANGES: DefaultRanges = parseDefaultRanges(headsUp);
export const SIX_MAX_RANGES: DefaultRanges = parseDefaultRanges(sixMax);
export const FULL_RING_RANGES: DefaultRanges = parseDefaultRanges(fullRing);
export const DEFAULT_RANGES: Readonly<Record<ReferenceSize, DefaultRanges>> = {
  'heads-up': HEADS_UP_RANGES,
  '6-max': SIX_MAX_RANGES,
  'full-ring': FULL_RING_RANGES,
};

/** The default ranges for `dealtIn` seats: 2 heads-up, 3-7 six-max, 8-10 full ring. Throws RangeError otherwise. */
export function rangesFor(dealtIn: number): DefaultRanges {
  return DEFAULT_RANGES[referenceSizeOf(dealtIn)];
}

/** Throws RangeError('Ranges <size> have no range <position> <line>') if absent. */
export function defaultRange(
  ranges: DefaultRanges,
  position: Position,
  line: PreflopLine,
): DefaultRange {
  const range = ranges.ranges.find((r) => r.position === position && r.line === line);
  if (range === undefined) {
    throw new RangeError(`Ranges ${ranges.referenceSize} have no range ${position} ${line}`);
  }
  return range;
}

const HAND_ORDER_FORMAT = 'tlh-hand-order';

/** Validates the authored hand order (strongest first). Throws RangeValidationError listing every problem. */
export function parseHandOrder(raw: unknown): readonly HandClass[] {
  if (!isRecord(raw) || raw.format !== HAND_ORDER_FORMAT || raw.version !== 1) {
    throw new RangeValidationError([
      `Hand order: expected format "${HAND_ORDER_FORMAT}" version 1`,
    ]);
  }
  const problems: string[] = [];
  if (wordCount(raw.justification) < FILE_WORDS) {
    problems.push(`Hand order: missing plain-English justification (at least ${FILE_WORDS} words)`);
  }
  const order: HandClass[] = [];
  let previous: { readonly hc: HandClass; readonly pct: number } | null = null;
  for (const entry of Array.isArray(raw.hands) ? (raw.hands as unknown[]) : []) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== 'string' ||
      typeof entry[1] !== 'number' ||
      !Number.isFinite(entry[1])
    ) {
      problems.push(`Hand order: entry ${order.length + 1} is not [class, equity]`);
      continue;
    }
    const [hc, pct] = entry as [string, number];
    if (!HAND_CLASSES.includes(hc)) {
      problems.push(`Hand order: unknown class "${echo(hc)}"`);
      continue;
    }
    if (order.includes(hc)) {
      problems.push(`Hand order: duplicate class ${hc}`);
      continue;
    }
    if (
      previous !== null &&
      (pct > previous.pct ||
        (pct === previous.pct && HAND_CLASSES.indexOf(hc) < HAND_CLASSES.indexOf(previous.hc)))
    ) {
      problems.push(`Hand order: ${hc} is out of order after ${previous.hc}`);
    }
    order.push(hc);
    previous = { hc, pct };
  }
  for (const hc of HAND_CLASSES) {
    if (!order.includes(hc)) problems.push(`Hand order: missing class ${hc}`);
  }
  // Grid order starts with AA, the strongest class.
  const aces = HAND_CLASSES[0] as HandClass;
  if (order[0] !== aces) problems.push(`Hand order: the first class must be ${aces}`);
  if (problems.length > 0) throw new RangeValidationError(problems);
  return order;
}

/** The 169 classes strongest first, from ranges/hand-order.json, validated at import. */
export const HAND_ORDER: readonly HandClass[] = parseHandOrder(handOrder);

export { OBSERVED_MIN_HANDS };
export const OBSERVED_FULL_HANDS = 100;
export const ALL_COMBOS = 1326;

/** A per-decision snapshot of one seat's session stats (REQ-036: part of the advice input). */
export interface ObservedOpponent {
  readonly seat: SeatNumber;
  /** Hands observed this session: integer ≥ 0. */
  readonly hands: number;
  /** Percent 0..100. */
  readonly vpip: number;
  /** Percent 0..100. */
  readonly pfr: number;
}

export interface OpponentBasis {
  readonly seat: SeatNumber;
  /** null = typical player. */
  readonly observedHands: number | null;
  /** 'typical player' | 'based on N hands of this opponent'. */
  readonly text: string;
}

/** Combos of `classes` as a percent of all 1326 starting combos. */
export function rangeWidthPct(classes: ReadonlySet<HandClass>): number {
  let combos = 0;
  for (const hc of classes) combos += comboCount(hc);
  return (combos / ALL_COMBOS) * 100;
}

/** d + (o − d) × n ÷ 100: the default width moved toward the observed one; exactly o from 100 hands. */
export function scaledWidthPct(d: number, o: number, n: number): number {
  if (n >= OBSERVED_FULL_HANDS) return o;
  return d + ((o - d) * n) / OBSERVED_FULL_HANDS;
}

/** Midpoint of the healthy PFR band per reference size (REQ-035.6, REQ-046.1; src/stats/healthy-ranges.json).
 *  A copy, because advice code may not import src/stats (lint boundary); a test keeps it in step. */
export const TYPICAL_PFR: Readonly<Record<ReferenceSize, number>> = {
  'heads-up': 57.5,
  '6-max': 18,
  'full-ring': 12.5,
};

export function typicalPfr(size: ReferenceSize): number {
  return TYPICAL_PFR[size];
}

/** Midpoint of the healthy VPIP band per reference size (REQ-035.6, REQ-046.1; src/stats/healthy-ranges.json).
 *  A copy, because advice code may not import src/stats (lint boundary); a test keeps it in step. */
export const TYPICAL_VPIP: Readonly<Record<ReferenceSize, number>> = {
  'heads-up': 77.5,
  '6-max': 24,
  'full-ring': 16.5,
};

export function typicalVpip(size: ReferenceSize): number {
  return TYPICAL_VPIP[size];
}

/** Observed target o for every scaled line: d × stat ÷ typical, at most 100 (REQ-035.6). PFR and typical PFR
 *  for raising lines, VPIP and typical VPIP for calling lines. */
export function relativeStatPct(d: number, stat: number, typical: number): number {
  return Math.min(100, (d * stat) / typical);
}

/** The former name of relativeStatPct, kept because tests import it. */
export const relativePfrPct = relativeStatPct;

/** The shortest HAND_ORDER prefix whose combos reach `widthPct` % of 1326, at least AA (TASK-7.13 A-1).
 *  No longer used by estimateOpponentRanges, which resizes the authored default instead. */
export function strongestClasses(widthPct: number): ReadonlySet<HandClass> {
  const target = (widthPct / 100) * ALL_COMBOS - 1e-9;
  const classes = new Set<HandClass>();
  let combos = 0;
  for (const hc of HAND_ORDER) {
    if (classes.size > 0 && combos >= target) break;
    classes.add(hc);
    combos += comboCount(hc);
  }
  return classes;
}

/**
 * The authored default `classes` resized to `widthPct` % of 1326 combos by HAND_ORDER (TASK-7.29 A-5).
 * Narrower (or equal): the shortest strongest-first run of the default's classes reaching the width, at least one.
 * Wider: the whole default plus the strongest missing classes until the width is reached (all 169 from 100).
 */
export function resizeRange(
  classes: ReadonlySet<HandClass>,
  widthPct: number,
): ReadonlySet<HandClass> {
  const target = (widthPct / 100) * ALL_COMBOS - 1e-9;
  let total = 0;
  for (const hc of classes) total += comboCount(hc);
  const widen = classes.size === 0 || total < target;
  const result = new Set<HandClass>(widen ? classes : []);
  let combos = widen ? total : 0;
  for (const hc of HAND_ORDER) {
    if (result.size > 0 && combos >= target) break;
    if (classes.has(hc) === widen) continue;
    result.add(hc);
    combos += comboCount(hc);
  }
  return result;
}

const LINE_BY_ACTION: Readonly<Record<'call' | 'raise', readonly PreflopLine[]>> = {
  call: ['limp', 'call-raise', 'call-three-bet'],
  raise: ['open-raise', 'three-bet', 'four-bet'],
};

/** The seat's preflop line: its last voluntary preflop action keyed by the raises before it (A-4). */
export function preflopLineOf(view: PlayerView, seat: SeatNumber): PreflopLine {
  const records = view.actions.filter(
    (a) => a.street === 'preflop' && a.type !== 'small-blind' && a.type !== 'big-blind',
  );
  let raises = 0;
  let line: PreflopLine | null = null;
  for (const record of records) {
    if (record.seat === seat) {
      if (record.type === 'check') line = 'check';
      else if (record.type === 'call' || record.type === 'raise') {
        line = LINE_BY_ACTION[record.type][Math.min(raises, 2)] as PreflopLine;
      }
    }
    if (record.type === 'raise') raises++;
  }
  if (line !== null) return line;
  // No voluntary action (all in on posting a blind): keyed as if the seat had called.
  if (raises === 0) {
    const bb = view.actions.find((a) => a.street === 'preflop' && a.type === 'big-blind');
    return bb?.seat === seat ? 'check' : 'limp';
  }
  return raises === 1 ? 'call-raise' : 'call-three-bet';
}

/** Every two-card combo with neither card in `dead`, ascending [low, high]. */
export function unseenCombos(dead: readonly Card[]): HoleCards[] {
  const combos: HoleCards[] = [];
  for (let a = 0; a < 52; a++) {
    if (dead.includes(a)) continue;
    for (let b = a + 1; b < 52; b++) {
      if (!dead.includes(b)) combos.push([a, b]);
    }
  }
  return combos;
}

/** The combos of `classes` with neither card in `dead`, ascending [low, high] by low*52+high. */
export function expandRange(classes: ReadonlySet<HandClass>, dead: readonly Card[]): HoleCards[] {
  return unseenCombos(dead).filter((combo) => classes.has(handClassOf(combo)));
}

/** 0 = high-card ... 8 = straight-flush (HAND_CATEGORIES is strongest first). */
const categoryIndex = (category: HandCategory) =>
  HAND_CATEGORIES.length - 1 - HAND_CATEGORIES.indexOf(category);

/** The board's own category; 3 or 4 cards from rank multiplicities only. */
function boardCategory(board: readonly Card[]): number {
  if (board.length === 5) return categoryIndex(handCategory(evaluate(board)));
  const counts = new Map<number, number>();
  for (const card of board) counts.set(cardRank(card), (counts.get(cardRank(card)) ?? 0) + 1);
  const sizes = [...counts.values()];
  let category: HandCategory = 'high-card';
  if (sizes.includes(4)) category = 'four-of-a-kind';
  else if (sizes.includes(3)) category = 'three-of-a-kind';
  else if (sizes.filter((n) => n === 2).length >= 2) category = 'two-pair';
  else if (sizes.includes(2)) category = 'one-pair';
  return categoryIndex(category);
}

const TWO_PAIR = categoryIndex('two-pair');

function hasFlushDraw(hole: HoleCards, board: readonly Card[]): boolean {
  const cards = [...hole, ...board];
  return hole.some((h) => cards.filter((c) => cardSuit(c) === cardSuit(h)).length >= 4);
}

/** Bit r set when rank r is present. */
function rankMask(cards: readonly Card[]): number {
  let mask = 0;
  for (const card of cards) mask |= 1 << cardRank(card);
  return mask;
}

/**
 * The lowest v of four consecutive ranks v..v+3, at least one from a hole card and not on the board, that one more
 * rank completes at either end; -1 when none. The ace counts below the 2 only to complete 2345, so A234 and JQKA
 * are not open-ended.
 */
function openEnderStart(hole: readonly Card[], board: readonly Card[]): number {
  const onBoard = rankMask(board);
  const holeOnly = rankMask(hole) & ~onBoard;
  const present = rankMask(hole) | onBoard;
  for (let v = 0; v + 4 <= 12; v++) {
    const run = 0b1111 << v;
    if ((present & run) === run && (holeOnly & run) !== 0) return v;
  }
  return -1;
}

function hasOpenEnder(hole: HoleCards, board: readonly Card[]): boolean {
  return openEnderStart(hole, board) >= 0;
}

/** Five consecutive ranks present, the ace also below the 2. */
function hasStraight(cards: readonly Card[]): boolean {
  const present = rankMask(cards);
  // Bit 0 = ace low, bit r + 1 = rank r.
  const extended = (present << 1) | (present >> 12);
  for (let low = 0; low + 5 <= 14; low++) {
    if (((extended >> low) & 0b11111) === 0b11111) return true;
  }
  return false;
}

/**
 * Unseen cards that complete the hero's flush draw (exactly four cards of a suit, one from the hole) or open-ended
 * straight draw (as in hasOpenEnder), ascending, no duplicates; [] on a 5-card board, without such a draw, or when
 * the draw is already made. A made flush also drops the straight outs. Pure; reads only its arguments.
 */
export function drawOuts(hole: readonly Card[], board: readonly Card[]): Card[] {
  if (board.length >= 5) return [];
  const cards = [...hole, ...board];
  const seen = new Set(cards);
  const outs = new Set<Card>();
  let madeFlush = false;
  for (let suit = 0; suit < 4; suit++) {
    const ofSuit = cards.filter((c) => cardSuit(c) === suit).length;
    if (ofSuit >= 5) madeFlush = true;
    if (ofSuit === 4 && hole.some((h) => cardSuit(h) === suit)) {
      for (let rank = 0; rank < 13; rank++) outs.add(rank * 4 + suit);
    }
  }
  const v = openEnderStart(hole, board);
  if (v >= 0 && !hasStraight(cards) && !madeFlush) {
    for (const rank of [v === 0 ? 12 : v - 1, v + 4]) {
      for (let suit = 0; suit < 4; suit++) outs.add(rank * 4 + suit);
    }
  }
  return [...outs].filter((card) => !seen.has(card)).sort((a, b) => a - b);
}

/** Strong / Pair / Draw / Air on a board of 3, 4 or 5 cards (spec §5). */
export function classifyCombo(hole: HoleCards, board: readonly Card[]): StrengthClass {
  const handCat = categoryIndex(handCategory(evaluate([...hole, ...board])));
  if (handCat >= TWO_PAIR && handCat > boardCategory(board)) return 'strong';
  const boardRanks = board.map(cardRank);
  const [a, b] = hole;
  if (
    cardRank(a) === cardRank(b) ||
    boardRanks.includes(cardRank(a)) ||
    boardRanks.includes(cardRank(b))
  ) {
    return 'pair';
  }
  if (hasFlushDraw(hole, board) || hasOpenEnder(hole, board)) return 'draw';
  return 'air';
}

export type DrawKind = 'flush draw' | 'straight draw' | 'flush and straight draw';
export type MissedDraw = DrawKind;

export type BluffHand =
  { readonly class: 'air' } | { readonly class: 'draw'; readonly draw: DrawKind };

/** Air, or Draw with its kind, on a board of 3, 4 or 5 cards; null for any other class or when the cards make a
 *  straight or a flush (a board-made hand the range model still calls Air or Draw). */
export function bluffHand(hole: HoleCards, board: readonly Card[]): BluffHand | null {
  const cls = classifyCombo(hole, board);
  if (cls !== 'air' && cls !== 'draw') return null;
  const cards = [...hole, ...board];
  if (hasStraight(cards)) return null;
  for (let suit = 0; suit < 4; suit++) {
    if (cards.filter((c) => cardSuit(c) === suit).length >= 5) return null;
  }
  if (cls === 'air') return { class: 'air' };
  const flush = hasFlushDraw(hole, board);
  const straight = hasOpenEnder(hole, board);
  if (flush && straight) return { class: 'draw', draw: 'flush and straight draw' };
  return { class: 'draw', draw: flush ? 'flush draw' : 'straight draw' };
}

/** The draw a Draw-class hand missed on a 5-card board: null on a shorter board, for any other class, or when the
 *  seven cards make a straight or a flush. */
export function missedDrawKind(hole: HoleCards, board: readonly Card[]): MissedDraw | null {
  if (board.length !== 5) return null;
  const hand = bluffHand(hole, board);
  return hand?.class === 'draw' ? hand.draw : null;
}

/** Air order (A-4): high card's rank, low card's rank, high card's suit, low card's suit (c < d < h < s). */
function airKey([x, y]: HoleCards): number {
  const hi = Math.max(x, y);
  const lo = Math.min(x, y);
  return ((cardRank(hi) * 13 + cardRank(lo)) * 4 + cardSuit(hi)) * 4 + cardSuit(lo);
}

/**
 * The combos whose class on `board` is kept by `action`, in input order. A `bet` given `potInBets` (P, the pot
 * before the bet in that street's bets) also keeps the balanced bluff share: the first ⌊k ÷ (P + 1)⌋ bluff combos
 * by airKey (all when there are fewer). On the flop and turn k counts Strong, Pair and Draw and the bluffs are Air;
 * on the river (5 cards) k counts Strong and Pair and the bluffs come from Air and Draw (missed draws) together.
 */
export function narrowRange(
  range: readonly HoleCards[],
  board: readonly Card[],
  action: NarrowingAction,
  potInBets?: number,
): HoleCards[] {
  if (potInBets !== undefined && !(Number.isFinite(potInBets) && potInBets >= 0)) {
    throw new RangeError(`Invalid pot in bets "${String(potInBets)}"`);
  }
  const keep = KEEP[action];
  if (action !== 'bet' || potInBets === undefined) {
    return range.filter((combo) => keep.includes(classifyCombo(combo, board)));
  }
  const river = board.length === 5;
  const isBluff = range.map((combo) => {
    const c = classifyCombo(combo, board);
    return c === 'air' || (river && c === 'draw');
  });
  const valueCount = isBluff.filter((b) => !b).length;
  // The epsilon only absorbs float error: with whole chips the quotient is never within 1e-9 of an integer.
  const bluffShare = Math.floor(valueCount / (potInBets + 1) + 1e-9);
  const bluffs = new Set(
    range
      .filter((_, i) => isBluff[i])
      .sort((a, b) => airKey(a) - airKey(b))
      .slice(0, bluffShare),
  );
  return range.filter((combo, i) => !isBluff[i] || bluffs.has(combo));
}

/** Chips in the pot before `seat`'s first bet on `street`, in that street's bets (small bet on the flop, big
 *  bet after), unrounded. Throws RangeError when the seat made no bet on that street. */
export function potInBetsBefore(
  view: PlayerView,
  seat: SeatNumber,
  street: 'flop' | 'turn' | 'river',
): number {
  const index = view.actions.findIndex(
    (a) => a.street === street && a.seat === seat && a.type === 'bet',
  );
  if (index < 0) throw new RangeError(`Seat ${seat} made no bet on the ${street}`);
  const pot = view.actions.slice(0, index).reduce((sum, a) => sum + a.added, 0);
  return pot / (street === 'flop' ? view.stakes.smallBet : view.stakes.bigBet);
}

/** Classes an opponent continues with against a bet or raise: KEEP.call ∪ KEEP.raise (REQ-033.6). */
export const CONTINUE_CLASSES: readonly StrengthClass[] = ['strong', 'pair', 'draw'];

// Per-combo class for the last board seen (0 unknown, 1 continues, 2 air), keyed by low * 52 + high.
const continueMemo = new Int8Array(52 * 52);
let memoBoard = '';

/** Combos of `range` whose class on `board` is in CONTINUE_CLASSES, input order; `range` itself if none (A-2). */
export function callingRange(
  range: readonly HoleCards[],
  board: readonly Card[],
): readonly HoleCards[] {
  const boardKey = board.join(',');
  if (boardKey !== memoBoard) {
    continueMemo.fill(0);
    memoBoard = boardKey;
  }
  const calling = range.filter((combo) => {
    const [a, b] = combo;
    const key = a < b ? a * 52 + b : b * 52 + a;
    let mark = continueMemo[key] as number;
    if (mark === 0) {
      mark = CONTINUE_CLASSES.includes(classifyCombo(combo, board)) ? 1 : 2;
      continueMemo[key] = mark;
    }
    return mark === 1;
  });
  return calling.length > 0 ? calling : range;
}

export interface OpponentRange {
  readonly seat: SeatNumber;
  readonly position: Position;
  readonly line: PreflopLine;
  /** The expanded default range, or every unseen combo when dead cards block all of it (A-3). */
  readonly start: readonly HoleCards[];
  /** After postflop narrowing. */
  readonly combos: readonly HoleCards[];
  /** Whether the start range rests on this opponent's observed stats. */
  readonly basis: OpponentBasis;
  /** Width % of the classes `start` was built from. */
  readonly widthPct: number;
}

const AGGRESSION: readonly NarrowingAction[] = ['raise', 'bet', 'call', 'check'];
const STREET_BOARDS = [
  ['flop', 3],
  ['turn', 4],
  ['river', 5],
] as const;

const OBSERVED_LINE_STAT: Readonly<Record<PreflopLine, 'relative-vpip' | 'relative-pfr' | null>> = {
  check: null,
  limp: 'relative-vpip',
  'open-raise': 'relative-pfr',
  'call-raise': 'relative-vpip',
  'three-bet': 'relative-pfr',
  'call-three-bet': 'relative-vpip',
  'four-bet': 'relative-pfr',
};

const inPercent = (value: number) => Number.isFinite(value) && value >= 0 && value <= 100;

/** Highest seat number at a table. */
const MAX_SEAT = 10;

/** The snapshot keyed by seat. Throws RangeError on a non-object entry, a seat that is not a whole number
 *  1..MAX_SEAT, invalid numbers or a repeated seat. */
function observedBySeat(observed: readonly ObservedOpponent[]): Map<SeatNumber, ObservedOpponent> {
  const bySeat = new Map<SeatNumber, ObservedOpponent>();
  for (let i = 0; i < observed.length; i++) {
    const entry: unknown = observed[i];
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new RangeError(`Invalid observed stats entry ${i}`);
    }
    const { seat, hands, vpip, pfr } = entry as ObservedOpponent;
    if (!Number.isSafeInteger(seat) || seat < 1 || seat > MAX_SEAT) {
      throw new RangeError(`Invalid observed stats seat ${String(seat)}`);
    }
    if (!Number.isInteger(hands) || hands < 0 || !inPercent(vpip) || !inPercent(pfr)) {
      throw new RangeError(`Invalid observed stats for seat ${seat}`);
    }
    if (bySeat.has(seat)) throw new RangeError(`Observed stats list seat ${seat} twice`);
    bySeat.set(seat, entry as ObservedOpponent);
  }
  return bySeat;
}

/**
 * One entry per live opponent (not folded, not the viewer), ascending seat. Reads only `view` and `observed`.
 * From OBSERVED_MIN_HANDS observed hands, a default raising or calling range is resized to the scaled width
 * (resizeRange): at the default width it is unchanged. Raising lines (open-raise, three-bet, four-bet) move
 * toward d × PFR ÷ typical PFR and calling lines (limp, call-raise, call-three-bet) toward d × VPIP ÷ typical
 * VPIP (relativeStatPct), so a player at the typical stats keeps every default range.
 * A non-array `observed` is ignored; array entries are validated (RangeError).
 */
export function estimateOpponentRanges(
  view: PlayerView,
  observed: readonly ObservedOpponent[] = [],
): readonly OpponentRange[] {
  if (view.board.length < 3 || view.board.length > 5) {
    throw new RangeError(`Range estimation needs a flop, turn or river view, got ${view.street}`);
  }
  // A non-array snapshot (an untyped caller) is ignored: every opponent gets the default range.
  const bySeat = observedBySeat(Array.isArray(observed) ? observed : []);
  const dead = [...view.holeCards, ...view.board];
  const ranges = rangesFor(view.players.length);
  return view.players
    .filter((p) => p.seat !== view.seat && !p.folded)
    .map(({ seat }) => {
      const position = positionOf({ ...view, seat }, ranges.referenceSize);
      const line = preflopLineOf(view, seat);
      let classes = defaultRange(ranges, position, line).classes;
      let widthPct = rangeWidthPct(classes);
      let basis: OpponentBasis = { seat, observedHands: null, text: basisText(null) };
      const obs = bySeat.get(seat);
      const stat = OBSERVED_LINE_STAT[line];
      if (obs !== undefined && stat !== null && obs.hands >= OBSERVED_MIN_HANDS) {
        const o =
          stat === 'relative-pfr'
            ? relativeStatPct(widthPct, obs.pfr, typicalPfr(ranges.referenceSize))
            : relativeStatPct(widthPct, obs.vpip, typicalVpip(ranges.referenceSize));
        widthPct = scaledWidthPct(widthPct, o, obs.hands);
        classes = resizeRange(classes, widthPct);
        basis = { seat, observedHands: obs.hands, text: basisText(obs.hands) };
      }
      let start = expandRange(classes, dead);
      if (start.length === 0) start = unseenCombos(dead);
      let combos = start;
      for (const [street, size] of STREET_BOARDS) {
        if (view.board.length < size) break;
        const types = new Set(
          view.actions.filter((a) => a.street === street && a.seat === seat).map((a) => a.type),
        );
        const action = AGGRESSION.find((t) => types.has(t));
        if (action === undefined) continue;
        const board = view.board.slice(0, size);
        const narrowed =
          action === 'bet'
            ? narrowRange(combos, board, 'bet', potInBetsBefore(view, seat, street))
            : narrowRange(combos, board, action);
        if (narrowed.length > 0) combos = narrowed;
      }
      return { seat, position, line, start, combos, basis, widthPct };
    });
}
