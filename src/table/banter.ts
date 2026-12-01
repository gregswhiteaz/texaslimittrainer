// TASK-4.2: bot banter. Events come from the hand's public record; whether a bot speaks and which line it says
// come from a banter generator seeded only from the replay code and seat, apart from the bot decision stream.
import type { ReplayCode } from '../engine/deck';
import type { ActionRecord, PotAward, SeatNumber } from '../engine/hand';
import { fnv1a32, Xoshiro128 } from '../engine/seeded-random';
import { BOT_STYLES, uniformIndex, type BotStyle, type Speed, type TableState } from './session';
// The JSON imports stay last, as in src/bots/tag.ts.
import callingStationLines from './banter/calling-station.json' with { type: 'json' };
import maniacLines from './banter/maniac.json' with { type: 'json' };
import rockLines from './banter/rock.json' with { type: 'json' };
import tagLines from './banter/tag.json' with { type: 'json' };

export type BanterEventKind = 'sat-down' | 'raised' | 'won' | 'lost';
export const BANTER_EVENT_KINDS: readonly BanterEventKind[] = Object.freeze([
  'sat-down',
  'raised',
  'won',
  'lost',
]);
export type BanterEvent =
  | { readonly kind: 'sat-down' | 'won' | 'lost'; readonly seat: SeatNumber }
  | {
      readonly kind: 'raised';
      readonly seat: SeatNumber;
      /** Index in actions of the raise. */
      readonly action: number;
    };
/** Public facts only. HandState satisfies it structurally. */
export interface PublicHand {
  readonly stakes: { readonly bigBet: number };
  readonly actions: readonly ActionRecord[];
  readonly players: readonly { readonly seat: SeatNumber; readonly folded: boolean }[];
  readonly result: {
    readonly endedBy: 'fold' | 'showdown';
    readonly awards: readonly PotAward[];
  } | null;
}
export type StyleLines = Readonly<Record<BanterEventKind, readonly string[]>>;
export type BanterLines = Readonly<Record<BotStyle, StyleLines>>;
/** A bot speaks iff its word is below this: exactly 1 in 4 (A-4). */
export const BANTER_SPEAK_LIMIT = 2 ** 30;
export const BANTER_DURATION_MS: Readonly<Record<Speed, number>> = Object.freeze({
  rapid: 1500,
  realistic: 3000,
});
/** A fresh word source per seat. */
export type BanterWords = (seat: SeatNumber) => () => number;
export interface BanterBubble {
  readonly seat: SeatNumber;
  readonly event: BanterEvent;
  readonly text: string;
}

const MIN_LINES = 10;
const MAX_LINE_LENGTH = 48;

/** A bot that spoke in hand N is quiet until hand N + BANTER_QUIET_HANDS (REQ-071.4, A-2). */
export const BANTER_QUIET_HANDS = 10;
/** Per-session bot id → the hand number of its latest bubble. */
export type BanterLog = Readonly<Record<number, number>>;

export type BanterLineProblem = 'card' | 'hand' | 'strategy';

