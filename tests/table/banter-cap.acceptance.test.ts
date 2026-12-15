import { describe, expect, it } from 'vitest';
import { decideStyle } from '../../src/bots/decide';
import { botRandom } from '../../src/engine/bot-random';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { HandState, PlayerState, SeatNumber } from '../../src/engine/hand';
import {
  BANTER_EVENT_KINDS,
  BANTER_LINES,
  banterLineProblem,
  logBanter,
  newlySeated,
  parseBanterLines,
  quietSeats,
  tableBanter,
  type BanterBubble,
  type BanterEventKind,
  type BanterLog,
  type BanterWords,
} from '../../src/table/banter';
import callingStationLines from '../../src/table/banter/calling-station.json' with { type: 'json' };
import maniacLines from '../../src/table/banter/maniac.json' with { type: 'json' };
import rockLines from '../../src/table/banter/rock.json' with { type: 'json' };
import tagLines from '../../src/table/banter/tag.json' with { type: 'json' };
import {
  applyBotDecision,
  applyUserAction,
  BOT_STYLES,
  botTurn,
  configForLineUp,
  dealHand,
  DEFAULT_SESSION_CONFIG,
  nextHand,
  nextStep,
  rebuy,
  seatSession,
  type BotStyle,
  type TableState,
} from '../../src/table/session';
import { checkOrCall } from '../support/session-play';
import { userTableAfter } from '../support/table-scenarios';

// TASK-4.8: a bot shows at most one bubble in any 10 consecutive hands; lines name no cards, hands or plans;
// banter never depends on hidden cards.

const ALWAYS_SPEAK = (): BanterWords => () => () => 0;

/** Cal (seat 3) wins $80 uncontested at $4/$8 (10 big bets): a `won` trigger. */
const CAL_80 = userTableAfter(
  {},
  '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold',
);

const hand = (t: TableState): HandState => t.hand as HandState;
const styleOf = (t: TableState, seat: SeatNumber): BotStyle =>
  t.seats.find((s) => s.seat === seat)?.style as BotStyle;

/** SPEC-01's pinned first word of every hand's replay code. */
// TASK-16.9: 0xba7f's session no longer has a bust once the Rock semi-bluffs.
const FIRST_WORD = 0xba80;
const codeOf = (i: number) => replayCodeFromWords([FIRST_WORD, 4, 2, i]);

interface PlayedHand {
  readonly seated: SeatNumber[];
  /** Every state of the hand, the deal first. */
  readonly tables: TableState[];
}

/** 1,000 seeded hands of a 6-max Mixed session, with the public states of each hand. */
function mixedRun(): PlayedHand[] {
  let next = seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed'));
  let previous: TableState | null = null;
  const hands: PlayedHand[] = [];
  for (let i = 0; i < 1000; i++) {
    if (nextStep(next) === 'rebuy') next = rebuy(next);
    let t = dealHand(next, codeOf(i));
    const seated = previous === null ? [] : newlySeated(previous, t);
    const tables = [t];
    for (;;) {
      const step = nextStep(t);
      if (step === 'done') break;
      if (step === 'bot') {
        const turn = botTurn(t);
        t = applyBotDecision(t, turn, decideStyle(turn.view, turn.style, botRandom(turn.seed)));
      } else {
        t = applyUserAction(t, checkOrCall(hand(t)));
      }
      tables.push(t);
    }
    hands.push({ seated, tables });
    previous = t;
    next = nextHand(t);
  }
  return hands;
}

interface CappedHand {
  readonly handLog: BanterLog;
  /** Capped bubbles at every state. */
  readonly states: BanterBubble[][];
}

/** The capped pipeline as the hook runs it: the log at the deal holds for the whole hand. */
function capped(hands: readonly PlayedHand[]): CappedHand[] {
  let log: BanterLog = {};
  return hands.map(({ seated, tables }) => {
    const handLog = log;
    const states = tables.map((t) => tableBanter(t, seated, undefined, handLog));
    log = logBanter(log, tables.at(-1) as TableState, states.at(-1) as BanterBubble[]);
    return { handLog, states };
  });
}

const RUN = mixedRun();

interface FileLines {
  lines: Record<BanterEventKind, string[]>;
}
const BAD_LINES: readonly [string, string][] = [
  ['Ah, well.', 'names a card'],
  ['Kd', 'names a card'],
  ['Queen of hearts.', 'names a card'],
  ['Pocket aces!', 'names a card'],
  ['A ♠ for luck.', 'names a card'],
  ['Nice flush.', 'names a hand'],
  ['Top pair, baby.', 'names a hand'],
  ['What a pair.', 'names a hand'],
  ['Full house!', 'names a hand'],
  ['Straight up.', 'names a hand'],
  ['I have it.', 'says what the bot holds or will do'],
  ['I’ll raise you.', 'says what the bot holds or will do'],
  ['Just a bluff.', 'says what the bot holds or will do'],
  ['Gonna fold.', 'says what the bot holds or will do'],
  ['My hand is good.', 'says what the bot holds or will do'],
];

/** `t` with every bot's hole cards rotated to the next dealt-in bot and the deck reversed. */
function hiddenTwin(t: TableState): TableState {
  const h = hand(t);
  const bots = h.players.filter((p) => t.seats.some((s) => s.seat === p.seat && s.kind === 'bot'));
  const cards = new Map(
    bots.map((p, i) => [p.seat, (bots[(i + 1) % bots.length] as PlayerState).holeCards]),
  );
  return {
    ...t,
    hand: {
      ...h,
      players: h.players.map((p) => ({ ...p, holeCards: cards.get(p.seat) ?? p.holeCards })),
      deck: [...h.deck].reverse(),
    },
  };
}

/** `t` whose players' hole cards and deck throw when read. */
function sealed(t: TableState): TableState {
  const h = hand(t);
  const hidden = (): never => {
    throw new Error('hidden card read');
  };
  const players = h.players.map((p) =>
    Object.defineProperty({ ...p }, 'holeCards', { get: hidden }),
  );
  return { ...t, hand: Object.defineProperty({ ...h, players }, 'deck', { get: hidden }) };
}