// TASK-4.8 A-4: whole-word bans, deliberately broad; a false positive costs one rewording.
const LINE_RULES: readonly [BanterLineProblem, RegExp][] = [
  ['card', /[♠♥♦♣♤♡♢♧]/u],
  ['card', /\b(?:spades?|hearts?|diamonds?|clubs?|suited|offsuit)\b/i],
  ['card', /\b[AKQJT][shdc]\b/],
  [
    'card',
    /\b(?:aces?|kings?|queens?|jacks?|tens?|nines?|eights?|sevens?|six(?:es)?|fives?|fours?|threes?|twos?|deuces?|treys?)\b/i,
  ],
  [
    'hand',
    /\b(?:pairs?|two pair|trips|sets?|straights?|flush(?:es)?|full house|boat|quads|(?:three|four) of a kind|high card|royal|nuts|kickers?|overpairs?|broadway|wheel|gutshot|draws?|pockets?|rockets|cowboys|ladies|hooks|bullets)\b/i,
  ],
  ['strategy', /\bmy (?:hand|cards?|holding|range|plan)\b/i],
  ['strategy', /\bI(?:'ve|'m holding| have| had| got| hold| held)\b/i],
  ['strategy', /\b(?:I'll|I will|I shall|going to|gonna)\b/i],
  [
    'strategy',
    /\b(?:bets?|betting|raise[sd]?|raising|re-?rais\w*|call(?:s|ed|ing)?|fold(?:s|ed|ing)?|check(?:s|ed|ing)?|bluff\w*|slow-?play\w*|value)\b/i,
  ],
  ['strategy', /\b(?:tight|loose|aggressive|passive|range|odds|equity|outs)\b/i],
];

const PROBLEM_TEXT: Readonly<Record<BanterLineProblem, string>> = {
  card: 'names a card',
  hand: 'names a hand',
  strategy: 'says what the bot holds or will do',
};

/** The first rule `line` breaks (card, then hand, then strategy), or null. Curly ’ is read as '. */
export function banterLineProblem(line: string): BanterLineProblem | null {
  const text = line.replaceAll('\u2019', "'");
  return LINE_RULES.find(([, rule]) => rule.test(text))?.[0] ?? null;
}

/** Validates one line file; throws RangeError(`${fileName}: …`) at the first problem. */
export function parseBanterLines(
  raw: unknown,
  fileName: string,
): { readonly style: BotStyle; readonly lines: StyleLines } {
  const fail = (message: string): never => {
    throw new RangeError(`${fileName}: ${message}`);
  };
  const file = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  if (file.format !== 'tlh-banter' || file.version !== 1) {
    fail('expected format "tlh-banter" version 1');
  }
  const style = file.style as BotStyle;
  if (!BOT_STYLES.includes(style)) fail(`unknown style "${String(file.style)}"`);
  const groups = (
    typeof file.lines === 'object' && file.lines !== null ? file.lines : {}
  ) as Record<string, unknown>;
  const seen = new Set<string>();
  const lines = {} as Record<BanterEventKind, readonly string[]>;
  for (const kind of BANTER_EVENT_KINDS) {
    const group = groups[kind];
    if (!Array.isArray(group) || group.length === 0) fail(`${style} has no "${kind}" lines`);
    for (const line of group as unknown[]) {
      if (
        typeof line !== 'string' ||
        line.length < 1 ||
        line.length > MAX_LINE_LENGTH ||
        line !== line.trim() ||
        /[$\d]/.test(line)
      ) {
        fail(
          `${style} line "${String(line)}" must be 1-${MAX_LINE_LENGTH} trimmed characters with no $ or digits`,
        );
      }
      const problem = banterLineProblem(line as string);
      if (problem !== null) fail(`${style} line "${line as string}" ${PROBLEM_TEXT[problem]}`);
      if (seen.has(line as string)) fail(`${style} repeats line "${String(line)}"`);
      seen.add(line as string);
    }
    lines[kind] = Object.freeze([...(group as string[])]);
  }
  if (seen.size < MIN_LINES) {
    fail(`${style} has ${seen.size} lines; at least ${MIN_LINES} are needed`);
  }
  return { style, lines: Object.freeze(lines) };
}

function loadLines(): BanterLines {
  const files: readonly [unknown, string][] = [
    [tagLines, 'tag.json'],
    [callingStationLines, 'calling-station.json'],
    [maniacLines, 'maniac.json'],
    [rockLines, 'rock.json'],
  ];
  const all = {} as Record<BotStyle, StyleLines>;
  for (const [raw, fileName] of files) {
    const { style, lines } = parseBanterLines(raw, fileName);
    all[style] = lines;
  }
  const missing = BOT_STYLES.filter((style) => !(style in all));
  if (missing.length > 0) throw new RangeError(`No banter lines for ${missing.join(', ')}`);
  return Object.freeze(all);
}

/** Every style's lines, from the four files, validated at load. */
export const BANTER_LINES: BanterLines = loadLines();

/** Events in hand order: sat-down (ascending seat), raised (action order), then won/lost (ascending seat).
 *  Only seats in `bots`. */
export function banterEvents(
  hand: PublicHand,
  bots: readonly SeatNumber[],
  seated: readonly SeatNumber[],
): BanterEvent[] {
  const isBot = new Set(bots);
  const events: BanterEvent[] = [];
  for (const seat of seated.filter((s) => isBot.has(s)).sort((a, b) => a - b)) {
    events.push({ kind: 'sat-down', seat });
  }
  // A-1: a raise "raises" the seat of the latest bet or raise earlier on the same street. A postflop raise always
  // follows a bet on its own street, and preflop only blinds (not bets) come first, so no street check is needed.
  let last: ActionRecord | null = null;
  for (const [i, record] of hand.actions.entries()) {
    if (
      record.type === 'raise' &&
      last !== null &&
      last.seat !== record.seat &&
      isBot.has(last.seat)
    ) {
      events.push({ kind: 'raised', seat: last.seat, action: i });
    }
    if (record.type === 'bet' || record.type === 'raise') last = record;
  }
  const { result } = hand;
  if (result === null) return events;
  const award = new Map<SeatNumber, number>();
  for (const pot of result.awards) {
    for (const { seat, amount } of pot.winners) award.set(seat, (award.get(seat) ?? 0) + amount);
  }
  for (const seat of [...isBot].sort((a, b) => a - b)) {
    const won = award.get(seat) ?? 0;
    if (won >= 10 * hand.stakes.bigBet) {
      events.push({ kind: 'won', seat });
    } else if (
      result.endedBy === 'showdown' &&
      won === 0 &&
      hand.players.some((p) => p.seat === seat && !p.folded)
    ) {
      events.push({ kind: 'lost', seat });
    }
  }
  return events;
}

/** seat => the nextUint32 of new Xoshiro128(fnv1a32(`${code}/banter/${seat}`)); a fresh generator per call. */
export function banterWords(code: ReplayCode): BanterWords {
  return (seat) => {
    const generator = new Xoshiro128(fnv1a32(`${code}/banter/${seat}`));
    return () => generator.nextUint32();
  };
}

/** A-4: per event (in order), one word decides whether its bot speaks, then uniformIndex picks the line from
 *  its style's group for that event. A bot speaks at most once; its later events draw nothing. */
export function chooseBanter(
  events: readonly BanterEvent[],
  styleOf: (seat: SeatNumber) => BotStyle,
  words: BanterWords,
  lines: BanterLines = BANTER_LINES,
): BanterBubble[] {
  const sources = new Map<SeatNumber, () => number>();
  const spoken = new Set<SeatNumber>();
  const bubbles: BanterBubble[] = [];
  for (const event of events) {
    const { seat } = event;
    if (spoken.has(seat)) continue;
    let next = sources.get(seat);
    if (next === undefined) {
      next = words(seat);
      sources.set(seat, next);
    }
    const w = next();
    if (!Number.isInteger(w) || w < 0 || w > 0xffffffff) {
      throw new RangeError(`Banter word out of range: ${String(w)}`);
    }
    if (w >= BANTER_SPEAK_LIMIT) continue;
    const group = lines[styleOf(seat)][event.kind];
    bubbles.push({ seat, event, text: group[uniformIndex(group.length, next)] as string });
    spoken.add(seat);
  }
  return bubbles;
}

/** Bot seats of `after` whose botIds differ from `before`'s, ascending. */
export function newlySeated(before: TableState, after: TableState): SeatNumber[] {
  return after.seats
    .filter((s) => s.kind === 'bot' && after.botIds[s.seat] !== before.botIds[s.seat])
    .map((s) => s.seat)
    .sort((a, b) => a - b);
}

/** Bot seats of `table` whose current bot id spoke fewer than BANTER_QUIET_HANDS hands ago in `log`. Ascending. */
export function quietSeats(table: TableState, log: BanterLog): SeatNumber[] {
  return table.seats
    .filter((s) => {
      if (s.kind !== 'bot') return false;
      const id = table.botIds[s.seat];
      const spoke = id === undefined ? undefined : log[id];
      return spoke !== undefined && table.handNumber - spoke < BANTER_QUIET_HANDS;
    })
    .map((s) => s.seat)
    .sort((a, b) => a - b);
}

/** A new log: `log` plus each bubble's current bot id → table.handNumber. Never mutates. */
export function logBanter(
  log: BanterLog,
  table: TableState,
  bubbles: readonly BanterBubble[],
): BanterLog {
  const next: Record<number, number> = { ...log };
  for (const { seat } of bubbles) {
    const id = table.botIds[seat];
    if (id !== undefined) next[id] = table.handNumber;
  }
  return next;
}

/** Every bot seat's id of `table` → table.handNumber: the first hand after a resume (D-2). */
export function resumedLog(table: TableState): BanterLog {
  const log: Record<number, number> = {};
  for (const s of table.seats) {
    const id = table.botIds[s.seat];
    if (s.kind === 'bot' && id !== undefined) log[id] = table.handNumber;
  }
  return log;
}

/** The bubbles of `table`'s hand so far: [] with no hand. Only dealt-in bots that `log` doesn't quieten speak.
 *  Never mutates `table`. */
export function tableBanter(
  table: TableState,
  seated: readonly SeatNumber[],
  words: (code: ReplayCode) => BanterWords = banterWords,
  log: BanterLog = {},
): BanterBubble[] {
  const { hand, replayCode } = table;
  if (hand === null || replayCode === null) return [];
  const styles = new Map<SeatNumber, BotStyle>();
  for (const s of table.seats) {
    if (s.kind === 'bot') styles.set(s.seat, s.style ?? 'TAG');
  }
  const quiet = new Set(quietSeats(table, log));
  const bots = hand.players
    .map((p) => p.seat)
    .filter((seat) => styles.has(seat) && !quiet.has(seat));
  const dealt = new Set(bots);
  return chooseBanter(
    banterEvents(
      hand,
      bots,
      seated.filter((seat) => dealt.has(seat)),
    ),
    (seat) => styles.get(seat) as BotStyle,
    words(replayCode),
  );
}