describe('banter cap acceptance', () => {
  it('in a 1,000-hand seeded 6-max session no bot shows more than one bubble in any 10 consecutive hands', () => {
    const cappedRun = capped(RUN);
    const spokeAt = new Map<number, number[]>();
    const kinds = new Set<BanterEventKind>();
    let removed = 0;
    for (const [i, { seated, tables }] of RUN.entries()) {
      const { handLog, states } = cappedRun[i] as CappedHand;
      const done = tables.at(-1) as TableState;
      const bubbles = states.at(-1) as BanterBubble[];
      for (const state of states) expect(bubbles.slice(0, state.length)).toEqual(state);
      const quiet = quietSeats(done, handLog);
      const uncapped = tableBanter(done, seated);
      expect(bubbles).toEqual(uncapped.filter((b) => !quiet.includes(b.seat)));
      for (const dropped of uncapped.filter((b) => quiet.includes(b.seat))) {
        const spoke = handLog[done.botIds[dropped.seat] as number] as number;
        expect(done.handNumber - spoke).toBeLessThan(10);
        removed++;
      }
      for (const bubble of bubbles) {
        const id = done.botIds[bubble.seat] as number;
        spokeAt.set(id, [...(spokeAt.get(id) ?? []), done.handNumber]);
        expect(BANTER_LINES[styleOf(done, bubble.seat)][bubble.event.kind]).toContain(bubble.text);
        expect(banterLineProblem(bubble.text)).toBeNull();
        kinds.add(bubble.event.kind);
      }
    }
    for (const [id, hands] of spokeAt) {
      for (let k = 1; k < hands.length; k++) {
        expect(
          (hands[k] as number) - (hands[k - 1] as number),
          `bot ${id} spoke in hands ${hands.join(', ')}`,
        ).toBeGreaterThanOrEqual(10);
      }
    }
    expect(removed).toBeGreaterThan(0);
    expect([...kinds].sort()).toEqual([...BANTER_EVENT_KINDS].sort());
  }, 60_000);

  it('a bot that spoke in hand 40 shows no bubble after a trigger in hand 45', () => {
    const at = (handNumber: number): TableState => ({ ...CAL_80, handNumber });
    const calWon = tableBanter(at(40), [], ALWAYS_SPEAK, {});
    expect(calWon).toHaveLength(1);
    expect(calWon[0]?.seat).toBe(3);
    expect(calWon[0]?.event.kind).toBe('won');
    const log = logBanter({}, at(40), calWon);
    const cal = CAL_80.botIds[3] as number;
    expect(log).toEqual({ [cal]: 40 });
    for (let n = 41; n <= 49; n++) {
      expect(tableBanter(at(n), [], ALWAYS_SPEAK, log), `hand ${n}`).toEqual([]);
      expect(quietSeats(at(n), log), `hand ${n}`).toEqual([3]);
    }
    expect(tableBanter(at(45), [], ALWAYS_SPEAK, log)).toEqual([]);
    expect(tableBanter(at(50), [], ALWAYS_SPEAK, log)).toEqual(calWon);
    expect(tableBanter(at(45), [], ALWAYS_SPEAK, { 99: 45 })).toEqual(calWon);
  });

  it('a line naming a card, a hand or what the bot holds or will do fails the content check naming the line', () => {
    const all = BOT_STYLES.flatMap((style) =>
      BANTER_EVENT_KINDS.flatMap((kind) => BANTER_LINES[style][kind]),
    );
    expect(all).toHaveLength(48);
    for (const line of all) expect(banterLineProblem(line), line).toBeNull();
    const files: readonly [string, unknown, string][] = [
      ['tag.json', tagLines, 'TAG'],
      ['rock.json', rockLines, 'Rock'],
    ];
    for (const [fileName, raw, style] of files) {
      const file = raw as FileLines;
      expect(() => parseBanterLines(file, fileName)).not.toThrow();
      for (const [line, reason] of BAD_LINES) {
        const bad = { ...file, lines: { ...file.lines, won: [line] } };
        expect(() => parseBanterLines(bad, fileName)).toThrow(
          new RangeError(`${fileName}: ${style} line "${line}" ${reason}`),
        );
      }
    }
    // The other two files load cleanly too.
    expect(() => parseBanterLines(callingStationLines, 'calling-station.json')).not.toThrow();
    expect(() => parseBanterLines(maniacLines, 'maniac.json')).not.toThrow();
  });

  it("banter is the same when only the bots' hidden hole cards differ", () => {
    const first = RUN.slice(0, 200);
    const twin = first.map(({ seated, tables }) => ({ seated, tables: tables.map(hiddenTwin) }));
    for (const [i, { tables }] of first.entries()) {
      const twinTables = (twin[i] as PlayedHand).tables;
      for (const [j, t] of tables.entries()) {
        const other = twinTables[j] as TableState;
        const bots = hand(t).players.filter((p) =>
          t.seats.some((s) => s.seat === p.seat && s.kind === 'bot'),
        );
        if (bots.length > 1) {
          for (const p of bots) {
            const twinCards = hand(other).players.find((q) => q.seat === p.seat)?.holeCards;
            expect(twinCards).not.toEqual(p.holeCards);
          }
        }
        expect(hand(other).deck).not.toEqual(hand(t).deck);
      }
    }
    const said = (run: CappedHand[], hands: readonly PlayedHand[]) =>
      run.map(({ states }, i) =>
        states.map((bubbles) =>
          bubbles.map((b) => [
            ((hands[i] as PlayedHand).tables[0] as TableState).handNumber,
            b.seat,
            b.event,
            b.text,
          ]),
        ),
      );
    const original = said(capped(first), first);
    expect(original.flat(2).length).toBeGreaterThan(0);
    expect(said(capped(twin), twin)).toEqual(original);

    for (const { seated, tables } of first.slice(0, 50)) {
      const done = tables.at(-1) as TableState;
      const botSeat = done.seats.find((s) => s.kind === 'bot')?.seat as SeatNumber;
      const log = { [done.botIds[botSeat] as number]: done.handNumber - 3 };
      const blind = sealed(done);
      expect(() => hand(blind).deck).toThrow('hidden card read');
      expect(tableBanter(blind, seated, ALWAYS_SPEAK, log)).toEqual(
        tableBanter(done, seated, ALWAYS_SPEAK, log),
      );
      expect(quietSeats(blind, log)).toEqual(quietSeats(done, log));
      const bubbles = tableBanter(done, seated, ALWAYS_SPEAK);
      expect(logBanter(log, blind, bubbles)).toEqual(logBanter(log, done, bubbles));
    }
  });
});
